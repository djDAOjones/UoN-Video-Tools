/**
 * Vite's and Vitest's one configuration for the RE in Schools Video Tool
 * (UVT-12), after Name Graphics': the base path, the port, the two-part build
 * identity, the test runner's settings, and the development half of the swap
 * that puts the organisations' own media, kept on disk and out of the
 * repository, in place of the repository's placeholders.
 */
import { execSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { createReadStream, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { basename, extname, isAbsolute, join, relative, resolve, sep } from 'node:path'
import { searchForWorkspaceRoot, type Plugin } from 'vite'
import { defineConfig } from 'vitest/config'

import pkg from './package.json' with { type: 'json' }
import { BUILD_FOLDERS, buildRecordPath, fileHash, flatMediaNames, MEDIA_KIND_META, mediaPins, privateMediaSet, refusedAddress, SOURCE_NAME } from './scripts/private-media.mjs'

/** The commit-pinned build trace, `v<version>+<yyyymmdd>.<sha>`: non-secret, safe to show and copy. */
function buildId(): string {
  const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, '')
  let sha = 'nogit'
  try {
    sha = execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] })
      .toString()
      .trim()
  } catch {
    // Not a checkout: the build still names its version and day.
  }
  return `v${pkg.version}+${stamp}.${sha}`
}

/**
 * Which media this run uses: the organisations' own, where the git-ignored
 * `private-media/` is on this disk and whole, unless
 * `RE_SCHOOLS_MEDIA=placeholder` asks for the repository's placeholders or
 * the run is on GitHub. The set is swapped whole or not at all;
 * `scripts/private-media.mjs` decides. A folder that lacks a file stops the
 * server or the build with the files to put right; a test run, which reads no
 * media, goes on.
 */
const MEDIA = privateMediaSet()
if (MEDIA.kind === 'placeholder' && MEDIA.incomplete && process.env['VITEST'] === undefined) {
  throw new Error(`re-schools: ${MEDIA.reason}: put them right, or run with RE_SCHOOLS_MEDIA=placeholder`)
}

/** The hosts that keep a server on this machine alone. */
const LOOPBACK_HOSTS: ReadonlySet<string | boolean | undefined> = new Set([undefined, false, 'localhost', '127.0.0.1', '::1'])

/** The media types served from the folder. */
const MEDIA_TYPES: Readonly<Record<string, string>> = { '.png': 'image/png', '.svg': 'image/svg+xml', '.wav': 'audio/wav' }

/** The answer to an address that names the private folder or a build's. */
const FORBIDDEN = 403

/** The repository's top, which the manifest names its imports from. */
const REPOSITORY = resolve(import.meta.dirname, '..')

/** What is said where a server here is asked to open to the network. */
const NETWORK_REFUSED =
  're-schools: this tool is served to this machine only (localhost): its folder holds the organisations\u2019 files, in private-media/ and in a build made with them'

/** The queries that make an import an asset, whatever the file. */
const ASSET_QUERIES = ['url', 'raw', 'inline', 'no-inline'] as const

/**
 * The swap, in development, and what a server here gives out. Every server of
 * this tool, development or preview, is for this machine only and refuses to
 * start on any other host, since the folder it serves from holds the
 * organisations' files. A file of the private set answers for its path under
 * `media/` before the placeholder does, and only those files are ever read.
 * An address that names the private folder, or this tool's build folder,
 * which holds those files after a build made with them, is refused as well,
 * in any mode and any case, before Vite sees it. A build is left as it is
 * written: `npm run build` puts the set over the built placeholders
 * afterwards, once the build has succeeded.
 */
