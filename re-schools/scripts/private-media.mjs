// The organisations' media on this disk (UVT-12): the project's illustrations
// and logo, the partners' logos and the licensed music, kept in the
// git-ignored `private-media/` and laid out as `public/media/` is. The
// repository tracks a placeholder at each path instead.
//
// This file says whether that folder is here and whole, and which files it is:
// exactly the paths `scripts/media-manifest.json` pins a placeholder for, each
// a plain file inside the folder; and what a build may hold. It runs nothing
// on its own: Vite's configuration serves the set in development, and
// `scripts/media.mjs` is the commands that use it. The set is swapped whole or
// not at all, and the page says which it has: with no folder, on
// GitHub's runners, or where `RE_SCHOOLS_MEDIA=placeholder` asks, every
// placeholder stands; a folder that is here but lacks any one file stops the
// run with the files to put right, so no half set is ever served or built.
import { createHash } from 'node:crypto'
import { existsSync, lstatSync, readdirSync, readFileSync, realpathSync } from 'node:fs'
import { join, posix, resolve, sep } from 'node:path'
import { TextDecoder } from 'node:util'
import { fileURLToPath } from 'node:url'

const tool = fileURLToPath(new URL('..', import.meta.url))

/** The manifest of what the repository may publish, and the private set's fingerprints. */
export const MANIFEST = join(tool, 'scripts', 'media-manifest.json')

/**
 * Where a build's record of the files Vite wrote is kept: beside the build's
 * folder, never in it, so a folder gathered from the build is held to what
 * Vite wrote and to nothing written there since.
 * @param {string} out the build's folder
 */
export function buildRecordPath(out) {
  return `${resolve(out)}.build-record.json`
}

/**
 * The files a build's record says Vite wrote, each with its SHA-256, or null
 * where there is no record to read.
 * @param {string} recordFile the record
 * @returns {ReadonlyMap<string, string> | null}
 */
export function readBuildRecord(recordFile) {
  try {
    const files = JSON.parse(readFileSync(recordFile, 'utf8')).files
    return files !== null && typeof files === 'object' ? new Map(Object.entries(files)) : null
  } catch {
    return null
  }
}

/** The folders this tool's builds are written to: the Pages build's and the flat Xerte build's (UVT-18). */
export const BUILD_FOLDERS = ['dist', 'dist-xerte']

/**
 * Whether a server of this tool refuses an address, whatever its case: one
 * that names the private folder, or any of this tool's build folders (the
 * one this run writes and every other), from the page's own address or by
 * its place on this disk as `/@fs/` reads it. So a dev server in one mode
 * never gives out a build made in the other.
 * @param {string} path the address's path, decoded
 * @param {{ base: string, root: string, outName: string }} where the server's base, the tool's folder's name and this run's build folder's name
 * @returns {boolean} whether it is refused
 */
export function refusedAddress(path, { base, root, outName }) {
  // Read as the file system will be asked: backslashes as slashes, and `.`, `..` and doubled slashes resolved, so an
  // address that names a build folder the long way round is refused as the short one is.
  const lower = posix.normalize(`/${path.replaceAll('\\', '/')}`).toLowerCase()
  const names = new Set([outName, ...BUILD_FOLDERS].map((name) => name.toLowerCase()))
  if (lower.includes('private-media')) return true
  return [...names].some((name) => lower.startsWith(`${base}${name}/`.toLowerCase()) || lower.includes(`/${root}/${name}/`.toLowerCase()))
}

/**
 * The name of a zip of this tool made with the organisations' media: the
 * Xerte package's (`uon-re-schools-video-tool-<build id>-xerte.zip`) and any
 * earlier copy's. The media check refuses one staged or in a commit anywhere
 * in the repository, and git ignores it everywhere.
 */
export const PACKAGE_NAME = /(?:^|\/)[^/]*re-schools-video-tool[^/]*\.zip$/i

/**
 * One line of `git ls-files -s -z`, `mode name stage<TAB>path`: split at its
 * first tab only, since a path may hold tabs of its own.
 * @param {string} entry the line
 * @returns {{ mode: string, name: string, path: string }} its mode, git name and whole path
 */
