// The accessibility gate's server (UVT-8): a fresh build, outside the
// checkout, served at the Pages base path as Pages serves it, and gone when
// the server stops.
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { request } from 'node:http'
import { tmpdir } from 'node:os'
import { basename, dirname, join, relative } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { renderLobby } from './build-lobby.mjs'
import { DEFAULT_BASE, PAGE_KIT, PREVIEW_LOBBY, XERTE_LOBBIES, locate, serveLobby } from './serve-lobby.mjs'
import { baseURL, loadProject } from '../tools/a11y-extended.mjs'

const ROOT = fileURLToPath(new URL('..', import.meta.url))

/**
 * A raw request, so the path reaches the server as written.
 *
 * @param {string} url the server's address
 * @param {string} path the path, sent as written
 * @param {string} [method] the HTTP method
 * @returns {Promise<{ status: number | undefined, headers: import('node:http').IncomingHttpHeaders, body: string }>} the response
 */
const get = (url, path, method = 'GET') =>
  new Promise((done, failed) => {
    const { hostname, port } = new URL(url)
    const req = request({ hostname, port, path, method }, (res) => {
      let body = ''
      res.setEncoding('utf8')
      res.on('data', (/** @type {string} */ chunk) => (body += chunk))
      res.on('end', () => done({ status: res.statusCode, headers: res.headers, body }))
    })
    req.on('error', failed)
    req.end()
  })

test('the page at the Pages base path is the staff lobby rendered for the preview, from a fresh build outside the checkout', async (t) => {
  const served = await serveLobby({ port: 0 })
  t.after(() => served.close())
  assert.equal(DEFAULT_BASE, '/UoN-Video-Tools/')
  assert.deepEqual(PREVIEW_LOBBY, { edition: 'staff', home: 'preview' })
  assert.match(served.url, /^http:\/\/127\.0\.0\.1:\d+\/UoN-Video-Tools\/$/)
  assert.ok(relative(ROOT, served.dir).startsWith('..'), 'the build lies outside the checkout')
  const page = await get(served.url, '/UoN-Video-Tools/')
  assert.equal(page.status, 200)
  assert.equal(page.headers['content-type'], 'text/html; charset=utf-8')
  assert.equal(page.body, renderLobby(PREVIEW_LOBBY))
  assert.equal((await get(served.url, '/UoN-Video-Tools/index.html')).body, renderLobby(PREVIEW_LOBBY))
  const head = await get(served.url, '/UoN-Video-Tools/', 'HEAD')
  assert.equal(head.status, 200)
  assert.equal(head.body, '')
})

test('beside it, each in its own folder, the gate serves the staff and the student lobby built for Xerte', async (t) => {
  const served = await serveLobby({ port: 0 })
  t.after(() => served.close())
  assert.deepEqual(XERTE_LOBBIES, { 'xerte-staff': { edition: 'staff', home: 'xerte' }, 'xerte-student': { edition: 'student', home: 'xerte' } })
  for (const [folder, target] of Object.entries(XERTE_LOBBIES)) {
    const page = await get(served.url, `/UoN-Video-Tools/${folder}/`)
    assert.equal(page.status, 200, folder)
    assert.equal(page.body, renderLobby(target), folder)
  }
})

test("and beside them the page kit's proof page, its script and styles served as what they are", async (t) => {
  const served = await serveLobby({ port: 0 })
  t.after(() => served.close())
  const page = await get(served.url, `/UoN-Video-Tools/${PAGE_KIT}/`)
  assert.equal(page.status, 200)
  assert.match(page.body, /<title>Page kit<\/title>/)
  const script = page.body.match(/<script type="module"[^>]* src="\.\/([^"]+)"/)?.[1]
  const styles = page.body.match(/<link rel="stylesheet"[^>]* href="\.\/([^"]+)"/)?.[1]
  assert.ok(script && styles, 'the page names its script and its styles, each beside it')
  for (const [file, type] of [[script, 'text/javascript; charset=utf-8'], [styles, 'text/css; charset=utf-8']]) {
    const part = await get(served.url, `/UoN-Video-Tools/${PAGE_KIT}/${file}`)
    assert.equal(part.status, 200, file)
    assert.equal(part.headers['content-type'], type, file)
  }
})