function privateMedia(): Plugin {
  let base = '/'
  let where = { base, root: '', outName: '' }
  return {
    name: 're-schools-private-media',
    configResolved(config) {
      base = config.base
      // Every build folder, this run's and the other mode's (UVT-18), named from the page's own address and by its place
      // on this disk as `/@fs/` reads it.
      where = { base, root: basename(config.root), outName: basename(resolve(config.root, config.build.outDir)) }
    },
    configureServer(server) {
      if (!LOOPBACK_HOSTS.has(server.config.server.host)) throw new Error(NETWORK_REFUSED)
      server.middlewares.use((request, response, next) => {
        let path = ''
        try {
          path = decodeURIComponent((request.url ?? '').split('?')[0] ?? '')
        } catch {
          // Not an address this server reads: left to Vite.
        }
        // Whatever its case, as this disk's file system reads names.
        if (refusedAddress(path, where)) {
          response.statusCode = FORBIDDEN
          response.end()
          return
        }
        const file = MEDIA.kind === 'project' && path.startsWith(base) ? MEDIA.files.get(path.slice(base.length)) : undefined
        if (file === undefined) {
          next()
          return
        }
        response.setHeader('Content-Type', MEDIA_TYPES[extname(file)] ?? 'application/octet-stream')
        response.setHeader('Cache-Control', 'no-store')
        createReadStream(file).pipe(response)
      })
    },
    // The page's own mark of which media it was built for, which the placing of the set must agree with.
    transformIndexHtml() {
      return [{ tag: 'meta', attrs: { name: MEDIA_KIND_META, content: MEDIA.kind }, injectTo: 'head' }]
    },
    configurePreviewServer(server) {
      if (!LOOPBACK_HOSTS.has(server.config.preview.host)) throw new Error(NETWORK_REFUSED)
    },
  }
}

/**
 * What the source may import, for the page and for the worker. A file of the
 * source's own kinds (code, styles, markup, settings) is imported as it is.
 * Any other file, whatever its format, and any file at all asked for as an
 * asset (`?url`, `?raw`, `?inline`), must be one `scripts/media-manifest.json`
 * pins, whole, or the server and the build stop. So no picture or sound
 * enters a build through the source, as a file or as text, unseen by the
 * gate. The install's own files are not the source's.
 */
function pinnedImports(): Plugin {
  const pins = mediaPins().imports
  return {
    name: 're-schools-pinned-imports',
    enforce: 'pre',
    load(id) {
      const [file = '', ...query] = id.split('?')
      if (file.includes('\0') || !isAbsolute(file) || file.split(sep).includes('node_modules')) return null
      const asked = new URLSearchParams(query.join('?'))
      if (SOURCE_NAME.test(file) && !ASSET_QUERIES.some((name) => asked.has(name))) return null
      const named = relative(REPOSITORY, file).split(sep).join('/')
      const pin = pins.get(named)
      if (pin === undefined || fileHash(file) !== pin) this.error(`${named} is imported as an asset and scripts/media-manifest.json does not pin it: the source imports only pinned media`)
      return null
    },
  }
}

/**
 * The build's record of the files Vite wrote, each by its path and SHA-256,
 * kept beside the build's folder and never in it. A folder gathered from the
 * build is held to it, so a file put there since, whatever its name or bytes,
 * is named; the media Vite copies from `public/` are held to the manifest
 * instead. The record is cleared as a build starts, so a build that fails
 * leaves none to vouch for an older folder.
 */
function buildRecord(): Plugin {
  let record = ''
  return {
    name: 're-schools-build-record',
    apply: 'build',
    configResolved(config) {
      record = buildRecordPath(resolve(config.root, config.build.outDir))
    },
    buildStart() {
      rmSync(record, { force: true })
    },
    writeBundle(options, bundle) {
      const dir = options.dir ?? ''
      const files = Object.fromEntries(
        Object.keys(bundle)
          .sort()
          .map((name) => [name, fileHash(join(dir, ...name.split('/')))]),
      )
      writeFileSync(record, `${JSON.stringify({ files }, null, 2)}\n`)
    },
  }
}

/**
 * The pinned media beside the page under their flat names, for the Xerte
 * build (UVT-18): `publicDir` is off there, so nothing else under `public/`
 * reaches it. Each file is the placeholder or open file the manifest pins;
 * `scripts/package-xerte.mjs` puts the organisations' own in the zip in
 * their place, never in this folder.
 */