export function indexEntry(entry) {
  const tab = entry.indexOf('\t')
  const [mode = '', name = ''] = (tab === -1 ? entry : entry.slice(0, tab)).split(' ')
  return { mode, name, path: tab === -1 ? '' : entry.slice(tab + 1) }
}

/** The folder that holds the organisations' media on this disk. */
export const PRIVATE_MEDIA_DIR = join(tool, 'private-media')

/**
 * A file this folder's source is made of, by its name: code, styles, markup,
 * settings and prose. Any other kind of file, whatever its format, is held to
 * be media: in git it belongs in `public/` as a pinned file, and the source
 * imports it only where the manifest pins it.
 */
export const SOURCE_NAME = /\.(?:ts|tsx|mts|js|mjs|cjs|json|css|scss|html|md)$|(?:^|\/)\.gitignore$/

/**
 * The pins of `scripts/media-manifest.json`, each the SHA-256 of a whole file.
 * @returns {{ published: ReadonlyMap<string, string>, placeholders: ReadonlyMap<string, string>, imports: ReadonlyMap<string, string> }}
 *   every file `public/` may hold, by its path there; the placeholders among them; and every asset the source may import, by its path from the repository's top
 */
export function mediaPins() {
  const manifest = JSON.parse(readFileSync(MANIFEST, 'utf8'))
  return {
    published: new Map([...Object.entries(manifest.open), ...Object.entries(manifest.placeholders)]),
    placeholders: new Map(Object.entries(manifest.placeholders)),
    imports: new Map(Object.entries(manifest.imports)),
  }
}

/** The SHA-256 of a file on disk, as the manifest writes it. */
export function fileHash(file) {
  return createHash('sha256').update(readFileSync(file)).digest('hex')
}

/** The paths the folder answers for, each from the page's folder (`media/logos/project.png`), sorted. */
export function privateMediaPaths() {
  return [...mediaPins().placeholders.keys()].sort()
}

/** Every entry under a folder, as paths from it with forward slashes; a link is named, never followed. */
function entriesUnder(folder, prefix = '') {
  return readdirSync(folder).flatMap((name) => {
    const stat = lstatSync(join(folder, name))
    if (stat.isDirectory()) return entriesUnder(join(folder, name), `${prefix}${name}/`)
    return [{ path: `${prefix}${name}`, plain: stat.isFile() }]
  })
}

/** The build's own text: the page, its scripts and its stylesheets. */
const TEXT_NAME = /\.(?:html|js|css)$/

/** Media carried inline in text. */
const INLINE_MEDIA = /data:(?:image|audio|video|font|application)\//i

/** Where the build writes its scripts and styles. */
const BUILT_TEXT_PLACE = /^assets\/[^/]+\.(?:js|css)$/

/** Where the flat Xerte build writes them: beside the page. */
const FLAT_TEXT_PLACE = /^[^/]+\.(?:js|css)$/

/** A media path the flat build can name: under `media/`, each part of letters, digits, dots, hyphens and underscores. */
const FLAT_NAMEABLE = /^media(?:\/[A-Za-z0-9_][A-Za-z0-9._-]*)+$/

/**
 * A media file's name in the flat Xerte build (UVT-18), where every file sits
 * beside the page: its path with each `/` a `-`, so
 * `media/illustrations/ill-01.png` is `media-illustrations-ill-01.png` and
 * its thumbnail `media-thumbs-ill-01.png`.
 * @param {string} path the file's path from the page's folder, under `media/`
 * @returns {string} its flat name
 * @throws {Error} for a path not under `media/` or not plainly named
 */
export function flatMediaName(path) {
  if (!FLAT_NAMEABLE.test(path)) throw new Error(`${path} is not a media path the flat build can name`)
  return path.split('/').join('-')
}

/**
 * The flat names of media paths, each path with its own: no two the same,
 * case ignored, as Xerte's disk and the owner's may ignore it.
 * @param {Iterable<string>} paths the paths, each under `media/`
 * @returns {Map<string, string>} each path with its flat name, in the paths' order
 * @throws {Error} for a path `flatMediaName` refuses, or two paths whose flat names are one
 */
