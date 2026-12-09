// The dev server's refusals (UVT-18), on Vite's own middleware stack in this process: the tool's configuration in
// each mode, the default and Xerte's, with the placeholders, its cache in the system's temporary folder. A request
// that names a build folder or the private folder, the long way round too, is refused; the page and Vite's own
// client are served; and Vite's file refusals name this tool's folders alone, never another package's `dist/`.
import { request } from 'node:http'
import { createRequire } from 'node:module'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

const TOOL = fileURLToPath(new URL('..', import.meta.url))
const require = createRequire(import.meta.url)

/**
 * A request's status, its path sent as written: no client between here and the server resolves its dots.
 * @param {number} port the server's port
 * @param {string} path the request's path
 * @returns {Promise<number>} the status
 */
function status(port, path) {
  return new Promise((done, failed) => {
    const sent = request({ host: '127.0.0.1', port, path, method: 'GET' }, (response) => {
      response.resume()
      response.on('end', () => done(response.statusCode ?? 0))
    })
    sent.on('error', failed)
    sent.end()
  })
}

// Each mode, at the base this run's environment gives (CI's gate sets the Pages base path) and at a nested one given here.
const RUNS = ['development', 'xerte'].flatMap((mode) => [
  { mode, base: undefined },
  { mode, base: '/UoN-Video-Tools/re-schools/' },
])

for (const { mode, base } of RUNS) {
  describe(`the dev server in ${mode} mode, base ${base ?? 'as the environment gives it'}`, () => {
    /** @type {import('vite').ViteDevServer | undefined} */
    let server
    let port = 0
    let at = '/'
    const cache = mkdtempSync(join(tmpdir(), 're-schools-vite-cache-'))
    const before = process.env['RE_SCHOOLS_MEDIA']

    beforeAll(async () => {
      process.env['RE_SCHOOLS_MEDIA'] = 'placeholder'
      server = await createServer({
        configFile: join(TOOL, 'vite.config.ts'),
        root: TOOL,
        mode,
        ...(base === undefined ? {} : { base }),
        cacheDir: cache,
        logLevel: 'silent',
        optimizeDeps: { noDiscovery: true, include: [] },
        server: { host: '127.0.0.1', port: 0, strictPort: false, hmr: false, ws: false },
      })
      await server.listen()
      const address = server.httpServer?.address()
      port = typeof address === 'object' && address !== null ? address.port : 0
      // The base the server resolved, as every address of the page starts.
      at = server.config.base
    }, 30_000)

    afterAll(async () => {
      await server?.close()
      if (before === undefined) delete process.env['RE_SCHOOLS_MEDIA']
      else process.env['RE_SCHOOLS_MEDIA'] = before
      rmSync(cache, { recursive: true, force: true })
    })

    it('refuses both build folders and the private folder, the long way round too', async () => {
      for (const path of [
        `${at}dist/index.html`,
        `${at}dist-xerte/index.html`,
        `${at}DIST-XERTE/a.js`,
        `${at}media/../dist/index.html`,
        `${at}media/../dist-xerte/index.html`,
        `${at}./dist-xerte/a.js`,
        `${at}/dist/a.js`,
        `${at}media/..%2fdist/index.html`,
        `${at}private-media/logos/project.png`,
        `/@fs${encodeURI(TOOL)}dist-xerte/index.html`,
        `/@fs${encodeURI(TOOL)}media/../dist/index.html`,
        `${at}@fs${encodeURI(TOOL)}dist-xerte/index.html`,
        `${at}@fs${encodeURI(TOOL)}media/../dist/index.html`,
      ]) {
        expect(await status(port, path), path).toBe(403)
      }
    })

    it("serves the page and Vite's own client", async () => {
      expect(await status(port, at)).toBe(200)
      expect(await status(port, `${at}@vite/client`)).toBe(200)
    })

    it("names this tool's folders alone in Vite's file refusals", () => {
      // Vite's resolved check of a file's place, not in its typed interface: the one `isFileLoadingAllowed` asks first.
      const config = /** @type {{ fsDenyGlob?: (path: string) => boolean } | undefined} */ (/** @type {unknown} */ (server?.config))
      const denied = config === undefined ? undefined : config.fsDenyGlob
      expect(typeof denied).toBe('function')
      for (const name of ['dist', 'dist-xerte', 'private-media']) expect(denied?.(resolve(TOOL, name, 'a.js')), name).toBe(true)
      const viteClient = join(dirname(require.resolve('vite/package.json')), 'dist', 'client', 'client.mjs')
      expect(denied?.(viteClient)).toBe(false)
      expect(denied?.(resolve(TOOL, 'src', 'root.tsx'))).toBe(false)
    })
  })
}
