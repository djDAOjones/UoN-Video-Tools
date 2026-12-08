#!/usr/bin/env node
/**
 * The gate's build check (VNG-15): the page built as the deploy workflow
 * builds it, at the Pages base path, into a new folder under the system's
 * temporary folder — never `dist/`, which the gate must not write (the
 * deploy workflow checks it is absent after the gate) — then checked and
 * removed. After the Finisher's `scripts/check-build.mjs` (VH-76): the folder
 * goes on every exit path, a signal included.
 *
 * What it proves of the build: `index.html`, its comments aside, has the
 * React entry's empty `#root`, loads a module script and a stylesheet, and
 * every script, stylesheet, module preload and preload it loads, resolved
 * as the browser resolves it, lies under the base path and is a file in the
 * build; it names no unbuilt source; and, the brand pack owning the typeface
 * (the rules' Always), no font file is bundled but the built pack's own, byte
 * for byte, no page, stylesheet or script declares a font face but one its
 * pack's `tokens.css` declares, and none names IBM Plex, the face Carbon's
 * Sass would otherwise bring.
 *
 * The brand packs (VNG-2): every pack under `brands/` is built, the neutral
 * one by a plain build and each other by its mode. The neutral build's
 * shipped files, source maps included, carry nothing of any other pack, its
 * marks read from that pack alone (`packMarks`): its name and words, its
 * palette's prefix and colours (white and black aside, no one's), its faces
 * and its asset files by their bytes, base64 or text; each other pack's
 * build carries all of its own and its licences, so a detector that finds
 * nothing fails; and a `brands/` with no pack beside the neutral one fails,
 * leaving the check nothing to compare. Vite loads
 * its configuration natively, so nothing is written under `node_modules/`,
 * and the temporary folder is refused inside the repository.
 */

import { Buffer } from 'node:buffer'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, statSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { inflateSync } from 'node:zlib'

import { BRANDS, NEUTRAL, packIds, readPack } from './brand-packs.mjs'

/** The preview's base path on Pages, as the deploy workflow derives it from the repository's name. */
export const DEFAULT_BASE = '/UoN-Video-Tools/name-graphics/'

/** This folder, where Vite finds `vite.config.ts` and `index.html`. */
const FOLDER = resolve(dirname(fileURLToPath(import.meta.url)), '..')

/**
 * A new, empty folder under the system's temporary folder, refused when that
 * lies inside the repository (TMPDIR can point anywhere), so a build or a
 * served copy never lands in the checkout.
 *
 * @param {string} prefix the folder name's start
 * @returns {string} the folder's path
 */
export function temporaryFolder(prefix) {
  const parent = realpathSync(tmpdir())
  const inside = relative(realpathSync(resolve(FOLDER, '..')), parent)
  if (inside === '' || !(inside === '..' || inside.startsWith(`..${sep}`) || isAbsolute(inside))) {
    throw new Error(`the temporary folder ${parent} is inside the repository: set TMPDIR outside it`)
  }
  return mkdtempSync(join(parent, prefix))
}

/**
 * Builds the page into `directory` with Vite, found as Node finds it from the
 * root's one install, at the base path `base` (the config reads BASE_PATH),
 * for the brand pack `pack`: the neutral one by a plain build, as the deploy
 * workflow builds it, any other by its mode. Throws if the build fails.
 *
 * @param {string} directory an empty folder outside the checkout
 * @param {string} base the base path, starting and ending with "/"
 * @param {string} [pack] the brand pack's id
 */
export function buildInto(directory, base, pack = NEUTRAL) {
  const vite = join(dirname(createRequire(import.meta.url).resolve('vite/package.json')), 'bin', 'vite.js')
  // The folder is outside the project's root, so Vite asks before emptying
  // it: it is ours and was made empty a moment ago. The native loader imports
  // the config as Node does, where the default bundles it into node_modules/.
  const args = ['build', '--configLoader', 'native', '--outDir', directory, '--emptyOutDir', '--logLevel', 'warn']
  if (pack !== NEUTRAL) args.push('--mode', pack)
  execFileSync(process.execPath, [vite, ...args], {
    cwd: FOLDER,
    env: { ...process.env, BASE_PATH: base },
    stdio: 'inherit',
  })
}

