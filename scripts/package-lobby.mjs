// The lobbies' Xerte packages (UVT-11, step 6; PLAN-14.2): each lobby's flat
// zip, its page and a README, and the one zip with a folder for each Xerte
// page, the staff lobby's, the student lobby's and the Finisher's two
// editions', the student edition once, written into the root's `release/`,
// which git ignores. Each lobby is the page `scripts/build-lobby.mjs` builds for
// Xerte. The Finisher's two zips are its own `npm run package:xerte`'s, given
// by path: each must be its edition's whole release for its Xerte page, as
// its own README describes it, and is unpacked into its folder as it is. Route Plotter
// is not this repository's; Name Graphics joins when it ships (VNG-9).
//
// Every zip is named for the commit it is built from, its date and hash read
// from git, and its files dated at that commit, so a commit packs to the same
// bytes. A dirty tree is refused, as the Finisher's packaging refuses one: a
// package of uncommitted code would claim to be code it is not.
//
// usage: node scripts/package-lobby.mjs [--staff-finisher <zip> --student-finisher <zip>]
// (`npm run package:lobby -- …`); without the Finisher's zips only the two lobbies' are written.
import { Buffer } from 'node:buffer'
import { execFileSync } from 'node:child_process'
import { lstatSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { TextDecoder } from 'node:util'
import { LOBBY_CONFIG, loadTsx, renderLobby } from './build-lobby.mjs'
import { headTitle } from './check-site-title.mjs'
import { readZip, writeZip } from './zip.mjs'

/** The repository's root, where `release/` is. */
export const ROOT = fileURLToPath(new URL('..', import.meta.url))

/** The lobby's words, read where the page reads them. */
const WORDS_MODULE = fileURLToPath(new URL('../lobby/words.ts', import.meta.url))

/** @typedef {'staff' | 'student'} Edition */
/** @typedef {import('./zip.mjs').ZipEntry} ZipEntry */

/**
 * A Xerte page the one zip holds a folder for: its address, its folder's name
 * (the page's number and the name, kebab-case), and the name it goes by.
 *
 * @typedef {{ address: string, folder: string, name: string }} Site
 */

/**
 * The page's number at the end of a Xerte address, as `play_57302`.
 *
 * @param {string} address the page's address
 * @returns {string} its number
 * @throws {Error} for an address that is not a Xerte page's
 */
export function xertePage(address) {
  const found = /^https:\/\/xerte\.nottingham\.ac\.uk\/(play_\d+)$/.exec(address)
  if (!found) throw new Error(`${address} is not a Xerte page's address`)
  return found[1]
}

/**
 * A name in kebab-case, as a file's or a folder's: lower case, each run of
 * anything but a letter or a digit one hyphen.
 *
 * @param {string} name the name
 * @returns {string} the name in kebab-case
 */
export const kebab = (name) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

/**
 * What the packager reads of the lobby's config: each lobby's page and the
 * Finisher's two on Xerte.
 *
 * @typedef {{ LOBBY_ADDRESSES: Record<Edition, string>, TOOLS: Record<'finisherStaff' | 'finisherStudent', { href: { xerte: string } }> }} LobbyConfig
 */

/**
 * What it reads of a language's words: each lobby's title, and the
 * Finisher's names as the staff lobby gives them.
 *
 * @typedef {{ staff: { title: string, tools: Record<'finisherStaff' | 'finisherStudent', { name: string }> }, student: { title: string } }} LobbyWords
 */

/**
 * The four Xerte pages the one zip fills, each lobby's and each Finisher
 * edition's, from the lobby's config and English words.
 *
 * @returns {{ lobbies: Record<Edition, Site>, finishers: Record<Edition, Site> }} the pages
 */
export function xerteSites() {
  const { LOBBY_ADDRESSES, TOOLS } = /** @type {LobbyConfig} */ (loadTsx(LOBBY_CONFIG))
  const english = /** @type {{ WORDS: Record<string, LobbyWords> }} */ (loadTsx(WORDS_MODULE)).WORDS['en-GB']
  /** @type {(address: string, name: string) => Site} */
  const site = (address, name) => ({ address, folder: `${xertePage(address)}-${kebab(name)}`, name })
  return {
    lobbies: {
      staff: site(LOBBY_ADDRESSES.staff, english.staff.title),
      student: site(LOBBY_ADDRESSES.student, english.student.title),
    },
    finishers: {
      staff: site(TOOLS.finisherStaff.href.xerte, english.staff.tools.finisherStaff.name),
      student: site(TOOLS.finisherStudent.href.xerte, english.staff.tools.finisherStudent.name),
    },
  }
}

/**
 * The README beside a lobby's page, in the shape of the Finisher's: what it is,
 * where it is hosted and how. It names only its own lobby.
 *
 * @param {Site} site the lobby's Xerte page
 * @param {string} stamp the build: the commit's date and hash
 * @param {number} bytes the page's size
 * @returns {string} the README
 */
export function lobbyReadme(site, stamp, bytes) {
  return `${site.name} — the lobby, build ${stamp}
One page, index.html, its styles, font and script inside it: no other file,
no server-side code, nothing to compile.
Hosted at ${site.address}

HOW TO HOST
  Upload index.html into the media folder of the Xerte project above,
  replacing the one there, then open the page. This README may go with it;
  the page does not need it.

  Each tool's link opens that tool's own Xerte page as the whole window. The
  lobby holds no copy of any tool.

REQUIREMENTS
  - Nothing of the server but the file itself: the page asks for nothing
    else and sends nothing anywhere.
  - Any current browser. Without its script the page stays in English, and
    every link still works.

FILES
  index.html  ${bytes.toLocaleString('en-GB')} bytes
`
}

/**
 * A lobby's flat Xerte package: its page built for Xerte and its README.
 *
 * @param {Edition} edition the lobby
 * @param {string} stamp the build: the commit's date and hash
 * @returns {{ name: string, entries: ZipEntry[] }} the zip's file name and its files
 */
export function lobbyPackage(edition, stamp) {
  const site = xerteSites().lobbies[edition]
  const page = Buffer.from(renderLobby({ edition, home: 'xerte' }), 'utf8')
  return {
    name: `${kebab(site.name)}-${stamp}-site.zip`,
    entries: [
      { name: 'index.html', data: page },
      { name: 'README-HOSTING.txt', data: Buffer.from(lobbyReadme(site, stamp, page.length), 'utf8') },
    ],
  }
}

/** UTF-8 that must be whole. */
const utf8 = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true })