/** @type {(value: unknown) => value is unknown[]} */
const isList = (value) => Array.isArray(value)

/**
 * Narrows the declarations the pack's loader returns untyped, asserting each value this test reads.
 * @param {unknown} value the default export of tests/a11y/project.mjs
 * @returns {{ baseURL: string, serverURL: string, states: { name: string, path: string }[] }} what this test reads
 */
const declarations = (value) => {
  assert.ok(value !== null && typeof value === 'object')
  const { baseURL: base, server, states } = /** @type {{ baseURL?: unknown, server?: unknown, states?: unknown }} */ (value)
  assert.ok(typeof base === 'string')
  assert.ok(server !== null && typeof server === 'object')
  const { url } = /** @type {{ url?: unknown }} */ (server)
  assert.ok(typeof url === 'string')
  assert.ok(isList(states))
  return {
    baseURL: base,
    serverURL: url,
    states: states.map((state) => {
      assert.ok(state !== null && typeof state === 'object')
      const { name, path } = /** @type {{ name?: unknown, path?: unknown }} */ (state)
      assert.ok(typeof name === 'string')
      assert.ok(typeof path === 'string')
      return { name, path }
    }),
  }
}

test("the accessibility tools reach every page served, each lobby and the page kit's proof page: the extended method tools from the server's URL, the standard run from the base URL", async () => {
  // The declarations read as the pack's tools read them, then narrowed: the pack types neither.
  /** @type {unknown} */
  const declared = await loadProject(ROOT)
  const project = declarations(declared)
  const home = `${project.baseURL}${process.env.BASE_PATH || DEFAULT_BASE}`
  const pages = [home, ...[...Object.keys(XERTE_LOBBIES), PAGE_KIT].map((folder) => `${home}${folder}/`)]
  /** @type {Set<string>} */
  const reached = new Set()
  assert.ok(project.states.length > 0)
  for (const state of project.states) {
    const address = new URL(state.path, project.baseURL)
    // A query chooses the proof page's form; it is the same page. A lobby's address is its page's, exactly.
    if (`${address.origin}${address.pathname}` === `${home}${PAGE_KIT}/`) address.search = ''
    const page = address.href
    assert.ok(pages.includes(page), `${state.name}: the standard run reaches ${page}, not a page the server serves`)
    /** @type {unknown} */
    const from = baseURL(declared, { A11Y_BASE_URL: project.serverURL })
    assert.ok(typeof from === 'string')
    assert.equal(from + state.path, new URL(state.path, project.baseURL).href, `${state.name}: the extended method tools`)
    reached.add(page)
  }
  assert.deepEqual([...reached].sort(), [...pages].sort(), 'every page the server serves has a state')
})

test('as Pages does: the base without its slash redirects, and the rest is a 404; the root redirects to the base', async (t) => {
  const served = await serveLobby({ port: 0 })
  t.after(() => served.close())
  const bare = await get(served.url, '/UoN-Video-Tools')
  assert.equal(bare.status, 301)
  assert.equal(bare.headers.location, '/UoN-Video-Tools/')
  const query = await get(served.url, '/UoN-Video-Tools?from=x')
  assert.equal(query.status, 301)
  assert.equal(query.headers.location, '/UoN-Video-Tools/?from=x')
  const root = await get(served.url, '/?from=x')
  assert.equal(root.status, 301)
  assert.equal(root.headers.location, '/UoN-Video-Tools/?from=x')
  for (const path of ['/index.html', '/UoN-Video-Tools/missing.html', '/UoN-Video-Tools/index.html/']) {
    assert.equal((await get(served.url, path)).status, 404, path)
  }
  assert.equal((await get(served.url, '/UoN-Video-Tools/', 'POST')).status, 405)
})