/**
 * What is wrong with the build in `directory` for the base path `base` and the
 * brand pack `pack`, one line each; empty when nothing is. A font file or a
 * declared face passes only where it is the pack's own.
 *
 * @param {string} directory the build's folder
 * @param {string} base the base path it was built for
 * @param {string} [pack] the brand pack it was built for
 * @param {string} [brands] the packs' folder
 * @returns {string[]} the problems found
 */
export function problems(directory, base, pack = NEUTRAL, brands = BRANDS) {
  const own = packMarks(pack, brands)
  /** @type {string[]} */
  const found = []
  const indexPath = join(directory, 'index.html')
  if (!existsSync(indexPath)) return ['no index.html']
  // What the browser reads: a commented-out element is no element.
  const html = readFileSync(indexPath, 'utf8').replace(/<!--[\s\S]*?-->/g, '')
  // An attribute's value as HTML writes it: double-quoted, single-quoted or bare.
  /** @param {string} attrs @param {string} name @returns {string | undefined} */
  const attribute = (attrs, name) => {
    const m = new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'=<>\`]+))`, 'i').exec(attrs)
    return m ? (m[1] ?? m[2] ?? m[3]) : undefined
  }
  const mounts = [...html.matchAll(/<div\b([^>]*)>\s*<\/div>/gi)].filter(([, attrs = '']) => attribute(attrs, 'id') === 'root')
  if (mounts.length === 0) found.push('index.html has no empty #root for the React entry')
  if (/\/src\//.test(html)) found.push('index.html names an unbuilt source under /src/')
  // Addresses resolve from the page, or from its <base href> where it has one, as the browser resolves them.
  const origin = 'http://pages.invalid'
  const baseHref = attribute(/<base\b([^>]*)>/i.exec(html)?.[1] ?? '', 'href')
  const page = new URL(baseHref ?? '', new URL(base, origin))
  let modules = 0
  let sheets = 0
  for (const [, tag = '', attrs = ''] of html.matchAll(/<(script|link)\b([^>]*)>/gi)) {
    /** @type {string | undefined} */
    let url
    if (tag.toLowerCase() === 'script') {
      url = attribute(attrs, 'src')
      if (url === undefined) continue
      if (attribute(attrs, 'type') === 'module') modules++
    } else {
      // rel is a list of tokens, in any case: an alternate stylesheet is checked, but is not the page's own.
      const rels = (attribute(attrs, 'rel') ?? '').toLowerCase().split(/\s+/)
      if (!['stylesheet', 'modulepreload', 'preload'].some((r) => rels.includes(r))) continue
      url = attribute(attrs, 'href')
      if (rels.includes('stylesheet') && !rels.includes('alternate')) sheets++
    }
    // The address as the browser resolves it: its path, a query or fragment aside, must lie under the base on the
    // page's own origin and name a file the build holds.
    const resolved = url === undefined ? undefined : new URL(url, page)
    if (resolved === undefined || resolved.origin !== origin || !resolved.pathname.startsWith(base)) {
      found.push(`index.html loads ${url ?? `a ${tag} with no address`}, outside ${base}`)
    } else {
      const file = join(directory, ...decodeURIComponent(resolved.pathname.slice(base.length)).split('/'))
      if (!statSync(file, { throwIfNoEntry: false })?.isFile()) found.push(`index.html loads ${url}, not in the build`)
    }
  }
  if (modules === 0) found.push('index.html loads no module script')
  if (sheets === 0) found.push('index.html loads no stylesheet')
  for (const name of files(directory)) {
    if (/\.(woff2?|ttf|otf|eot)$/i.test(name)) {
      // The pack's own font, byte for byte, is its typeface; any other is not.
      const bytes = readFileSync(join(directory, name))
      if (!own.assets.some((asset) => asset.bytes.equals(bytes))) found.push(`a font file is bundled: ${name}`)
    }
    // A face embedded as a data: URL leaves no font file behind, only its @font-face, in a stylesheet, a page's
    // <style> or a script's injected CSS.
    if (!/\.(css|html|m?js)$/i.test(name)) continue
    const text = readFileSync(join(directory, name), 'utf8')
    const declared = [...text.matchAll(/@font-face/gi)].length
    const owned = faceFamilies(text).filter((family) => own.faces.includes(family.toLowerCase())).length
    if (declared > owned) found.push(`${name} declares a font face`)
    if (/IBM Plex/i.test(text)) found.push(`${name} names IBM Plex`)
  }
  return found
}

/**
 * Every file in `directory`, at any depth, by its path from it.
 *
 * @param {string} directory a folder
 * @returns {string[]} the files' paths, `/`-separated
 */
function files(directory) {
  return readdirSync(directory, { recursive: true, encoding: 'utf8' })
    .filter((name) => statSync(join(directory, name)).isFile())
    .map((name) => name.split(sep).join('/'))
}

/**
 * The family each `@font-face` rule in `css` declares, in order; a rule
 * whose family cannot be read gives none, so it is never taken for a pack's.
 *
 * @param {string} css a stylesheet, or text holding one
 * @returns {string[]} the families
 */
function faceFamilies(css) {
  return [...css.matchAll(/@font-face\s*\{([^}]*)\}/gi)].flatMap(([, body = '']) => {
    const family = /(?:^|[;{\s])font-family\s*:\s*(?:"([^"]+)"|'([^']+)'|([^;"'}]+))/i.exec(body)
    const value = family ? (family[1] ?? family[2] ?? family[3] ?? '').trim() : ''
    return value === '' ? [] : [value]
  })
}