/** Elements whose content is text, holding no tags, up to their own end tag. */
const RAW_TEXT = new Set(['script', 'style', 'title', 'textarea'])

/**
 * Elements whose references this reader does not follow: SVG and MathML,
 * parsed by other rules; a base, which moves every reference; a style sheet,
 * which names its own; a frameset, in which other tags are dropped; a
 * template, whose content HTML parses in modes of its own; and the elements
 * besides those above whose content HTML reads as text.
 */
const UNCHECKED_ELEMENTS = new Set(['base', 'frameset', 'iframe', 'math', 'noembed', 'noframes', 'noscript', 'plaintext', 'style', 'svg', 'template', 'xmp'])

/**
 * A name in ASCII lower case, as HTML compares tag and attribute names.
 *
 * @param {string} name the name
 * @returns {string} the name lowered
 */
const asciiLower = (name) => name.replace(/[A-Z]+/g, (upper) => upper.toLowerCase())

/** Attributes but `src` and `href` that name a resource, or hold styles or markup that may. */
const UNCHECKED_ATTRIBUTES = new Set(['action', 'background', 'data', 'formaction', 'http-equiv', 'imagesrcset', 'manifest', 'ping', 'poster', 'srcdoc', 'srcset', 'style', 'xlink:href'])

/**
 * A page's references, read as HTML reads its tags: the value of every `src`
 * and `href` attribute of a start tag, the name in any case, `=` with
 * whitespace round it or none, the value in double quotes, single quotes or
 * none. Nothing is read inside a comment, which ends as HTML ends one:
 * `<!-->` and `<!--->` at once, any other at the first `-->` or `--!>` after
 * its opener; a doctype, a bogus comment or an end tag; or the text of a
 * script, style, title or textarea. Character references are left as
 * written. What it does not follow is listed apart, for the packager to
 * refuse: each element or attribute named above; a script holding `<!--`,
 * which HTML may read past its first end tag; and a script, style, title or
 * textarea opened inside a select, where HTML may drop the tag and read on.
 *
 * @param {string} html the page
 * @returns {{ references: string[], unchecked: string[] }} the references in order, and each form not followed, as `<svg>` or `srcset`
 */
