#!/usr/bin/env node
// The gate's media check (UVT-12): the repository holds no organisation's
// media. The project's illustrations and logo, the partners' logos and the
// licensed music live on disk in the git-ignored `private-media/`; what git
// tracks under `public/` is the card's two open-licensed faces and the
// placeholders `scripts/media-placeholders.mjs` draws, and nothing else.
//
// Four looks, each failing the gate with the file's name:
//   1. `public/`, all of it, as Vite copies it: every file is one
//      `scripts/media-manifest.json` pins, whole, by its SHA-256; no other
//      file, no link.
//   2. The placeholders are still what the script draws, by pixels and by
//      samples, so a pin cannot be moved to another picture or sound.
//   3. The rest of the tool's folder holds only its source's kinds of file
//      (code, styles, markup, settings, prose), and pm-skills' version stamp,
//      `tools/VERSION` (UVT-14): no other file, whatever its format, and no
//      link.
//   4. Git's side: nothing under `private-media/` is tracked or left
//      unignored; and no file staged, and no file in a commit not yet on a
//      remote, is a file of the private set or a package of this tool
//      (a `re-schools-video-tool` zip, UVT-18) anywhere in the repository, or,
//      in this tool's folder, anything but source or a pinned file. The set
//      is known by the fingerprints the manifest keeps, hashes only, so a
//      file moved out of the folder is still known, and by `private-media/`
//      on this disk. So run it with the commit staged, and again before a
//      push. Git must answer: where it does not, the check fails.
//      `--files-only` is for a copy of the source that is no checkout, and
//      says git was not asked.
//
// What a build emits beyond `public/` is `scripts/check-build.mjs`'s to check.
import { Buffer } from 'node:buffer'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, lstatSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { decodePng, decodeWav, PLACEHOLDER_PATHS, placeholderFiles } from './media-placeholders.mjs'
import { gitName, indexEntry, PACKAGE_NAME, PLACING_PREFIX, PRIVATE_MEDIA_DIR, privateFingerprints, privateMediaSet, SOURCE_NAME } from './private-media.mjs'

const tool = fileURLToPath(new URL('..', import.meta.url))
const manifest = JSON.parse(readFileSync(join(tool, 'scripts', 'media-manifest.json'), 'utf8'))

/** Every file `public/` may hold, by its path there, with the SHA-256 of the whole file. */
const PINNED = new Map([...Object.entries(manifest.open), ...Object.entries(manifest.placeholders)])

/** A placeholder sound may differ from the drawn one by this much a sample: one platform's rounding from another's. */
const SAMPLE_TOLERANCE = 1

/** The folders of the tool that are not its source: the install, the two builds, and the private media itself. */
const NOT_SOURCE = new Set(['node_modules', 'dist', 'dist-xerte', 'private-media', 'public'])

/** Git's modes for a link and for another repository. */
const LINK_MODES = new Set(['120000', '160000'])

const problems = []
const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex')

/**
 * Every entry under a folder, as paths from it with forward slashes: files,
 * and links, which are never followed.
 * @returns {{ path: string, kind: 'file' | 'link' | 'other' }[]}
 */
function entriesUnder(folder, prefix = '', skip = new Set()) {
  if (!existsSync(folder)) return []
  return readdirSync(folder)
    .filter((name) => !(prefix === '' && skip.has(name)))
    .flatMap((name) => {
      const stat = lstatSync(join(folder, name))
      if (stat.isSymbolicLink()) return [{ path: `${prefix}${name}`, kind: 'link' }]
      if (stat.isDirectory()) return entriesUnder(join(folder, name), `${prefix}${name}/`)
      return [{ path: `${prefix}${name}`, kind: stat.isFile() ? 'file' : 'other' }]
    })
    .sort((a, b) => (a.path < b.path ? -1 : 1))
}

/** Whether a file is the placeholder drawn for its path: by pixels, by samples or, for text, by bytes. */
function isDrawn(path, onDisk, drawn) {
  try {
    if (path.endsWith('.png')) {
      const a = decodePng(onDisk)
      const b = decodePng(drawn)
      return a.width === b.width && a.height === b.height && Buffer.compare(a.rgba, b.rgba) === 0
    }
    if (path.endsWith('.wav')) {
      const a = decodeWav(onDisk)
      const b = decodeWav(drawn)
      if (a.sampleRate !== b.sampleRate || a.channels !== b.channels || a.samples.length !== b.samples.length) return false
      return a.samples.every((sample, index) => Math.abs(sample - (b.samples[index] ?? 0)) <= SAMPLE_TOLERANCE)
    }
    return Buffer.compare(onDisk, drawn) === 0
  } catch {
    // Not a file the placeholder script could have written.
    return false
  }
}

