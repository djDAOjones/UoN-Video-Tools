#!/usr/bin/env node
/**
 * The accessibility gate's server (VNG-15), for `tests/a11y/project.mjs`:
 * the page built as `npm run check:build` builds it (`scripts/check-build.mjs`),
 * at the Pages base path — BASE_PATH, else `/UoN-Video-Tools/name-graphics/`,
 * as the deploy workflow derives it — into a new folder under the system's
 * temporary folder, never the checkout. The build is read into memory and the
 * folder removed before the server listens, so nothing is left behind however
 * the server is stopped (Playwright may end its web server with SIGKILL).
 *
 * Served on 127.0.0.1 as GitHub Pages serves the preview, after the root's
 * `scripts/serve-lobby.mjs` (UVT-8): a folder serves its `index.html`, a
 * folder named without its slash redirects to it, the server's root
 * redirects to the base path — the origin the accessibility pack's tools
 * start from — and anything else outside the build is a 404, with no
 * fallback to the page. Only GET and HEAD are answered; a request target
 * the URL parser refuses is a 400, never a crash.
 */

import { readFileSync, readdirSync, rmSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, join, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

import { DEFAULT_BASE, buildInto, temporaryFolder } from './check-build.mjs'

/** The port the accessibility gate's server listens on: the Finisher's preview takes 4173, the lobby's 4180. */
const DEFAULT_PORT = 4181

/**
 * Each file type the build can hold, by extension, with the type it is served
 * as; a module script must be served as JavaScript or the browser refuses it.
 *
 * @type {Record<string, string>}
 */
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
}

/**
 * The type a file in the build is served as, by its extension; an unknown one
 * is plain bytes.
 *
 * @param {string} name the file's path in the build
 * @returns {string} the content type
 */
export function contentType(name) {
  return TYPES[extname(name).toLowerCase()] ?? 'application/octet-stream'
}

/**
 * Every file in the build's folder, read into memory, keyed by its path in
 * the build with "/" between folders.
 *
 * @param {string} directory the build's folder
 * @returns {Map<string, Buffer>} the files
 */
export function readBuild(directory) {
  /** @type {Map<string, Buffer>} */
  const files = new Map()
  for (const name of readdirSync(directory, { recursive: true, encoding: 'utf8' })) {
    const path = join(directory, name)
    if (statSync(path).isFile()) files.set(name.split(sep).join('/'), readFileSync(path))
  }
  return files
}

/**
 * What a request path gets from the build's `files` served at `base`:
 * `{ file }`, the file's key; `{ redirect }`, keeping the query as Pages does;
 * or null for a 404. The server's root and the base without its slash
 * redirect to the base. The URL parser has already resolved dot segments,
 * encoded ones included; a decoded segment that is a dot segment, is empty
 * before the last, or holds a separator or NUL is refused, and a file asked
 * for as a folder, with a trailing slash, is a 404.
 *
 * @param {ReadonlyMap<string, unknown>} files the build's files, keyed by path
 * @param {string} base the base path, starting and ending with "/"
 * @param {string} pathname the request's path, as the URL parser left it
 * @param {string} [search] the request's query, kept on a redirect
 * @returns {{ file?: string, redirect?: string } | null} the file to serve, the address to redirect to, or null for a 404
 */
export function locate(files, base, pathname, search = '') {
  if (`${pathname}/` === base || (pathname === '/' && base !== '/')) return { redirect: `${base}${search}` }
  if (!pathname.startsWith(base)) return null
  /** @type {string[]} */
  let segments
  try {
    segments = pathname.slice(base.length).split('/').map(decodeURIComponent)
  } catch {
    return null
  }
  const last = segments.length - 1
  if (segments.some((s, i) => s === '.' || s === '..' || /[/\\\0]/.test(s) || (s === '' && i < last))) return null
  const key = segments.join('/')
  if (key === '' || key.endsWith('/')) {
    const index = `${key}index.html`
    return files.has(index) ? { file: index } : null
  }
  if (files.has(key)) return { file: key }
  for (const name of files.keys()) if (name.startsWith(`${key}/`)) return { redirect: `${pathname}/${search}` }
  return null
}

/**
 * Builds the page into a fresh temporary folder at `base`, reads it into
 * memory, removes the folder and serves the build; resolves to the page's URL
 * and `close()`, which stops the server.
 *
 * @param {{ base?: string, port?: number, host?: string }} [options] the base path, the port (0 for any free one) and the host
 * @returns {Promise<{ url: string, close: () => Promise<void> }>}
 */
async function serveBuild({ base = DEFAULT_BASE, port = DEFAULT_PORT, host = '127.0.0.1' } = {}) {
  if (!/^\/(?:[^/]+\/)*$/.test(base)) throw new Error(`the base path must start and end with "/": ${base}`)
  const directory = temporaryFolder('vng-serve-build-')
  const clean = () => rmSync(directory, { recursive: true, force: true })
  // As check-build.mjs: a signal during the build still removes the folder.
  const interrupted = () => {
    clean()
    process.exit(1)
  }
  const signals = /** @type {const} */ (['SIGINT', 'SIGTERM', 'SIGHUP'])
  for (const signal of signals) process.once(signal, interrupted)
  /** @type {Map<string, Buffer>} */
  let files
  try {
    buildInto(directory, base)
    files = readBuild(directory)
  } finally {
    clean()
    for (const signal of signals) process.off(signal, interrupted)
  }
  const server = createServer((req, res) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, { allow: 'GET, HEAD' }).end()
      return
    }
    /** @type {URL} */
    let url
    try {
      url = new URL(req.url ?? '/', 'http://localhost')
    } catch {
      res.writeHead(400, { 'content-type': 'text/plain; charset=utf-8' }).end('Bad request\n')
      return
    }
    const found = locate(files, base, url.pathname, url.search)
    const body = found?.file === undefined ? undefined : files.get(found.file)
    if (found?.redirect) {
      res.writeHead(301, { location: found.redirect }).end()
    } else if (found?.file !== undefined && body !== undefined) {
      res.writeHead(200, { 'content-type': contentType(found.file), 'content-length': body.length })
      res.end(req.method === 'HEAD' ? undefined : body)
    } else {
      res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }).end('Not found\n')
    }
  })
  await /** @type {Promise<void>} */ (
    new Promise((listening, failed) => {
      server.once('error', failed)
      server.listen(port, host, () => listening(undefined))
    })
  )
  const address = /** @type {import('node:net').AddressInfo} */ (server.address())
  /** @returns {Promise<void>} */
  const close = () => new Promise((done) => server.close(() => done()))
  return { url: `http://${host}:${address.port}${base}`, close }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2)
  const port = args[0] === '--port' && args.length === 2 ? Number(args[1]) : args.length ? NaN : DEFAULT_PORT
  if (!Number.isInteger(port) || port < 0 || port > 65535) {
    console.error('usage: node scripts/serve-build.mjs [--port <n>]  (BASE_PATH sets the base path)')
    process.exit(2)
  }
  const served = await serveBuild({ base: process.env['BASE_PATH'] || DEFAULT_BASE, port })
  console.log(`serve-build: ${served.url} (the build held in memory, its folder removed)`)
  /** @returns {void} */
  const stop = () => void served.close().then(() => process.exit(0))
  process.once('SIGINT', stop)
  process.once('SIGTERM', stop)
}