/** White and black, in every pack's palette and no one's mark. */
const NO_ONES = ['#ffffff', '#000000']

/**
 * A colour written as CSS writes hex, `#rgb`, `#rgba`, `#rrggbb` or
 * `#rrggbbaa`, as its six lowercase digits, its alpha aside: a translucent
 * colour is still the colour, as a minifier writes `rgb(… / 50%)`, with an
 * alpha byte. Undefined for any other length.
 *
 * @param {string} hex the digits, without `#`
 * @returns {string | undefined} the colour, `#rrggbb`
 */
function colour(hex) {
  const digits = hex.toLowerCase()
  const long = digits.length === 3 || digits.length === 4 ? [...digits].map((d) => d + d).join('') : digits
  return long.length === 6 || long.length === 8 ? `#${long.slice(0, 6)}` : undefined
}

/**
 * Every colour in `text` written as hex or as `rgb()`/`rgba()` with three
 * whole numbers, normalised as `colour` writes them, alpha aside.
 *
 * @param {string} text any text
 * @returns {Set<string>} the colours
 */
function coloursIn(text) {
  /** @type {Set<string>} */
  const found = new Set()
  for (const [, hex = ''] of text.matchAll(/#([0-9a-f]{3,8})(?![0-9a-z_-])/gi)) {
    const c = colour(hex)
    if (c) found.add(c)
  }
  for (const [, r = '', g = '', b = ''] of text.matchAll(/rgba?\(\s*(\d{1,3})[\s,]+(\d{1,3})[\s,]+(\d{1,3})\s*[,/)]/gi)) {
    found.add(`#${[r, g, b].map((n) => Math.min(255, Number(n)).toString(16).padStart(2, '0')).join('')}`)
  }
  return found
}

/**
 * A pack's marks, read from its folder alone, never from a build.
 *
 * @typedef {object} PackMarks
 * @property {string} id the pack's id
 * @property {string[]} words its organisation's name and its words
 * @property {string} prefix its palette's own prefix, `--<id>-`
 * @property {string[]} colours its palette's colours (its `--<id>-*` tokens' hex values, alpha aside), white and black aside
 * @property {string[]} faces the families its `@font-face` rules declare, lowercase
 * @property {{ name: string, bytes: Buffer }[]} assets its asset files, by their path in `assets/`
 */

/**
 * The marks of the pack `id`, from `brands/<id>/` alone: `pack.json`'s name
 * and words, the prefix `--<id>-`, the hex values of `tokens.css`'s
 * `--<id>-*` tokens (white and black aside), its `@font-face` families and
 * the files in its `assets/` (an empty file is no mark).
 *
 * @param {string} id the pack's id
 * @param {string} [brands] the packs' folder
 * @returns {PackMarks} its marks
 */
export function packMarks(id, brands = BRANDS) {
  const { name, words } = readPack(id, brands)
  // Comments aside: a palette's colour is a declared one.
  const tokens = readFileSync(join(brands, id, 'tokens.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
  const prefix = `--${id}-`
  /** @type {Set<string>} */
  const colours = new Set()
  const escaped = prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  for (const [, hex = ''] of tokens.matchAll(new RegExp(`${escaped}[\\w-]*\\s*:\\s*#([0-9a-f]{3,8})(?![0-9a-z])`, 'gi'))) {
    const c = colour(hex)
    if (c && !NO_ONES.includes(c)) colours.add(c)
  }
  const folder = join(brands, id, 'assets')
  const assets = existsSync(folder)
    ? files(folder)
        .map((file) => ({ name: file, bytes: readFileSync(join(folder, file)) }))
        .filter((asset) => asset.bytes.length > 0)
    : []
  return {
    id,
    words: [...(name === null ? [] : [name]), ...words],
    prefix,
    colours: [...colours].sort(),
    faces: [...new Set(faceFamilies(tokens).map((family) => family.toLowerCase()))],
    assets,
  }
}

/** Asset files read as text, besides by their bytes. */
const TEXT_ASSET = /\.(svg|txt|css|json|xml|html?)$/i

/** Files a build ships that are not text: read by their bytes alone. */
const BINARY = /\.(woff2?|ttf|otf|eot|png|jpe?g|gif|webp|avif|ico|wasm|mp[34]|webm|wav|ogg)$/i

/**
 * The text a binary file carries readably, such as an image's copyright or
 * comment field: its printable ASCII, every other byte a line break, so a
 * word of any length is read whole; text compressed inside the file is not
 * read. A short word may be found by chance in a binary's bytes: a false
 * fail, which the check accepts where it would not a false pass.
 *
 * @param {Buffer} bytes the file
 * @returns {string} its readable text
 */
function printable(bytes) {
  return bytes.toString('latin1').replace(/[^\x20-\x7e\t\r\n]+/g, '\n')
}

/**
 * A PNG's text fields, each by itself: `tEXt`, `zTXt` and `iTXt`, inflated
 * where compressed, read within their chunk, so a word at a field's end is
 * not run into the checksum's bytes. Empty for any other file.
 *
 * @param {Buffer} bytes the file
 * @returns {string[]} the fields' keywords and text
 */
function pngText(bytes) {
  /** @type {string[]} */
  const fields = []
  if (!bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return fields
  for (let at = 8; at + 8 <= bytes.length; ) {
    const length = bytes.readUInt32BE(at)
    const type = bytes.toString('latin1', at + 4, at + 8)
    const data = bytes.subarray(at + 8, Math.min(bytes.length, at + 8 + length))
    at += 12 + length
    const nul = data.indexOf(0)
    if (nul < 0 || !['tEXt', 'zTXt', 'iTXt'].includes(type)) continue
    const keyword = data.toString('latin1', 0, nul)
    try {
      if (type === 'tEXt') fields.push(keyword, data.toString('latin1', nul + 1))
      else if (type === 'zTXt') fields.push(keyword, inflateSync(data.subarray(nul + 2)).toString('latin1'))
      else {
        // iTXt: a compression flag and method, a language tag and a translated keyword, each ended by a NUL, then text.
        const compressed = data[nul + 1] === 1
        const language = data.indexOf(0, nul + 3)
        const translated = language < 0 ? -1 : data.indexOf(0, language + 1)
        if (translated < 0) continue
        const text = data.subarray(translated + 1)
        fields.push(keyword, data.toString('utf8', language + 1, translated), (compressed ? inflateSync(text) : text).toString('utf8'))
      }
    } catch {
      // A field that does not inflate is read as the file's printable bytes alone.
    }
  }
  return fields
}

/**
 * A text with the escapes a script or JSON writes in a string read as the
 * characters they stand for, a line break as a space, so `"Credits\nAcme"`
 * shows its words apart.
 *
 * @param {string} text any text
 * @returns {string} the text unescaped
 */
function unescaped(text) {
  return text
    .replace(/\\u\{([0-9a-f]{1,6})\}|\\u([0-9a-f]{4})|\\x([0-9a-f]{2})/gi, (whole, braced, four, two) => {
      const code = Number.parseInt(braced ?? four ?? two, 16)
      return code <= 0x10ffff ? String.fromCodePoint(code) : whole
    })
    .replace(/\\[nrtbfv0]/g, ' ')
}

/**
 * Each `data:` URL in `text`: its media type and parameters, and its data,
 * read to the quote or backtick that opened the URL, or to the bracket that
 * opened it, else to the first space, quote or closing bracket; so an inlined
 * SVG's own brackets and single quotes stay inside it.
 *
 * @param {string} text any text
 * @returns {{ meta: string, data: string }[]} the URLs
 */
function dataUrls(text) {
  /** @type {{ meta: string, data: string }[]} */
  const found = []
  for (const match of text.matchAll(/data:([^,"'`()\s]*),/gi)) {
    const at = match.index ?? 0
    const start = at + match[0].length
    const opener = text[at - 1] ?? ''
    let end = -1
    if (['"', "'", '`'].includes(opener)) end = text.indexOf(opener, start)
    else if (opener === '(') end = text.indexOf(')', start)
    else {
      const stop = text.slice(start).search(/[\s"'`)]/)
      end = stop < 0 ? -1 : start + stop
    }
    found.push({ meta: match[1] ?? '', data: text.slice(start, end < 0 ? text.length : end) })
  }
  return found
}

/**
 * Text as a mark's text is compared: whitespace, quotes and backslashes
 * removed, so a file inlined by the build, its quotes swapped and its spaces
 * collapsed, is still found.
 *
 * @param {string} text any text
 * @returns {string} the text compared
 */
function squeezed(text) {
  return text.replace(/[\s"'\\]+/g, '')
}

/**
 * What a build's files carry, to be searched for marks: each file's bytes and
 * each `data:` URL's decoded bytes; each file's name; each binary file's
 * printable bytes and a PNG's text fields; each text file's text, and again
 * with a string's escapes read, with the base path set aside only
 * where it begins the address of a file the build holds, as a page's src or
 * href, a stylesheet's url() or a script's string, a source map's parts apart
 * (its `sources` as paths from the repository's root, each `sourcesContent`
 * entry as itself, the rest as JSON), and each `data:` URL's decoded text.
 *
 * @param {string} directory the build's folder
 * @param {string} base the base path it was built for
 * @returns {{ blobs: Buffer[], texts: { file: string, text: string }[] }} what it carries
 */
function carried(directory, base) {
  const root = realpathSync(resolve(FOLDER, '..'))
  /** @type {Buffer[]} */
  const blobs = []
  /** @type {{ file: string, text: string }[]} */
  const texts = []
  const escapedBase = base.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  // Where an address opens: a page's src or href, a stylesheet's url(), a script's string.
  /** @param {string} opens @returns {RegExp} */
  const addressAfter = (opens) => new RegExp(`(${opens})${escapedBase}assets/([^"'\`()\\s?#]+)`, 'g')
  const addresses = {
    // On a start tag alone: an example of one shown in a page's text is escaped, `&lt;img src=…`.
    html: addressAfter(`<[a-z][^<>]*?\\s(?:src|href)\\s*=\\s*["']?`),
    css: addressAfter(`url\\(\\s*["']?`),
    other: addressAfter(`["'\`]`),
  }
  /** @param {string} whole @param {string} open @param {string} name @returns {string} */
  const setAside = (whole, open, name) =>
    statSync(join(directory, 'assets', ...name.split('/')), { throwIfNoEntry: false })?.isFile() ? `${open}assets/${name}` : whole
  /**
   * Adds `text` to what is searched, again with its escapes read, and each
   * `data:` URL in it decoded and searched as a shipped file is: its bytes,
   * its printable bytes and a PNG's fields, and its text, its own `data:` URLs
   * in turn, a few deep.
   *
   * @param {string} file the file it came from
   * @param {string} text the text
   * @param {number} [depth] how many `data:` URLs it lies within
   */
  const add = (file, text, depth = 0) => {
    texts.push({ file, text })
    const plain = unescaped(text)
    if (plain !== text) texts.push({ file, text: plain })
    if (depth > 3) return
    for (const { meta, data } of dataUrls(text)) {
      if (/;base64$/i.test(meta)) {
        const decoded = Buffer.from(/^[A-Za-z0-9+/=]*/.exec(data)?.[0] ?? '', 'base64')
        blobs.push(decoded)
        for (const field of [printable(decoded), ...pngText(decoded)]) texts.push({ file, text: field })
        add(file, decoded.toString('utf8'), depth + 1)
      } else {
        let decoded = data
        try {
          decoded = decodeURIComponent(data)
        } catch {
          // Not percent-encoding throughout: its text as it is.
        }
        add(file, decoded, depth + 1)
      }
    }
  }
  for (const file of files(directory)) {
    const bytes = readFileSync(join(directory, file))
    blobs.push(bytes)
    // A file's own name ships too, as its address.
    texts.push({ file, text: file })
    if (BINARY.test(file)) {
      for (const text of [printable(bytes), ...pngText(bytes)]) texts.push({ file, text })
      continue
    }
    // The base path, the repository's name, is set aside only where it begins the address of a file the build
    // holds, as a page's src or href, a stylesheet's url() or a script's string, never in a page's text.
    const kind = /\.html?$/i.test(file) ? 'html' : /\.css$/i.test(file) ? 'css' : 'other'
    const text = bytes.toString('utf8').replace(addresses[kind], setAside)
    /** @type {string[]} */
    let parts = [text]
    if (file.endsWith('.map')) {
      try {
        const { sources = [], sourcesContent = [], sourceRoot = '', ...rest } = JSON.parse(text)
        // The map names its sources relative to itself: from the repository's root they name the build's sources,
        // not the folders of the machine it was built on.
        const at = realpathSync(dirname(join(directory, file)))
        const paths = sources.map((/** @type {unknown} */ source) =>
          typeof source === 'string' ? relative(root, resolve(at, sourceRoot, source)).split(sep).join('/') : String(source),
        )
        parts = [...paths, ...sourcesContent.map((/** @type {unknown} */ c) => (typeof c === 'string' ? c : '')), JSON.stringify(rest)]
      } catch {
        // Not a map JSON reads: its text as it is.
      }
    }
    for (const part of parts) add(file, part)
  }
  return { blobs, texts }
}

/**
 * Where a build carries each of a pack's marks: for each mark, the files that
 * carry it, by its name.
 *
 * @param {PackMarks} marks the pack's marks
 * @param {{ blobs: Buffer[], texts: { file: string, text: string }[] }} build what the build carries
 * @returns {{ mark: string, found: boolean }[]} each mark and whether the build carries it
 */
function search(marks, build) {
  /** @param {(text: string) => boolean} test */
  const inText = (test) => build.texts.some(({ text }) => test(text))
  /** @type {{ mark: string, found: boolean }[]} */
  const results = []
  for (const word of marks.words) {
    const pattern = word.trim().split(/\s+/).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('\\s+')
    const whole = new RegExp(`(?<![\\p{L}\\p{N}_])${pattern}(?![\\p{L}\\p{N}_])`, 'iu')
    results.push({ mark: `word "${word}"`, found: inText((text) => whole.test(text)) })
  }
  const prefix = marks.prefix.toLowerCase()
  results.push({ mark: `prefix ${marks.prefix}`, found: inText((text) => text.toLowerCase().includes(prefix)) })
  const colours = new Set(build.texts.flatMap(({ text }) => [...coloursIn(text)]))
  for (const c of marks.colours) results.push({ mark: `colour ${c}`, found: colours.has(c) })
  for (const face of marks.faces) {
    const pattern = face.split(/\s+/).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('\\s+')
    const whole = new RegExp(`(?<![\\p{L}\\p{N}_])${pattern}(?![\\p{L}\\p{N}_])`, 'iu')
    results.push({ mark: `face ${face}`, found: inText((text) => whole.test(text)) })
  }
  const squeezedTexts = build.texts.map(({ text }) => squeezed(text))
  for (const { name, bytes } of marks.assets) {
    const base64 = bytes.toString('base64')
    const asText = TEXT_ASSET.test(name) ? squeezed(bytes.toString('utf8')) : ''
    const found =
      build.blobs.some((blob) => blob.includes(bytes)) ||
      inText((text) => text.includes(base64)) ||
      (asText !== '' && squeezedTexts.some((text) => text.includes(asText)))
    results.push({ mark: `asset ${name}`, found })
  }
  return results
}

/**
 * What is wrong with the build in `directory` for the brand pack `pack`, one
 * line each: the neutral build carrying any mark of any other pack, or a
 * `brands/` with no other pack to hold it to; another pack's build lacking
 * any mark of its own, or a licence (`assets/*.txt`) at `assets/<name>`
 * byte for byte.
 *
 * @param {string} directory the build's folder
 * @param {string} base the base path it was built for
 * @param {string} pack the brand pack it was built for
 * @param {string} [brands] the packs' folder
 * @returns {string[]} the problems found
 */
export function brandProblems(directory, base, pack, brands = BRANDS) {
  /** @type {string[]} */
  const found = []
  const build = carried(directory, base)
  if (pack === NEUTRAL) {
    const others = packIds(brands).filter((id) => id !== NEUTRAL)
    if (others.length === 0) return ['brands/ has no pack beside the neutral one, so the neutral build is held to nothing']
    for (const id of others) {
      for (const { mark } of search(packMarks(id, brands), build).filter((r) => r.found)) {
        found.push(`the neutral build carries ${id}'s ${mark}`)
      }
    }
    return found
  }
  const marks = packMarks(pack, brands)
  for (const { mark } of search(marks, build).filter((r) => !r.found)) found.push(`the ${pack} build lacks its ${mark}`)
  for (const { name, bytes } of marks.assets.filter((asset) => /^[^/]+\.txt$/i.test(asset.name))) {
    const emitted = join(directory, 'assets', name)
    if (!existsSync(emitted) || !readFileSync(emitted).equals(bytes)) found.push(`the ${pack} build lacks its licence assets/${name}`)
  }
  return found
}

/**
 * Whether the build in `directory` carries its own pack's language key and
 * its address for better wording (VNG-4), each as a quoted string in a script
 * it ships (in any of JavaScript's three quotes, as the minifier chooses): the
 * page remembers the reader's language under that key, so a build carrying
 * another key, or none, would forget it or share it with the wrong pages; so
 * is a build carrying another pack's key beside its own, which a script could
 * read. The address is the note's link; a pack with none has no link, and
 * no build may carry another pack's.
 *
 * @param {string} directory the build's folder
 * @param {string} pack the brand pack it was built for
 * @param {string} [brands] the packs' folder
 * @returns {string[]} the problems found
 */
export function keyProblems(directory, pack, brands = BRANDS) {
  const scripts = files(directory)
    .filter((name) => /\.m?js$/i.test(name))
    .map((name) => readFileSync(join(directory, name), 'utf8'))
  /** @param {string} key @returns {boolean} */
  const ships = (key) => [JSON.stringify(key), `'${key}'`, `\`${key}\``].some((q) => scripts.some((text) => text.includes(q)))
  const { languageKey, translationFeedback } = readPack(pack, brands)
  /** @type {string[]} */
  const found = ships(languageKey) ? [] : [`the ${pack} build lacks its language key ${languageKey}`]
  if (translationFeedback !== null && !ships(translationFeedback)) found.push(`the ${pack} build lacks its address ${translationFeedback}`)
  for (const id of packIds(brands).filter((other) => other !== pack)) {
    const other = readPack(id, brands)
    if (other.languageKey !== languageKey && ships(other.languageKey)) found.push(`the ${pack} build carries ${id}'s language key ${other.languageKey}`)
    if (other.translationFeedback !== null && other.translationFeedback !== translationFeedback && ships(other.translationFeedback)) {
      found.push(`the ${pack} build carries ${id}'s address ${other.translationFeedback}`)
    }
  }
  return found
}

/**
 * The command: every pack built in a temporary folder and checked, the folder removed. A function, not run at the top
 * level, so this module has finished loading before it imports the page checks, which import it through
 * serve-build.mjs (VNG-4).
 */
async function main() {
  const base = process.env['BASE_PATH'] || DEFAULT_BASE
  const ids = packIds()
  const directory = temporaryFolder('vng-check-build-')
  const clean = () => rmSync(directory, { recursive: true, force: true })
  // Signals first, so an interrupt during the build cannot leave the folder
  // behind; `process.exit` in the handler, or Node would carry on.
  for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) {
    process.once(signal, () => {
      clean()
      process.exit(1)
    })
  }
  try {
    // The page checks, imported here rather than above, as they serve a build through serve-build.mjs, which imports
    // this file; inside the outer `try`, so a browser that cannot start still leaves no folder behind.
    const { launchBrowser, pageProblems } = await import('./check-pages.mjs')
    const browser = await launchBrowser()
    try {
      /** @type {string[]} */
      const found = []
      for (const id of ids) {
        const folder = join(directory, id)
        buildInto(folder, base, id)
        found.push(
          ...[...problems(folder, base, id), ...brandProblems(folder, base, id), ...keyProblems(folder, id), ...(await pageProblems(folder, base, id, browser))].map(
            (problem) => `${id}: ${problem}`,
          ),
        )
      }
      for (const problem of found) console.error(`check:build: ${problem}`)
      console.log(
        found.length === 0
          ? `check:build: every pack builds at ${base} (${ids.join(', ')}), the neutral build carries no other pack's marks, each other carries its own, each its own language key and address, and each page restores its own key's choice, stores a new one and links its note as its pack says; checked in a temporary folder`
          : `check:build: ${found.length} problem(s)`,
      )
      if (found.length > 0) process.exitCode = 1
    } finally {
      await browser.close()
    }
  } finally {
    clean()
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error)
    process.exitCode = 1
  })
}
