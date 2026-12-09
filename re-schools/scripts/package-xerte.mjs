#!/usr/bin/env node
// The RE in Schools Video Tool's Xerte package (UVT-18), as the Finisher's
// `npm run package:xerte` makes its own: the flat build, `vite build --mode
// xerte`, with the organisations' own media in the place of its placeholders,
// a `README-HOSTING.txt` beside them, zipped into the root's git-ignored
// `release/` and named for the build id the bundle carries.
//
// Xerte is the tool's primary home, and the package carries the project's
// illustrations, logos and music: it is for the owner's upload by hand, never
// for git, GitHub or Pages. So the organisations' files are put in the zip
// alone, never in the build's folder, and only after the safeguards
// `scripts/media.mjs place` keeps for `dist/`, adapted to the flat names: the
// private set whole, each file's fingerprint one the manifest keeps; the whole
// build held to the manifest and to the record of the files Vite wrote
// (`buildProblems`, flat); the page's mark of its media agreeing. A dirty tree
// is refused, since the build id names a commit, and so is any folder in the
// build or the zip, since Xerte takes a flat upload.
//
// usage, from a clean checkout of the commit to ship, `private-media/` whole:
//
//   npm run package:xerte
import { Buffer } from 'node:buffer'
import { execFileSync, spawnSync } from 'node:child_process'
import { createHash, randomUUID } from 'node:crypto'
import { lstatSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { readZip, writeZip } from '../../scripts/zip.mjs'
import {
  buildProblems,
  buildRecordPath,
  flatMediaNames,
  pageMediaKind,
  privateFingerprints,
  privateMediaSet,
  readBuildRecord,
} from './private-media.mjs'

/** @typedef {import('../../scripts/zip.mjs').ZipEntry} ZipEntry */

/** This tool's folder. */
const TOOL = fileURLToPath(new URL('..', import.meta.url))

/** The repository's root, where `release/` is. */
const ROOT = fileURLToPath(new URL('../..', import.meta.url))

/** The Xerte build's folder, as `vite.config.ts` names it for `--mode xerte`. */
export const XERTE_DIST = 'dist-xerte'

/** The README's name in the zip. */
export const README = 'README-HOSTING.txt'

/**
 * A file's name in git, from its bytes, as `gitName` gives it from a file.
 * @param {Buffer} bytes the file's bytes
 */
function gitNameOf(bytes) {
  return createHash('sha1').update(`blob ${bytes.length}\0`).update(bytes).digest('hex')
}

/** The render worker's script in the flat build. */
const WORKER = /^render\.worker-[^/]+\.js$/

/**
 * The zip's file name for a build.
 * @param {string} buildId the build id the bundle carries, `v0.1.0+20261209.abc1234`
 * @returns {string} the name
 */
export function zipName(buildId) {
  return `uon-re-schools-video-tool-${buildId}-xerte.zip`
}

/**
 * The one build id a built bundle carries, read from its scripts, so the zip
 * cannot be named for a build it does not hold.
 * @param {readonly string[]} scripts the text of every script in the build
 * @param {string} version `package.json`'s version
 * @returns {string} the build id
 * @throws {Error} where the build carries none, or more than one
 */
export function readBuildId(scripts, version) {
  const escaped = version.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const pattern = new RegExp(`v${escaped}\\+\\d{8}\\.[0-9a-z]+`, 'g')
  const found = new Set(scripts.flatMap((text) => text.match(pattern) ?? []))
  if (found.size !== 1) {
    throw new Error(found.size === 0 ? `no build id for v${version} in the build` : `more than one build id in the build: ${[...found].join(', ')}`)
  }
  return [...found][0] ?? ''
}

/**
 * The files of the package, but its README: every file of the flat build,
 * the organisations' own in the place of each placeholder. Refused, with
 * nothing read of the private set, unless the build is flat, held whole to
 * the manifest and its record, made for the project's media, with its
 * worker; and unless the set is whole, each file's fingerprint one the
 * manifest keeps.
 * @param {string} dist the flat build's folder
 * @param {ReturnType<typeof privateMediaSet>} set the private set, from `privateMediaSet`
 * @param {readonly string[]} [fingerprints] the set's fingerprints the manifest keeps, its own by default
 * @param {{ readFileSync: typeof readFileSync, readdirSync: typeof readdirSync }} [io] how the folder is listed and a file read, for a test to change either
 * @returns {ZipEntry[]} the files, by name
 * @throws {Error} naming each thing wrong
 */
export function packageEntries(dist, set, fingerprints = privateFingerprints().current, io = { readFileSync, readdirSync }) {
  if (set.kind !== 'project') throw new Error(`the Xerte package carries the organisations' media, and there is none here: ${set.reason}`)
  let names = []
  try {
    const entries = io.readdirSync(dist, { withFileTypes: true })
    const folders = entries.filter((entry) => !entry.isFile()).map((entry) => entry.name)
    if (folders.length > 0) throw new Error(`the build is not flat: ${folders.join(', ')} ${folders.length === 1 ? 'is' : 'are'} not a plain file`)
    names = entries.map((entry) => entry.name).sort()
  } catch (error) {
    if (error instanceof Error && 'code' in error) throw new Error(`${dist} is not a build that can be read`, { cause: error })
    throw error
  }
  const record = readBuildRecord(buildRecordPath(dist))
  const wrong = buildProblems(dist, record, { flat: true })
  if (wrong.length > 0) throw new Error(`the build is not the flat build with its placeholders and nothing else:\n  ${wrong.join('\n  ')}`)
  // Every file of the build read once, and each held again to the record the check just passed: the bytes zipped, and
  // the page whose mark is read, are the bytes checked, even if the folder changes meanwhile.
  const built = new Map(names.map((name) => [name, io.readFileSync(join(dist, name))]))
  for (const [name, data] of built) {
    if (createHash('sha256').update(data).digest('hex') !== record?.get(name)) throw new Error(`${name} changed while it was packaged: build again`)
  }
  const kind = pageMediaKind(built.get('index.html')?.toString('utf8') ?? '')
  if (kind !== 'project') throw new Error(`the page was built for ${kind ?? 'no known'} media, not the organisations': build it again with private-media/ in place`)
  if (!names.some((name) => WORKER.test(name))) throw new Error('the build lacks the render worker')
  // Each private file read once: the bytes held to the fingerprints are the bytes the zip gets.
  const own = new Map()
  for (const [path, name] of flatMediaNames(set.files.keys())) {
    if (!names.includes(name)) throw new Error(`the build has no ${name} to put ${path} in place of`)
    own.set(name, io.readFileSync(set.files.get(path) ?? ''))
  }
  // The set is exactly the files the manifest keeps the fingerprints of, each once: a file replaced by a copy of
  // another of the set would leave every path present and one file missing.
  const held = [...own.values()].map(gitNameOf).sort()
  const kept = [...fingerprints].sort()
  if (held.length !== kept.length || held.some((name, index) => name !== kept[index])) {
    throw new Error("private-media/ is not exactly the set whose fingerprints scripts/media-manifest.json keeps, each file once: put it right, or run node scripts/media.mjs fingerprint where the set is whole")
  }
  // The files kept are exactly the files the record says Vite wrote, and the folder still holds just those: a file that
  // left or arrived after the check is not packaged around.
  // Compared name by name, never joined, as a name may itself hold a line break.
  const sameNames = (/** @type {readonly string[]} */ list) => list.length === names.length && list.every((name, index) => name === names[index])
  const recorded = [...(record?.keys() ?? [])].sort()
  if (!sameNames(recorded) || !sameNames(io.readdirSync(dist).sort())) {
    throw new Error('the build changed while it was packaged: build again')
  }
  return names.map((name) => ({ name, data: own.get(name) ?? built.get(name) ?? Buffer.alloc(0) }))
}

/**
 * The README that travels beside the files.
 * @param {{ appVersion: string, buildId: string, files: readonly { name: string, bytes: number }[] }} build the build and its files, the README's own not among them
 * @returns {string} the README
 */
export function hostingReadme({ appVersion, buildId, files }) {
  const width = Math.max(...files.map((file) => file.name.length))
  const listed = files.map((file) => `  ${file.name.padEnd(width)}  ${file.bytes.toLocaleString('en-GB')} bytes`).join('\n')
  return `RE in Schools Video Tool ${appVersion} — the Xerte package, build ${buildId}
A static web app: ${files.length} files, every one beside index.html, no folders,
no server-side code, nothing to compile.

WHAT IS IN IT
  Media the project uses and the code's repository does not publish. Never
  put it on GitHub, GitHub Pages or any other public host, and never commit
  it. Upload it only to the tool's own Xerte project, and only once the
  owner has settled the hosting questions the project's record keeps open
  (UVT-18): the music's licence for that host, sign-in, accessibility.

HOW TO HOST
  Upload every file into the media folder of the tool's own Xerte project,
  then open index.html. Give it a folder of its own: another tool's files
  would be replaced or would replace these.

  Every path is relative, so it works from any folder.

REQUIREMENTS
  - HTTPS. The app keeps the video it makes in the browser's private
    storage, which needs a secure page. Opening index.html from disk
    (file://) will not work.
  - No special headers: no COOP/COEP. It asks the server for nothing but
    its own files and sends nothing anywhere.
  - Chrome or Edge, current versions, on a computer: the browsers it is
    made for. Where a browser lacks what making a video needs, the page
    says so.

UPDATING
  Upload the new files over the old ones and leave the previous app-*.js and
  render.worker-*.js in place for a while: a browser still holding the old
  index.html needs the scripts it names.

MIME TYPES
  .js as text/javascript, .css as text/css, .png as image/png, .svg as
  image/svg+xml, .wav as audio/wav, .woff2 as font/woff2. Default on
  virtually all servers.

FILES
${listed}
`
}

/**
 * Writes the zip into a folder, made if need be: first beside its place under
 * a name of its own, then put in place, so a failed write leaves any zip
 * already there as it was. Something there that is not a file is refused.
 * @param {string} dir the folder
 * @param {string} name the zip's name
 * @param {Buffer} zip the archive
 * @returns {string} the zip's path
 */
export function writePackage(dir, name, zip) {
  const path = join(dir, name)
  mkdirSync(dir, { recursive: true })
  // A real folder, not a link to one elsewhere.
  if (!lstatSync(dir).isDirectory()) throw new Error(`${dir} is not a folder of its own, and the zip goes there: move it, then run this again`)
  try {
    if (!lstatSync(path).isFile()) throw new Error(`${path} is not a file, and the zip goes there: move it, then run this again`)
  } catch (error) {
    if (!(error instanceof Error && 'code' in error && error.code === 'ENOENT')) throw error
  }
  // A name of this run's own, made new or not at all, so two runs never share it and nothing put there first is followed.
  const writing = join(dir, `.${name}.${randomUUID()}.writing`)
  try {
    writeFileSync(writing, zip, { flag: 'wx' })
    renameSync(writing, path)
  } finally {
    rmSync(writing, { force: true })
  }
  return path
}

/**
 * What git says is uncommitted in a checkout, untracked files always among
 * it, whatever the checkout's own settings: empty for a clean tree.
 * @param {string} cwd a folder of the checkout
 * @returns {string} git's short status
 */
export function uncommitted(cwd) {
  return execFileSync('git', ['status', '--porcelain', '--untracked-files=all'], { cwd, encoding: 'utf8' }).trim()
}

/**
 * Whether a build id names a commit: its hash part is the commit's short hash.
 * @param {string} buildId the build id, `v0.1.0+20261209.abc1234`
 * @param {string} head the commit's short hash
 */
export function namesCommit(buildId, head) {
  return head !== '' && buildId.endsWith(`.${head}`)
}

/**
 * A command's output, or an error that names it.
 * @param {string} command the command
 * @param {string[]} args its arguments
 */
function output(command, args) {
  return execFileSync(command, args, { cwd: TOOL, encoding: 'utf8' }).trim()
}

function main() {
  const dirty = uncommitted(TOOL)
  if (dirty) throw new Error(`the tree has uncommitted changes, and the build id names a commit, so a package of them would claim to be code it is not; commit them first:\n${dirty}`)
  // Asked before the build, and again of the build's own mark: a package with placeholders is no use on Xerte.
  const set = privateMediaSet()
  if (set.kind !== 'project') throw new Error(`the Xerte package carries the organisations' media, and there is none here: ${set.reason}`)

  const built = spawnSync('npm', ['run', 'build:xerte'], { cwd: TOOL, stdio: 'inherit' })
  if (built.error) throw new Error(`npm run build:xerte: ${built.error.message}`)
  if (built.status !== 0) throw new Error(`npm run build:xerte exited ${built.status}`)

  const dist = join(TOOL, XERTE_DIST)
  const entries = packageEntries(dist, set)
  const { version } = JSON.parse(readFileSync(join(TOOL, 'package.json'), 'utf8'))
  const buildId = readBuildId(
    entries.filter(({ name }) => name.endsWith('.js')).map(({ data }) => data.toString('utf8')),
    version,
  )
  const head = output('git', ['rev-parse', '--short', 'HEAD'])
  if (!namesCommit(buildId, head)) throw new Error(`the build names ${buildId}, not this commit, ${head}`)
  const readme = hostingReadme({ appVersion: `v${version}`, buildId, files: entries.map(({ name, data }) => ({ name, bytes: data.length })) })
  // Dated at the commit, so one commit and one set pack to the same bytes.
  const zip = writeZip([...entries, { name: README, data: Buffer.from(readme, 'utf8') }], new Date(output('git', ['log', '-1', '--format=%cI'])))

  const listing = readZip(zip).map((entry) => entry.name)
  if (listing.some((name) => name.includes('/'))) throw new Error('the zip holds a folder')
  for (const wanted of ['index.html', README]) {
    if (!listing.includes(wanted)) throw new Error(`the zip has no ${wanted}`)
  }
  const path = writePackage(join(ROOT, 'release'), zipName(buildId), zip)
  console.log(`\npackage-xerte: ${path}\n  ${listing.length} files, ${zip.length.toLocaleString('en-GB')} bytes, build ${buildId}`)
  console.log("package-xerte: it carries the organisations' media: for the owner's upload to Xerte by hand, never for git, GitHub or Pages")
}

// Importable for its tests without packaging anything.
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    main()
  } catch (error) {
    console.error(`package-xerte: ${error instanceof Error ? error.message : String(error)}`)
    process.exitCode = 1
  }
}