function emitMediaFlat(names: ReadonlyMap<string, string>): Plugin {
  let root = import.meta.dirname
  return {
    name: 're-schools-media-flat',
    apply: 'build',
    configResolved(config) {
      root = config.root
    },
    generateBundle() {
      const pins = mediaPins().published
      for (const [path, fileName] of names) {
        // Read once and held to its pin before it is written, so `vite build --mode xerte` alone emits only pinned bytes.
        const source = readFileSync(resolve(root, 'public', ...path.split('/')))
        if (createHash('sha256').update(source).digest('hex') !== pins.get(path)) this.error(`public/${path} is not the file scripts/media-manifest.json pins: the Xerte build emits only pinned media`)
        this.emitFile({ type: 'asset', fileName, source })
      }
    },
  }
}

/** Vite 8.2.2's own `server.fs.deny`, which a list in the configuration replaces rather than extends. */
const VITE_DENIED = ['.env', '.env.*', '*.{crt,pem,key,p12,pfx,cer,der}', '.npmrc', '.yarnrc.yml', '**/.git/**']

/** A path as a glob that matches it alone: each character a glob reads as special, escaped. */
function globEscaped(path: string): string {
  return path.split(sep).join('/').replace(/[*?[\]{}()!+@|\\]/g, '\\$&')
}

/** The mode of the Xerte build, `vite build --mode xerte`. */
const XERTE_MODE = 'xerte'

export default defineConfig(({ mode }) => {
  // The Xerte package (UVT-18), as the Finisher's: relocatable, because Xerte serves an upload from a folder whose
  // address is not known until it exists; and flat, every file beside `index.html`, as Xerte takes an upload. The
  // media take flat names, an illustration and its thumbnail each its own, which the page reads through
  // `__MEDIA_FLAT_NAMES__`. The render worker loads nothing by address: the page sends it every file's bytes.
  const xerte = mode === XERTE_MODE
  const flatNames = xerte ? flatMediaNames(mediaPins().published.keys()) : null
  return {
    base: xerte ? './' : (process.env['BASE_PATH'] ?? '/'),
    publicDir: xerte ? false : 'public',
    plugins: [privateMedia(), pinnedImports(), buildRecord(), ...(flatNames === null ? [] : [emitMediaFlat(flatNames)])],
    server: {
      port: Number(process.env['PORT']) || 5175,
      fs: {
        allow: [searchForWorkspaceRoot(import.meta.dirname), resolve(import.meta.dirname, '../shared')],
        // Vite's own refusals, which a list here replaces, and this tool's private folder and both its build folders
        // (UVT-18), each by its own place on this disk, never a name another package's files share (Vite's client is in
        // its `dist/`): behind the address check `privateMedia()` makes first.
        deny: [...VITE_DENIED, ...['private-media', ...BUILD_FOLDERS].map((name) => `${globEscaped(resolve(import.meta.dirname, name))}/**`)],
      },
    },
    define: {
      __APP_VERSION__: JSON.stringify(`v${pkg.version}`),
      __BUILD_ID__: JSON.stringify(buildId()),
      // Which media this copy holds, so a copy with placeholders says so on its page.
      __MEDIA_KIND__: JSON.stringify(MEDIA.kind),
      // Each media path's flat name in the Xerte build; null where the media keep their folders.
      __MEDIA_FLAT_NAMES__: JSON.stringify(flatNames === null ? null : Object.fromEntries(flatNames)),
    },
    worker: { format: 'es', plugins: () => [pinnedImports()] },
    // The worker's one library, found before the first video is made: found late, the dev server reloads the page.
    optimizeDeps: { include: ['mediabunny'] },
    build: {
      target: 'esnext',
      // The Xerte build's own folder, so it never stands in for the preview's; `--outDir` overrides.
      outDir: xerte ? 'dist-xerte' : 'dist',
      // Flat for Xerte: the scripts and styles beside `index.html` rather than in `assets/`.
      assetsDir: xerte ? '' : 'assets',
      sourcemap: false,
      rollupOptions: {
        input: { app: 'index.html' },
      },
    },
    test: {
      environment: 'node',
      pool: 'forks',
      maxWorkers: 3,
      allowOnly: false,
      passWithNoTests: false,
      // The shared modules this tool imports are tested under its build values too, as in every tool that imports them.
      include: [
        'src/**/*.test.ts',
        'scripts/**/*.test.mjs',
        '../shared/core/**/*.test.ts',
        '../shared/ui/**/*.test.tsx',
      ],
    },
  }
})