// 1. public/, all of it.
const inPublic = entriesUnder(join(tool, 'public'))
for (const { path, kind } of inPublic) {
  if (kind !== 'file') {
    problems.push(`public/${path} is a link or not a plain file: public/ holds only the pinned files themselves`)
    continue
  }
  const pin = PINNED.get(path)
  if (pin === undefined) problems.push(`public/${path} is not a file scripts/media-manifest.json pins: an organisation's media belongs in private-media/`)
  else if (sha256(readFileSync(join(tool, 'public', path))) !== pin) {
    problems.push(`public/${path} is not the file scripts/media-manifest.json pins: an organisation's media belongs in private-media/`)
  }
}
for (const path of PINNED.keys()) {
  if (!inPublic.some((entry) => entry.path === path)) problems.push(`public/${path} is missing: run node scripts/media.mjs placeholders`)
}

// 2. The pinned placeholders are the drawn ones.
const drawn = placeholderFiles()
const pinnedPlaceholders = Object.keys(manifest.placeholders).sort()
if (pinnedPlaceholders.join('\n') !== [...PLACEHOLDER_PATHS].map((path) => `media/${path}`).sort().join('\n')) {
  problems.push('scripts/media-manifest.json does not pin exactly the placeholders scripts/media-placeholders.mjs draws: run node scripts/media.mjs placeholders')
}
for (const [path, bytes] of drawn) {
  const file = join(tool, 'public', 'media', path)
  if (existsSync(file) && lstatSync(file).isFile() && !isDrawn(path, readFileSync(file), bytes)) {
    problems.push(`public/media/${path} is not the placeholder scripts/media-placeholders.mjs draws`)
  }
}

// The private set's fingerprints, kept in the manifest so the set is known by them wherever its files are.
const { current: kept, retired } = privateFingerprints()
if (kept.length !== pinnedPlaceholders.length) {
  problems.push(`scripts/media-manifest.json keeps ${kept.length} fingerprints of the private set, not ${pinnedPlaceholders.length}: run node scripts/media.mjs fingerprint where the set is`)
}
const onDisk = privateMediaSet({})
if (onDisk.kind === 'project' && [...onDisk.files.values()].some((file) => !kept.includes(gitName(file)))) {
  problems.push('private-media/ holds a file whose fingerprint scripts/media-manifest.json does not keep: run node scripts/media.mjs fingerprint')
}
/** Every file in `private-media/` on this disk, but a placing's own folder, which holds copies of pinned files too. */
const privateEntries = entriesUnder(PRIVATE_MEDIA_DIR)
if (existsSync(PRIVATE_MEDIA_DIR) && readdirSync(PRIVATE_MEDIA_DIR).some((name) => name.startsWith(PLACING_PREFIX))) {
  problems.push(`private-media/ holds a folder a build left when it was cut short (${PLACING_PREFIX}*): delete it and build again`)
}
const privateFiles = privateEntries.filter((entry) => entry.kind === 'file' && !entry.path.startsWith(PLACING_PREFIX))

// 4's tools, which 3 uses where git is asked.
/** A git command's output from the tool's folder, or null with the failure recorded: an unanswered question fails the check. */
function git(args, options = {}) {
  const ran = spawnSync('git', args, { cwd: tool, maxBuffer: 1024 * 1024 * 1024, ...options })
  if (ran.status !== 0) {
    problems.push(`git ${args.join(' ')} failed, so what git holds was not checked: ${String(ran.stderr ?? ran.error ?? '').trim()}`)
    return null
  }
  return ran.stdout
}
/** A NUL-separated answer as its parts. */
const parts = (output) => (output === null ? [] : output.toString('utf8').split('\0').filter((part) => part !== ''))

/** The one file here with no extension: pm-skills' version stamp, a bare release number and nothing else (UVT-14). */
const isStamp = (path, bytes) => path === 'tools/VERSION' && /^\d+\.\d+\.\d+\n?$/.test(String(bytes()))

const filesOnly = process.argv.includes('--files-only')
const inGit = !filesOnly && git(['rev-parse', '--is-inside-work-tree']) !== null

// 3. Only the source's kinds of file, and no link, in the rest of the tool's folder: every file git tracks or would add
// there, or, with no git, every file on disk outside the install and a build.
const outsidePublic = inGit
  ? parts(git(['ls-files', '-z', '-co', '--exclude-standard']))
      .filter((path) => !path.startsWith('public/') && existsSync(join(tool, path)))
      .map((path) => ({ path, kind: lstatSync(join(tool, path)).isFile() ? 'file' : 'link' }))
  : entriesUnder(tool, '', NOT_SOURCE)