export function flatMediaNames(paths) {
  const names = new Map()
  const taken = new Map()
  for (const path of paths) {
    const name = flatMediaName(path)
    const other = taken.get(name.toLowerCase())
    if (other !== undefined && other !== path) throw new Error(`${other} and ${path} have one flat name, ${name}`)
    taken.set(name.toLowerCase(), path)
    names.set(path, name)
  }
  return names
}

/** A file's bytes as text, or null where they are not: not UTF-8, or holding a NUL, as a picture or a sound does. */
function asText(bytes) {
  try {
    const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes)
    return text.includes('\0') ? null : text
  } catch {
    return null
  }
}

/** A folder the placing of the set works in, inside the private folder, by its name. */
export const PLACING_PREFIX = '.placing-'

/**
 * What stops a build of this tool being one a public host may carry: every
 * file in it is held to the manifest. Its `media/` is exactly the pinned set,
 * each file whole by its hash; any other file is the page, a script, a
 * stylesheet or an import the manifest pins; no text carries media inline;
 * nothing is a link. So a file that reached the build by `public/`, by an
 * import, by a stylesheet's address or inlined is named here, whatever route
 * it took.
 * Every file but the pinned media must also be one the build's record says
 * Vite wrote, with the same bytes, and every file the record names must be
 * there.
 * The Xerte build (UVT-18) is flat: every file beside the page, the media
 * under their flat names (`flatMediaName`) and the scripts and styles at the
 * top, and a file in a folder is named.
 * @param {string} out the build's folder
 * @param {ReadonlyMap<string, string> | null} record what Vite wrote, from `readBuildRecord`
 * @param {{ flat?: boolean }} [layout] `flat` for the Xerte build
 * @returns {string[]} each thing wrong, none for a build with the placeholders and nothing else
 */
export function buildProblems(out, record, { flat = false } = {}) {
  const pins = mediaPins()
  const pinnedImports = new Set(pins.imports.values())
  // Each pinned file by where the build holds it: under media/, or beside the page by its flat name.
  const published = flat
    ? new Map([...flatMediaNames(pins.published.keys())].map(([path, name]) => [name, pins.published.get(path) ?? '']))
    : pins.published
  const isMedia = flat ? (/** @type {string} */ path) => published.has(path) : (/** @type {string} */ path) => path.startsWith('media/')
  const textPlace = flat ? FLAT_TEXT_PLACE : BUILT_TEXT_PLACE
  let entries = []
  try {
    if (!lstatSync(join(out, 'index.html')).isFile()) return [`${out} has no index.html: it is not a finished build`]
    entries = entriesUnder(out)
  } catch {
    return [`${out} is not a finished build that can be read`]
  }
  const { current, retired } = privateFingerprints()
  const organisations = new Set([...current, ...retired])
  const wrong = []
  if (record === null) wrong.push('there is no record of the files Vite wrote for this build: build it again')
  for (const { path, plain } of entries) {
    if (!plain) {
      wrong.push(`${path} is a link or not a plain file`)
      continue
    }
    const file = join(out, ...path.split('/'))
    if (flat && path.includes('/')) wrong.push(`${path} is in a folder, and the Xerte build is flat`)
    // Whatever it is called and wherever it sits: a file of the private set, now or before, by its fingerprint.
    if (organisations.has(gitName(file))) wrong.push(`${path} is one of the organisations' files`)
    if (!isMedia(path) && record !== null && record.get(path) !== fileHash(file)) {
      wrong.push(`${path} is not a file the build's record says Vite wrote, with these bytes`)
    }
    if (isMedia(path)) {
      if (published.get(path) !== fileHash(file)) wrong.push(`${path} is not a file scripts/media-manifest.json pins`)
    } else if (TEXT_NAME.test(path)) {
      // The build writes its page at the top and its scripts and styles in assets/, or beside the page in the flat build, each as text.
      if (path !== 'index.html' && !textPlace.test(path)) wrong.push(`${path} is not where the build writes its page, scripts and styles`)
      const text = asText(readFileSync(file))
      if (text === null) wrong.push(`${path} is not text: a file renamed, not one the build wrote`)
      else if (INLINE_MEDIA.test(text)) wrong.push(`${path} carries media inline`)
    } else if (!pinnedImports.has(fileHash(file))) {
      wrong.push(`${path} is not an import scripts/media-manifest.json pins`)
    }
  }
  for (const path of [...published.keys(), ...(record?.keys() ?? [])]) {
    if (!entries.some((entry) => entry.path === path)) wrong.push(`the build lacks ${path}`)
  }
  return wrong
}

