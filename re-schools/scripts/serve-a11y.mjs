#!/usr/bin/env node
// The accessibility gate's server for the RE in Schools Video Tool (UVT-13),
// started by `tests/a11y/project.mjs`: `node scripts/serve-a11y.mjs [--port <n>]`.
//
// The page built as GitHub builds it for the preview, with the repository's
// placeholders (`RE_SCHOOLS_MEDIA=placeholder`), so the gate measures the same
// page on this machine and on CI, where the organisations' media never is; at
// the Pages base path, BASE_PATH, else `/UoN-Video-Tools/re-schools/`, as the
// deploy workflow derives it. The build goes into a new folder under the
// system's temporary folder, never the checkout, is held to the media pins as
// `scripts/check-build.mjs` holds its own (`buildProblems`), read into memory,
// and the folder and its record removed before the server listens, so nothing
// is left behind however the server is stopped (Playwright may end it with
// SIGKILL). Served on 127.0.0.1 alone, as every server of this tool is
// (UVT-12). Only GET and HEAD are answered; a request target the URL parser
// refuses is a 400, never a crash.
//
// This file is only ever run; `static-site.mjs` and `private-media.mjs` do
// nothing on an import.
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { buildProblems, buildRecordPath, readBuildRecord } from './private-media.mjs'
import { contentType, locate, readBuild } from './static-site.mjs'

/** The port: the Finisher's preview takes 4173, the lobby's gate 4180, Name Graphics' 4181. */
const DEFAULT_PORT = 4182

/** The preview's base path, as the deploy workflow derives it from the repository's name. */
const DEFAULT_BASE = '/UoN-Video-Tools/re-schools/'

/** The one host this tool's servers listen on (UVT-12). */
const HOST = '127.0.0.1'

const tool = fileURLToPath(new URL('..', import.meta.url))
const args = process.argv.slice(2)
const port = args[0] === '--port' && args.length === 2 ? Number(args[1]) : args.length > 0 ? Number.NaN : DEFAULT_PORT
const base = process.env['BASE_PATH'] || DEFAULT_BASE
if (!Number.isInteger(port) || port < 0 || port > 65535 || !/^\/(?:[^/]+\/)*$/.test(base)) {
  console.error('usage: node scripts/serve-a11y.mjs [--port <n>]  (BASE_PATH sets the base path, starting and ending with "/")')
  process.exit(2)
}

const out = mkdtempSync(join(tmpdir(), 're-schools-a11y-'))
const clean = () => {
  rmSync(out, { recursive: true, force: true })
  rmSync(buildRecordPath(out), { force: true })
}
// A signal during the build still removes the folder.
const interrupted = () => {
  clean()
  process.exit(1)
}
const signals = /** @type {const} */ (['SIGINT', 'SIGTERM', 'SIGHUP'])
for (const signal of signals) process.once(signal, interrupted)
/** @type {Map<string, Buffer>} */
let files
try {
  const built = spawnSync('npx', ['vite', 'build', '--outDir', out, '--emptyOutDir', '--logLevel', 'warn'], {
    cwd: tool,
    stdio: 'inherit',
    env: { ...process.env, RE_SCHOOLS_MEDIA: 'placeholder', BASE_PATH: base },
  })
  if (built.status !== 0) throw new Error(`serve-a11y: the build failed (exit ${built.status ?? built.signal})`)
  const wrong = buildProblems(out, readBuildRecord(buildRecordPath(out)))
  if (wrong.length > 0) throw new Error(`serve-a11y: the build is not one a public host may carry:\n${wrong.join('\n')}`)
  files = readBuild(out)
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
  if (found?.redirect !== undefined) {
    res.writeHead(301, { location: found.redirect }).end()
  } else if (found?.file !== undefined && body !== undefined) {
    res.writeHead(200, { 'content-type': contentType(found.file), 'content-length': body.length })
    res.end(req.method === 'HEAD' ? undefined : body)
  } else {
    res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }).end('Not found\n')
  }
})
server.listen(port, HOST, () => console.log(`serve-a11y: http://${HOST}:${port}${base} (the build held in memory, its folder removed)`))
const stop = () => server.close(() => process.exit(0))
process.once('SIGINT', stop)
process.once('SIGTERM', stop)