export function pageReferences(html) {
  /** @type {string[]} */
  const references = []
  /** @type {string[]} */
  const unchecked = []
  const space = /[\t\n\f\r ]*/y
  const skip = (/** @type {number} */ from) => {
    space.lastIndex = from
    space.exec(html)
    return space.lastIndex
  }
  let inSelect = false
  let i = 0
  while (i < html.length) {
    const lt = html.indexOf('<', i)
    if (lt === -1) break
    if (html.startsWith('<!--', lt)) {
      let stop = html.length
      if (html.startsWith('<!-->', lt)) stop = lt + 5
      else if (html.startsWith('<!--->', lt)) stop = lt + 6
      else {
        for (const end of ['-->', '--!>']) {
          const at = html.indexOf(end, lt + 4)
          if (at !== -1) stop = Math.min(stop, at + end.length)
        }
      }
      i = stop
      continue
    }
    const tag = /<(\/?)([a-zA-Z][^\t\n\f\r />]*)/y
    tag.lastIndex = lt
    const open = tag.exec(html)
    if (!open) {
      // A doctype, a bogus comment, `<?…>` or `</` with no name runs to the next `>`; any other `<` is text.
      const close = /^<[!?/]/.test(html.slice(lt, lt + 2)) ? html.indexOf('>', lt + 2) : lt
      i = close === -1 ? html.length : close + 1
      continue
    }
    // An end tag's attributes are read only to find where it ends.
    const start = open[1] === ''
    const element = asciiLower(open[2])
    if (start && UNCHECKED_ELEMENTS.has(element)) unchecked.push(`<${element}>`)
    if (start && inSelect && RAW_TEXT.has(element)) unchecked.push(`<${element}> in a select`)
    if (element === 'select') inSelect = start
    i = tag.lastIndex
    for (;;) {
      while (i < html.length && /[\t\n\f\r /]/.test(html[i])) i += 1
      if (i >= html.length || html[i] === '>') {
        i += 1
        break
      }
      const nameAt = /[^\t\n\f\r />][^\t\n\f\r />=]*/y
      nameAt.lastIndex = i
      const name = nameAt.exec(html)?.[0] ?? html[i]
      i = skip(i + name.length)
      if (html[i] !== '=') continue
      i = skip(i + 1)
      let value = ''
      const quote = html[i]
      if (quote === '"' || quote === "'") {
        const close = html.indexOf(quote, i + 1)
        const stop = close === -1 ? html.length : close
        value = html.slice(i + 1, stop)
        i = stop + 1
      } else {
        const bare = /[^\t\n\f\r >]*/y
        bare.lastIndex = i
        value = bare.exec(html)?.[0] ?? ''
        i += value.length
      }
      const attribute = asciiLower(name)
      if (!start) continue
      if (attribute === 'src' || attribute === 'href') references.push(value)
      else if (UNCHECKED_ATTRIBUTES.has(attribute)) unchecked.push(attribute)
    }
    if (start && RAW_TEXT.has(element)) {
      const end = new RegExp(`</${element}[\\t\\n\\f\\r />]`, 'ig')
      end.lastIndex = i
      const close = end.exec(html)
      const stop = close ? close.index : html.length
      if (element === 'script' && html.slice(i, stop).includes('<!--')) unchecked.push('<!-- in a script')
      i = stop
    }
  }
  return { references, unchecked }
}

/**
 * The build ids a release's scripts carry for a version, as the Finisher's
 * packaging reads them (its `readBuildId`): `v<version>+<date>.<hash>`.
 *
 * @param {readonly string[]} scripts the text of every script
 * @param {string} version the version, as `v0.4.1`
 * @returns {string[]} each build id found, once
 */
export function buildIds(scripts, version) {
  const escaped = version.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const pattern = new RegExp(`${escaped}\\+\\d{8}\\.[0-9a-z]+`, 'g')
  return [...new Set(scripts.flatMap((text) => text.match(pattern) ?? []))]
}