/**
 * A file's name in git: the SHA-1 git gives a file of these bytes, worked out
 * here so that no git is needed to know it.
 * @param {string} file the file on disk
 */
export function gitName(file) {
  const bytes = readFileSync(file)
  return createHash('sha1').update(`blob ${bytes.length}\0`).update(bytes).digest('hex')
}

/**
 * The git names of the private set's files, kept in the manifest: hashes
 * only, nothing of the files themselves. The media check knows the
 * organisations' files by these even where one has been moved out of the
 * folder, or on a disk that never had it; a file since replaced in the set is
 * still an organisation's, and its fingerprint is kept as retired.
 * @returns {{ current: string[], retired: string[] }} the set's files now, and every file it held before
 */
export function privateFingerprints() {
  const manifest = JSON.parse(readFileSync(MANIFEST, 'utf8'))
  return { current: manifest.privateFingerprints ?? [], retired: manifest.retiredFingerprints ?? [] }
}

/** The name of the page's mark of which media it was built for. */
export const MEDIA_KIND_META = 're-schools-media'

/**
 * Which media a build's page was built for, as its own mark says: the page
 * tells its viewer so, and the files put in the build must agree with it.
 * @param {string} out the build's folder
 * @returns {string | null} `project`, `placeholder`, or null where the head has not exactly one such meta element
 */
export function builtMediaKind(out) {
  let page = ''
  try {
    page = readFileSync(join(out, 'index.html'), 'utf8')
  } catch {
    return null
  }
  return pageMediaKind(page)
}

/**
 * Which media a page was built for, as its own mark says, read from its text:
 * as `builtMediaKind` reads a build's page.
 * @param {string} page the page's text
 * @returns {string | null} `project`, `placeholder`, or null where the head has not exactly one such meta element
 */
export function pageMediaKind(page) {
  // Read only where the page has the plain shape Vite writes, so no reading of it here can differ from the browser's:
  // the doctype and the html start tag before an explicit head; in the head, with only HTML's whitespace between them,
  // meta, link and base tags, a title of plain text and scripts with no content, each tag's attributes read whole;
  // then an explicit end of the head and the body's start tag. Anything else there, a comment, other text, another tag, a character reference
  // or a head never closed, makes the page one with no known mark: a browser might read it otherwise.
  const marks = []
  let inHead = false
  let at = 0
  for (;;) {
    at += HTML_SPACE.exec(page.slice(at))?.[0].length ?? 0
    PAGE_TOKEN.lastIndex = at
    const token = PAGE_TOKEN.exec(page)
    if (token === null) return null
    at = PAGE_TOKEN.lastIndex
    const [whole, rawText, closing = '', tag = '', attributes = ''] = token
    const name = tag.toLowerCase()
    if (!inHead) {
      if (name === 'head' && !closing && attributes === '') inHead = true
      else if (!(whole.toLowerCase().startsWith('<!doctype') || (name === 'html' && !closing))) return null
    } else if (name === 'head' && closing && attributes === '') {
      // The head ends there only where the body's start tag follows at once: anything between, a browser puts in the head.
      at += HTML_SPACE.exec(page.slice(at))?.[0].length ?? 0
      PAGE_TOKEN.lastIndex = at
      const next = PAGE_TOKEN.exec(page)
      if (next === null || next[2] !== '' || (next[3] ?? '').toLowerCase() !== 'body') return null
      break
    } else if (rawText !== undefined) {
      // A title of plain text, or a script with no content: nothing in either is a tag.
      continue
    } else if (closing || !HEAD_TAGS.has(name)) {
      return null
    } else if (name === 'meta') {
      const read = attributesOf(attributes)
      if (read.get('name')?.toLowerCase() === MEDIA_KIND_META) marks.push(read)
    }
  }
  return marks.length === 1 ? (marks[0]?.get('content') ?? null) : null
}

/** HTML's own whitespace, the five characters it skips between tags, at the start of the text. */
const HTML_SPACE = /^[\t\n\f\r ]*/

