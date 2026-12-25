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
 * Every other brand pack's page is built and served beside it (VNG-8, wish
 * VNG-2.1), at the pack's id before that base path, such as
 * `/<id>/UoN-Video-Tools/name-graphics/`, so the gate opens each page a person
 * may be given. The neutral page's address and answers are as they were.
 *
 * Served on 127.0.0.1 as GitHub Pages serves the preview, after the root's
 * `scripts/serve-lobby.mjs` (UVT-8): a folder serves its `index.html`, a
 * folder named without its slash redirects to it, the server's root
 * redirects to the base path — the origin the accessibility pack's tools
 * start from — and anything else outside the build is a 404, with no
 * fallback to the page. Only GET and HEAD are answered; a request target
 * the URL parser refuses is a 400, never a crash.
 */

import { rmSync } from 'node:fs'
import { createServer } from 'node:http'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { NEUTRAL, packIds } from '../../shared/brand/packs.mjs'
import { DEFAULT_BASE, buildInto, temporaryFolder } from './check-build.mjs'
import { contentType, locate, readBuild } from './serve-files.mjs'

/** The port the accessibility gate's server listens on: the Finisher's preview takes 4173, the lobby's 4180. */
const DEFAULT_PORT = 4181

/**
 * One pack's page, built into a fresh temporary folder at `base`, read into
 * memory and the folder removed.
 *
 * @param {string} base the base path
 * @param {string} pack the brand pack's id
 * @returns {Map<string, Buffer>} the build's files, by their paths in it
 */
function builtPage(base, pack) {
  const directory = temporaryFolder('vng-serve-build-')
  const clean = () => rmSync(directory, { recursive: true, force: true })
  // As check-build.mjs: a signal during the build still removes the folder.
  const interrupted = () => {
    clean()
    process.exit(1)
  }
  const signals = /** @type {const} */ (['SIGINT', 'SIGTERM', 'SIGHUP'])
  for (const signal of signals) process.once(signal, interrupted)
  try {
    buildInto(directory, base, pack)
    return readBuild(directory)
  } finally {
    clean()
    for (const signal of signals) process.off(signal, interrupted)
  }
}

/**
 * Builds every pack's page, the neutral one at `base` and each other at its id
 * before it, holds them in memory and serves them; resolves to the neutral
 * page's URL and `close()`, which stops the server.
 *
 * @param {{ base?: string, port?: number, host?: string }} [options] the base path, the port (0 for any free one) and the host
 * @returns {Promise<{ url: string, close: () => Promise<void> }>}
 */
async function serveBuild({ base = DEFAULT_BASE, port = DEFAULT_PORT, host = '127.0.0.1' } = {}) {
  if (!/^\/(?:[^/]+\/)*$/.test(base)) throw new Error(`the base path must start and end with "/": ${base}`)
  const neutral = { base, files: builtPage(base, NEUTRAL) }
  const branded = packIds()
    .filter((id) => id !== NEUTRAL)
    .map((id) => ({ base: `/${id}${base}`, files: builtPage(`/${id}${base}`, id) }))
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
    // A pack's own address first, named with or without its last slash; anything else is the neutral page's to answer.
    const page = branded.find((pack) => `${url.pathname}/`.startsWith(pack.base)) ?? neutral
    const found = locate(page.files, page.base, url.pathname, url.search)
    const body = found?.file === undefined ? undefined : page.files.get(found.file)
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
  console.log(`serve-build: ${served.url} (every pack's build held in memory, its folder removed)`)
  /** @returns {void} */
  const stop = () => void served.close().then(() => process.exit(0))
  process.once('SIGINT', stop)
  process.once('SIGTERM', stop)
}