for (const { path, kind } of outsidePublic) {
  if (kind !== 'file') problems.push(`${path} is a link or not a plain file: this folder holds its own files only`)
  else if (!SOURCE_NAME.test(path) && !isStamp(path, () => readFileSync(join(tool, path)))) {
    problems.push(`${path} is not one of the source's kinds of file: a placeholder belongs in public/media/, pinned; an organisation's file in private-media/`)
  }
}

// 4. Git's side.
if (filesOnly) {
  console.log('check-media: --files-only, so what git tracks, stages and would push was not checked')
} else if (inGit) {
  for (const path of parts(git(['ls-files', '-z', '--', 'private-media']))) problems.push(`git tracks ${path}`)
  for (const path of parts(git(['ls-files', '-z', '--others', '--exclude-standard', '--', 'private-media']))) problems.push(`${path} is not git-ignored`)

  /** The tool's folder from the repository's top, `re-schools/`. */
  const prefix = (git(['rev-parse', '--show-prefix']) ?? '').toString('utf8').trim()
  const top = (git(['rev-parse', '--show-toplevel']) ?? '').toString('utf8').trim()

  /**
   * The organisations' files, by their git names: the fingerprints the manifest keeps, which know a file that has been
   * moved out of the folder, was never on this disk or has since been replaced in the set, and every file in `private-media/` here, whatever it is called.
   */
  const privateNames = new Set([...kept, ...retired, ...privateFiles.map((entry) => gitName(join(PRIVATE_MEDIA_DIR, entry.path)))])

  const hashed = new Map()
  /** The SHA-256 of a file git holds, by its git name. */
  const hashOf = (name) => {
    if (!hashed.has(name)) {
      const bytes = git(['cat-file', 'blob', name])
      hashed.set(name, bytes === null ? '' : sha256(bytes))
    }
    return hashed.get(name)
  }
  const reported = new Set()
  /** One file git holds, staged or in a commit: not a private file anywhere, and in this tool's folder only a pinned one. */
  const look = (mode, name, path, where) => {
    const said = (problem) => {
      if (!reported.has(problem)) problems.push(problem)
      reported.add(problem)
    }
    if (privateNames.has(name)) said(`${where}: ${path} is a file of private-media/`)
    // A zip of this tool made with the organisations' media, the Xerte package among them (UVT-18), wherever it is.
    if (PACKAGE_NAME.test(path)) said(`${where}: ${path} is a package of this tool, which carries the organisations' media`)
    if (prefix === '' || !path.startsWith(prefix)) return
    const own = path.slice(prefix.length)
    if (own.startsWith('private-media/')) said(`${where}: ${path} is under private-media/`)
    else if (LINK_MODES.has(mode)) said(`${where}: ${path} is a link`)
    else if (own.startsWith('public/')) {
      if (hashOf(name) !== PINNED.get(own.slice('public/'.length))) said(`${where}: ${path} is not the file scripts/media-manifest.json pins`)
    } else if (!SOURCE_NAME.test(own) && !isStamp(own, () => git(['cat-file', 'blob', name]))) said(`${where}: ${path} is not one of the source's kinds of file, and not in public/`)
  }

  // What is staged, across the repository: `mode name stage<TAB>path`.
  for (const entry of parts(git(['ls-files', '-s', '-z'], { cwd: top === '' ? tool : top }))) {
    const { mode, name, path } = indexEntry(entry)
    look(mode, name, path, 'staged')
  }

  // What a push would send: every file added or changed by a commit that is on no remote yet.
  const unpushed = (git(['rev-list', 'HEAD', '--not', '--remotes']) ?? '').toString('utf8').split('\n').filter((line) => line !== '')
  for (const commit of unpushed) {
    const changes = parts(git(['diff-tree', '-r', '--root', '-m', '--no-commit-id', '--raw', '--no-abbrev', '--no-renames', '-z', commit]))
    // Pairs: `:oldmode newmode oldname newname status`, then the path.
    for (let index = 0; index + 1 < changes.length; index += 2) {
      const [, mode = '', , name = '', status = ''] = (changes[index] ?? '').split(' ')
      if (status !== 'D') look(mode, name, changes[index + 1] ?? '', `commit ${commit.slice(0, 8)}, not yet pushed`)
    }
  }
  if (problems.length === 0) console.log(`check-media: git tracks and stages no private file, and no commit still to be pushed carries one (${unpushed.length} looked at)`)
}

if (problems.length > 0) {
  for (const problem of problems) console.error(`check-media: ${problem}`)
  process.exitCode = 1
} else {
  console.log(`check-media: public/ holds ${pinnedPlaceholders.length} placeholders and ${Object.keys(manifest.open).length} open-licensed files, each as pinned, and nothing else`)
}