/** HTML's whitespace, as a pattern's class. */
const SPACE = String.raw`[\t\n\f\r ]`

/** One attribute, with the whitespace before it: its name, and its value, double-quoted, single-quoted or bare, with no `<` or character reference; each part in a group. */
const ATTRIBUTE = String.raw`${SPACE}+([a-zA-Z][a-zA-Z0-9-]*)(?:${SPACE}*=${SPACE}*(?:"([^"<&]*)"|'([^'<&]*)'|([^\t\n\f\r "'=<>${'`'}&]+)))?`

/** A tag's whole attribute list, the same shape as `ATTRIBUTE` with no groups, an optional `/` at its end. */
const ATTRIBUTES = String.raw`(?:${SPACE}+[a-zA-Z][a-zA-Z0-9-]*(?:${SPACE}*=${SPACE}*(?:"[^"<&]*"|'[^'<&]*'|[^\t\n\f\r "'=<>${'`'}&]+))?)*${SPACE}*\/?`

/**
 * A page's next part, read from where the last ended (sticky): the doctype; a title of plain text or a script with
 * no content, each with its end tag; or a tag, `/` in the second group for an end tag, its exact name in the third
 * and its whole attribute list in the fourth.
 */
const PAGE_TOKEN = new RegExp(
  String.raw`<!doctype${SPACE}+html${SPACE}*>|(<title>[^<&]*<\/title>|<script${ATTRIBUTES}><\/script>)|<(\/?)([a-zA-Z][a-zA-Z0-9-]*)(${ATTRIBUTES})>`,
  'iy',
)

/** The tags the head may hold, beside its title and scripts: each needs no end tag. */
const HEAD_TAGS = new Set(['meta', 'link', 'base'])

/** An element's attributes, by their names in lower case, the first of a name standing, from its attribute list as `PAGE_TOKEN` read it whole. */
function attributesOf(text) {
  const attributes = new Map()
  for (const m of text.matchAll(new RegExp(ATTRIBUTE, 'g'))) {
    const name = (m[1] ?? '').toLowerCase()
    if (!attributes.has(name)) attributes.set(name, m[2] ?? m[3] ?? m[4] ?? '')
  }
  return attributes
}

/**
 * Which media this run uses.
 * @param {Record<string, string | undefined>} [env] the environment: `RE_SCHOOLS_MEDIA=placeholder` asks for the repository's own, and GitHub's runners always get it
 * @returns {{ kind: 'project', files: ReadonlyMap<string, string> } | { kind: 'placeholder', reason: string, incomplete: boolean }}
 *   the whole set, each path with its file on disk, or why the placeholders stand
 */
export function privateMediaSet(env = process.env) {
  if (env['RE_SCHOOLS_MEDIA'] === 'placeholder') return { kind: 'placeholder', reason: 'RE_SCHOOLS_MEDIA=placeholder asks for the placeholders', incomplete: false }
  // A build on GitHub's runners is for a public host, whatever its disk holds.
  if (env['GITHUB_ACTIONS'] === 'true') return { kind: 'placeholder', reason: 'a build on GitHub uses the placeholders', incomplete: false }
  if (!existsSync(PRIVATE_MEDIA_DIR)) return { kind: 'placeholder', reason: 'there is no private-media/ on this disk', incomplete: false }
  const root = realpathSync(PRIVATE_MEDIA_DIR)
  const files = new Map()
  const lacking = []
  for (const path of privateMediaPaths()) {
    // The folder mirrors `media/`, so `media/logos/x.png` is `private-media/logos/x.png`.
    const file = join(PRIVATE_MEDIA_DIR, ...path.split('/').slice(1))
    let whole = false
    try {
      // A plain file, not a link, and inside the folder once every link above it is followed.
      whole = lstatSync(file).isFile() && realpathSync(file).startsWith(root + sep)
    } catch {
      // Not there.
    }
    if (whole) files.set(path, file)
    else lacking.push(path)
  }
  if (lacking.length > 0) {
    return { kind: 'placeholder', reason: `private-media/ lacks ${lacking.length} of its ${lacking.length + files.size} files as plain files (${lacking.join(', ')})`, incomplete: true }
  }
  return { kind: 'project', files }
}
