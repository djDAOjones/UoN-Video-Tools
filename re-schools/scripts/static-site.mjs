// A built page served as GitHub Pages serves the preview (UVT-13), for the
// accessibility gate's server, `scripts/serve-a11y.mjs`; after Name Graphics'
// `scripts/serve-build.mjs` (VNG-15), read for the pattern and not imported,
// since no tool imports from another. It does nothing on an import.
//
// A folder serves its `index.html`, a folder named without its slash
// redirects to it, the server's root redirects to the base path, and
// anything else outside the build is a 404, with no fallback to the page.
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { extname, join, sep } from 'node:path'

/**
 * Each file type the build holds, by extension, with the type it is served
 * as: a module script must be served as JavaScript or the browser refuses it,
 * and the card's faces, pictures and music as what they are.
 *
 * @type {Readonly<Record<string, string>>}
 */
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.wav': 'audio/wav',
  '.woff2': 'font/woff2',
}

/**
 * The type a file in the build is served as, by its extension; an unknown
 * one is plain bytes.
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
 * `{ file }`, the file's key; `{ redirect }`, keeping the query as Pages
 * does; or null for a 404. The server's root and the base without its slash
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