/**
 * A Finisher edition's files from its zip, checked to be that edition's
 * release for its Xerte page, whole: flat; its README its edition's, naming
 * a version and a build of it, hosted at the page's address, and listing
 * every other file with its size, as the zip holds them; its page titled
 * with the edition's name and every file it names in the zip; and the build
 * its README names carried by its scripts. A refusal names the option given
 * and the zip to give instead.
 *
 * @param {Edition} edition the edition
 * @param {Site} site the edition's Xerte page
 * @param {Buffer} zip the edition's zip
 * @returns {{ entries: ZipEntry[], build: string }} its files, and its README's first line
 * @throws {Error} for a zip that is not the edition's whole release for its page
 */
export function finisherFiles(edition, site, zip) {
  const again = `give ${site.name}'s zip for ${site.address}, as the Finisher's \`npm run package:xerte${edition === 'student' ? ' -- --edition student' : ''}\` makes it`
  /** @returns {never} */
  const refuse = (/** @type {string} */ why) => {
    throw new Error(`--${edition}-finisher: ${why}; ${again}`)
  }
  /** @type {ZipEntry[]} */
  let entries = []
  try {
    entries = readZip(zip)
  } catch (error) {
    refuse(error instanceof Error ? error.message : String(error))
  }
  const folders = entries.filter((entry) => entry.name.includes('/'))
  if (folders.length) refuse(`the zip is not flat: ${folders.map((entry) => entry.name).join(', ')}`)
  const file = (/** @type {string} */ name) => {
    const found = entries.find((entry) => entry.name === name)
    if (!found) refuse(`the zip has no ${name}`)
    try {
      return utf8.decode(found.data)
    } catch {
      return refuse(`its ${name} is not UTF-8`)
    }
  }
  const readme = file('README-HOSTING.txt').split('\n')
  const first = /^(.+) (v\d+\.\d+\.\d+\S*) — build (\S+)$/.exec(readme[0])
  if (!first || first[1] !== site.name || buildIds([first[3]], first[2])[0] !== first[3]) refuse(`its README is not ${site.name}'s release: ${JSON.stringify(readme[0])}`)
  const [, , version, build] = first
  if (!readme.includes(`Hosted at ${site.address}`)) refuse(`its README does not say it is hosted at ${site.address}, so it is for another page`)
  // Each listed file's size is read from the line's right, so a name may hold spaces; the list and the zip must match
  // one for one, a file listed twice included.
  const listed = readme.slice(readme.indexOf('FILES') + 1).filter((line) => line.trim() !== '')
  const rows = listed.map((line) => /^ {2}(.+?) +([\d,]+) bytes$/.exec(line))
  if (!readme.includes('FILES') || rows.length === 0 || rows.some((row) => !row)) refuse('its README lists its files in no form this packager reads')
  const want = rows.map((row) => `${row?.[1]} ${row?.[2].replace(/,/g, '')}`)
  const have = entries.filter((entry) => entry.name !== 'README-HOSTING.txt').map((entry) => `${entry.name} ${entry.data.length}`)
  /** @type {Map<string, number>} */
  const count = new Map()
  for (const row of want) count.set(row, (count.get(row) ?? 0) + 1)
  for (const row of have) count.set(row, (count.get(row) ?? 0) - 1)
  const odd = [...count].filter(([, n]) => n !== 0).map(([row, n]) => `${row} ${n > 0 ? 'listed, not held' : 'held, not listed'}${Math.abs(n) > 1 ? ` (${Math.abs(n)})` : ''}`)
  if (odd.length) refuse(`its files are not the ones its README lists: ${odd.join(', ')}`)
  const page = file('index.html')
  const title = headTitle(page)
  if (title !== site.name) refuse(`its page is titled ${JSON.stringify(title)}`)
  const { references, unchecked } = pageReferences(page)
  if (unchecked.length) refuse(`its page holds ${[...new Set(unchecked)].join(', ')}, which this packager does not check`)
  for (const ref of references) {
    if (ref === '' || ref.startsWith('#') || /^[a-z][a-z0-9+.-]*:|^\/\//i.test(ref)) continue
    if (/[&%\\]/.test(ref) || ref.startsWith('/')) refuse(`its page names ${ref}, a form this packager does not check`)
    const name = ref.replace(/[?#].*$/, '').replace(/^\.\//, '')
    if (!entries.some((entry) => entry.name === name)) refuse(`its page names ${ref}, which the zip does not hold`)
  }
  const carried = buildIds(
    entries.filter((entry) => entry.name.endsWith('.js')).map((entry) => entry.data.toString('utf8')),
    version,
  )
  if (carried.length !== 1 || carried[0] !== build) refuse(`its scripts carry ${carried.length ? carried.join(', ') : 'no build'} for ${version}, not the build its README names, ${build}`)
  return { entries, build: readme[0] }
}

/**
 * The one zip of PLAN-14.2: a folder for each Xerte page, each lobby's files
 * and each Finisher edition's, and a README at its top saying which folder
 * goes where.
 *
 * @param {string} stamp the build: the commit's date and hash
 * @param {Record<Edition, Buffer>} finishers each Finisher edition's zip
 * @returns {{ name: string, entries: ZipEntry[] }} the zip's file name and its files
 */
export function xertePackage(stamp, finishers) {
  const sites = xerteSites()
  /** @type {{ site: Site, entries: ZipEntry[], build: string }[]} */
  const folders = []
  for (const edition of /** @type {Edition[]} */ (['staff', 'student'])) {
    const site = sites.lobbies[edition]
    folders.push({ site, entries: lobbyPackage(edition, stamp).entries, build: `${site.name} — the lobby, build ${stamp}` })
  }
  for (const edition of /** @type {Edition[]} */ (['staff', 'student'])) {
    const site = sites.finishers[edition]
    folders.push({ site, ...finisherFiles(edition, site, finishers[edition]) })
  }
  const readme = `UoN Video Tools on Xerte — build ${stamp}
A folder for each Xerte page. Upload each folder's files, every one, into
the media folder of its own page's Xerte project, and never two folders into
one: the pages share file names, and one would replace another. Each
folder's README-HOSTING.txt says how to host it.

FOLDERS
${folders.map(({ site, build }) => `  ${site.folder}/\n    for ${site.address}\n    ${build}`).join('\n')}

Route Plotter, at its own Xerte page, is not built here. The UoN Name
Graphics Generator joins when it ships.
`
  return {
    name: `uon-video-tools-xerte-${stamp}.zip`,
    entries: [
      { name: 'README.txt', data: Buffer.from(readme, 'utf8') },
      ...folders.flatMap(({ site, entries }) => entries.map((entry) => ({ name: `${site.folder}/${entry.name}`, data: entry.data }))),
    ],
  }
}

/**
 * The command's arguments: both Finisher zips, each once, or neither; anything else is null.
 *
 * @param {readonly string[]} args the arguments after the script
 * @returns {{ staff: string, student: string } | {} | null} the zips' paths, none, or null
 */
export function parseArgs(args) {
  if (args.length === 0) return {}
  /** @type {Record<string, string>} */
  const flags = {}
  for (let i = 0; i < args.length; i += 2) {
    const [flag, value] = [args[i], args[i + 1]]
    if ((flag !== '--staff-finisher' && flag !== '--student-finisher') || !value || value.startsWith('--')) return null
    if (Object.hasOwn(flags, flag)) return null
    flags[flag] = value
  }
  const staff = flags['--staff-finisher']
  const student = flags['--student-finisher']
  return staff && student ? { staff, student } : null
}

/**
 * The build's stamp and date: the commit's date and its hash's first eight
 * characters, as `20261204.314cba6e`, and the commit's time.
 *
 * @param {string} [cwd] the checkout
 * @returns {{ stamp: string, date: Date }} the stamp and the time
 */
export function commitStamp(cwd = ROOT) {
  const git = (/** @type {string[]} */ args) => execFileSync('git', args, { cwd, encoding: 'utf8' }).trim()
  const [day, hash, iso] = git(['log', '-1', '--format=%cd%n%H%n%cI', '--date=format:%Y%m%d']).split('\n')
  return { stamp: `${day}.${hash.slice(0, 8)}`, date: new Date(iso) }
}

/**
 * What is at a path, a link not followed.
 *
 * @param {string} path the path
 * @returns {'file' | 'none' | 'other'} a file, nothing, or anything else, a link included
 */
function kindAt(path) {
  try {
    return lstatSync(path).isFile() ? 'file' : 'other'
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') return 'none'
    throw error
  }
}

/**
 * Writes the packages into a folder, made if need be: each lobby's zip, and
 * the one zip for Xerte when both Finisher zips are given, each zip's files
 * dated `date`. All or nothing: every zip is made, and every place it goes
 * checked to hold a file or nothing, a link refused, before any is written;
 * each is written first into a folder of this run's own beside them, then put
 * in place, any zip already there kept in that folder until all are in. If
 * one cannot be, each old zip is put back on its own, so one that cannot be
 * leaves the rest restored; it stays in the run's folder, and the error names
 * it. Otherwise a refusal or a failure leaves the folder as it was, the run's
 * folder gone; nothing else there is touched.
 *
 * @param {string} dir the folder
 * @param {{ stamp: string, date: Date }} build the build: the commit's stamp and time
 * @param {Record<Edition, Buffer>} [finishers] each Finisher edition's zip
 * @param {{ writeFileSync: typeof writeFileSync, renameSync: typeof renameSync, rmSync: typeof rmSync }} [io] the file system's writes, for a test to fail
 * @returns {{ path: string, files: number, bytes: number }[]} each zip written
 * @throws {Error} for a refusal, something not a file where a zip goes, or a failed write
 */
export function writePackages(dir, { stamp, date }, finishers, io = { writeFileSync, renameSync, rmSync }) {
  const packages = [lobbyPackage('staff', stamp), lobbyPackage('student', stamp)]
  if (finishers) packages.push(xertePackage(stamp, finishers))
  const zips = packages.map(({ name, entries }) => ({ name, path: join(dir, name), zip: writeZip(entries, date), files: entries.length }))
  mkdirSync(dir, { recursive: true })
  const there = zips.map(({ path }) => kindAt(path))
  for (const [n, { path }] of zips.entries()) {
    if (there[n] === 'other') throw new Error(`${path} is not a file, and a zip goes there: move it, then run this again`)
  }
  const stage = mkdtempSync(join(dir, '.package-lobby-'))
  /** @type {{ path: string, previous: string | null }[]} */
  const placed = []
  /** @type {string[]} */
  const stranded = []
  try {
    for (const { name, zip } of zips) io.writeFileSync(join(stage, name), zip)
    for (const [n, { name, path }] of zips.entries()) {
      const previous = there[n] === 'file' ? join(stage, `${name}.previous`) : null
      if (previous) io.renameSync(path, previous)
      placed.push({ path, previous })
      io.renameSync(join(stage, name), path)
    }
  } catch (error) {
    for (const { path, previous } of placed.reverse()) {
      try {
        if (previous) io.renameSync(previous, path)
        else io.rmSync(path, { force: true })
      } catch {
        stranded.push(previous ? `the old ${path} is ${previous}` : `the new ${path} could not be removed`)
      }
    }
    const why = error instanceof Error ? error.message : String(error)
    if (stranded.length) throw new Error(`${why}; and not all could be put back: ${stranded.join('; ')}; move each back by hand`, { cause: error })
    throw error
  } finally {
    if (stranded.length === 0) io.rmSync(stage, { recursive: true, force: true })
  }
  return zips.map(({ path, zip, files }) => ({ path, files, bytes: zip.length }))
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const asked = parseArgs(process.argv.slice(2))
  if (!asked) {
    console.error('usage: node scripts/package-lobby.mjs [--staff-finisher <zip> --student-finisher <zip>]')
    process.exit(2)
  }
  try {
    const dirty = execFileSync('git', ['status', '--porcelain'], { cwd: ROOT, encoding: 'utf8' }).trim()
    if (dirty) throw new Error(`the tree has uncommitted changes, and a package is named for its commit; commit or stash them first:\n${dirty}`)
    const finishers = 'staff' in asked ? { staff: readFileSync(resolve(asked.staff)), student: readFileSync(resolve(asked.student)) } : undefined
    for (const { path, files, bytes } of writePackages(join(ROOT, 'release'), commitStamp(), finishers)) {
      console.log(`package-lobby: ${path}: ${files} files, ${bytes.toLocaleString('en-GB')} bytes`)
    }
    if (!finishers) console.log('package-lobby: the one zip for Xerte needs both Finisher zips: --staff-finisher <zip> --student-finisher <zip>')
  } catch (/** @type {unknown} */ error) {
    console.error(`package-lobby: ${error instanceof Error ? error.message : String(error)}`)
    process.exit(1)
  }
}