test('no path leaves the build: a file beside it cannot be read, by dot segments encoded or not, or encoded separators', async (t) => {
  const served = await serveLobby({ port: 0 })
  t.after(() => served.close())
  // A known file beside the build, in the same temporary folder: what an escape would reach.
  const name = `${basename(served.dir)}-beside.txt`
  const beside = join(dirname(served.dir), name)
  writeFileSync(beside, 'SECRET-BESIDE-THE-BUILD')
  t.after(() => rmSync(beside, { force: true }))
  assert.ok(existsSync(beside))
  for (const path of [
    `/UoN-Video-Tools/../${name}`,
    `/UoN-Video-Tools/%2e%2e/${name}`,
    `/UoN-Video-Tools/..%2f${name}`,
    `/UoN-Video-Tools/..%5c${name}`,
    `/UoN-Video-Tools/%2e%2e%2f${name}`,
    '/UoN-Video-Tools/%00',
    '/UoN-Video-Tools/%E0%A4%A',
  ]) {
    const res = await get(served.url, path)
    assert.equal(res.status, 404, path)
    assert.doesNotMatch(res.body, /SECRET-BESIDE-THE-BUILD/, path)
  }
})

test('locate refuses what lies beside the folder it serves', (t) => {
  const parent = mkdtempSync(join(tmpdir(), 'uvt-lobby-parent-'))
  t.after(() => rmSync(parent, { recursive: true, force: true }))
  const dir = join(parent, 'build')
  mkdirSync(dir)
  writeFileSync(join(dir, 'index.html'), 'page')
  writeFileSync(join(parent, 'beside.txt'), 'beside')
  assert.ok(existsSync(join(parent, 'beside.txt')))
  for (const pathname of ['/b/..%2fbeside.txt', '/b/..%5cbeside.txt', '/b/%2e%2e%2fbeside.txt', '/b/..', '/b/.']) {
    assert.equal(locate(dir, '/b/', pathname), null, pathname)
  }
  assert.deepEqual(locate(dir, '/b/', '/b/index.html'), { file: join(dir, 'index.html') })
})

test('locate: a folder serves its index.html, and redirects to its slash', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'uvt-lobby-locate-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  mkdirSync(join(dir, 'sub'))
  writeFileSync(join(dir, 'index.html'), 'top')
  writeFileSync(join(dir, 'sub', 'index.html'), 'sub')
  assert.deepEqual(locate(dir, '/b/', '/b/'), { file: join(dir, 'index.html') })
  assert.deepEqual(locate(dir, '/b/', '/b/sub'), { redirect: '/b/sub/' })
  assert.deepEqual(locate(dir, '/b/', '/b/sub/'), { file: join(dir, 'sub', 'index.html') })
  assert.deepEqual(locate(dir, '/b/', '/b'), { redirect: '/b/' })
  assert.deepEqual(locate(dir, '/b/', '/b', '?q=1'), { redirect: '/b/?q=1' })
  assert.deepEqual(locate(dir, '/b/', '/'), { redirect: '/b/' })
  assert.deepEqual(locate(dir, '/', '/'), { file: join(dir, 'index.html') })
  assert.deepEqual(locate(dir, '/b/', '/b/sub', '?q=1'), { redirect: '/b/sub/?q=1' })
  assert.equal(locate(dir, '/b/', '/b/index.html/'), null)
  assert.equal(locate(dir, '/b/', '/other/'), null)
  assert.equal(locate(dir, '/b/', '/b/nothing/'), null)
})

test('another base path is served there, and a malformed one is refused', async (t) => {
  const served = await serveLobby({ base: '/fork/', port: 0 })
  t.after(() => served.close())
  assert.equal((await get(served.url, '/fork/')).body, renderLobby(PREVIEW_LOBBY))
  assert.equal((await get(served.url, '/UoN-Video-Tools/')).status, 404)
  for (const base of ['UoN-Video-Tools/', '/UoN-Video-Tools', '//', '/a//b/']) {
    await assert.rejects(serveLobby({ base, port: 0 }), /must start and end with/, base)
  }
})

test('stopping the server removes its build', async () => {
  const served = await serveLobby({ port: 0 })
  assert.ok(existsSync(join(served.dir, 'index.html')))
  await served.close()
  assert.equal(existsSync(served.dir), false)
})
