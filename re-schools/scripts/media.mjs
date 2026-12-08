#!/usr/bin/env node
// The media commands of the RE in Schools Video Tool (UVT-12), each run as
// `node scripts/media.mjs <command>` from the tool's folder or any other:
//
//   placeholders [outDir]  draw the placeholders, into `public/media/` by
//                          default, and there pin each by its SHA-256 in
//                          `scripts/media-manifest.json`
//   fingerprint            keep the private set's git names, hashes only, in
//                          the manifest for the gate
//   place <outDir>         after a build that succeeded, hold the whole build
//                          to the manifest and its record, then put the
//                          private set over the built placeholders
//   check <dir> <buildDir> say whether <dir>, gathered from the build in
//                          <buildDir>, is one a public host may carry: the
//                          files Vite wrote, the placeholders, nothing else
//
// This file is only ever run: the two it imports, `private-media.mjs` and
// `media-placeholders.mjs`, do nothing on an import, so a command never
// depends on how Node was told which file is its entry. Exit 1 says what is
// wrong; exit 2, that the command was not one of these.
import { createHash } from 'node:crypto'
import { copyFileSync, cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { placeholderFiles } from './media-placeholders.mjs'
import {
  buildProblems,
  buildRecordPath,
  builtMediaKind,
  fileHash,
  gitName,
  MANIFEST,
  mediaPins,
  PLACING_PREFIX,
  PRIVATE_MEDIA_DIR,
  privateMediaSet,
  readBuildRecord,
} from './private-media.mjs'

/** The tool's own placeholder folder, the one whose files the manifest pins. */
const OWN_MEDIA = fileURLToPath(new URL('../public/media', import.meta.url))

/** What is said where the command is not one of these. */
const USAGE =
  'media: run as `node scripts/media.mjs placeholders [outDir]`, `fingerprint`, `place <outDir>` after a build, or `check <dir> <buildDir>` before a public upload'

const [command, first, second] = process.argv.slice(2)
if (command === 'placeholders') placeholders(resolve(first ?? OWN_MEDIA))
else if (command === 'fingerprint') fingerprint()
else if (command === 'place' && first !== undefined) place(resolve(first))
else if (command === 'check' && first !== undefined && second !== undefined) check(resolve(first), resolve(second))
else {
  console.error(USAGE)
  process.exitCode = 2
}

/**
 * Writes the placeholders, and pins them where they are the tool's own.
 * @param {string} outDir the folder to write them into
 */
function placeholders(outDir) {
  const files = placeholderFiles()
  for (const [path, bytes] of files) {
    const target = join(outDir, ...path.split('/'))
    mkdirSync(dirname(target), { recursive: true })
    writeFileSync(target, bytes)
  }
  console.log(`media: wrote ${files.size} placeholders to ${outDir}`)
  if (outDir === OWN_MEDIA) {
    // The pins are of the bytes drawn here, never of what was on disk: a file put there by hand cannot pin itself.
    const manifest = JSON.parse(readFileSync(MANIFEST, 'utf8'))
    manifest.placeholders = Object.fromEntries([...files].map(([path, bytes]) => [`media/${path}`, createHash('sha256').update(bytes).digest('hex')]))
    writeFileSync(MANIFEST, `${JSON.stringify(manifest, null, 2)}\n`)
    console.log(`media: pinned ${files.size} placeholders in ${MANIFEST}`)
  }
}

/** Keeps the private set's git names in the manifest, the old ones as retired. */
function fingerprint() {
  // Asked of the disk alone, whatever the environment says of this run.
  const set = privateMediaSet({})
  // Every file the manifest pins as the repository's own to hold: what public/ carries and what the source imports.
  const published = new Set([...mediaPins().published.values(), ...mediaPins().imports.values()])
  if (set.kind === 'placeholder') {
    console.error(`media: the fingerprints are taken from the whole set only: ${set.reason}`)
    process.exitCode = 1
    return
  }
  const strays = [...set.files].filter(([, file]) => published.has(fileHash(file))).map(([path]) => path)
  if (strays.length > 0) {
    // A published file's fingerprint, once kept, would have the gate refuse the placeholder itself.
    console.error(`media: nothing was written: private-media/ holds a copy of a file the repository publishes where the organisation's own belongs (${strays.join(', ')})`)
    process.exitCode = 1
    return
  }
  const manifest = JSON.parse(readFileSync(MANIFEST, 'utf8'))
  const current = [...set.files.values()].map(gitName).sort()
  // A file the set held before is still an organisation's: its fingerprint is retired, never forgotten.
  const before = [...(manifest.privateFingerprints ?? []), ...(manifest.retiredFingerprints ?? [])]
  manifest.privateFingerprints = current
  manifest.retiredFingerprints = [...new Set(before)].filter((name) => !current.includes(name)).sort()
  writeFileSync(MANIFEST, `${JSON.stringify(manifest, null, 2)}\n`)
  console.log(`media: ${current.length} fingerprints written to scripts/media-manifest.json, ${manifest.retiredFingerprints.length} kept as retired: hashes only`)
}

/**
 * Says whether a folder gathered from a build may go to a public host: the
 * files the build's record says Vite wrote, the placeholders and nothing else,
 * and a page that says it holds placeholders. The page's mark is read only of
 * a folder that has passed every other look.
 * @param {string} dir the gathered folder
 * @param {string} buildDir the build it was gathered from, whose record is beside it
 */
function check(dir, buildDir) {
  const wrong = buildProblems(dir, readBuildRecord(buildRecordPath(buildDir)))
  if (wrong.length === 0) {
    const kind = builtMediaKind(dir)
    if (kind !== 'placeholder') wrong.push(`the page in ${dir} was built for ${kind ?? 'no known'} media, not the placeholders`)
  }
  if (wrong.length > 0) {
    for (const problem of wrong) console.error(`media: ${problem}`)
    console.error(`media: ${dir} is not for a public host`)
    process.exitCode = 1
  } else {
    console.log(`media: ${dir} holds the files Vite wrote and the placeholders, nothing of the organisations': fit for a public host`)
  }
}

/**
 * Puts the private set over a build's placeholders, whole or not at all, once
 * the build is held to the manifest and its record; with no set, says the
 * build keeps its placeholders.
 * @param {string} out the build's folder
 */
function place(out) {
  const set = privateMediaSet()
  // Said in either mode, of the whole build: a folder that is no build, or holds any file the manifest and the record do
  // not account for, is never reported as one with placeholders, and never given the set.
  const wrong = buildProblems(out, readBuildRecord(buildRecordPath(out)))
  if (set.kind === 'placeholder' && set.incomplete) {
    console.error(`media: ${set.reason}: put them right, or build with RE_SCHOOLS_MEDIA=placeholder`)
    process.exitCode = 1
    return
  }
  if (wrong.length > 0) {
    for (const problem of wrong) console.error(`media: ${problem}`)
    console.error(`media: ${out} is not a finished build of this tool with its placeholders and nothing else, so nothing was copied into it`)
    process.exitCode = 1
    return
  }
  const kind = builtMediaKind(out)
  if (kind !== set.kind) {
    // The page says which media it holds: a set chosen one way for the build and another way here would make it say wrong.
    console.error(`media: the page in ${out} was built for ${kind ?? 'no known'} media and this run chooses ${set.kind}: build again, with one setting for the whole command`)
    process.exitCode = 1
    return
  }
  if (set.kind === 'placeholder') {
    console.log(`media: the build keeps its placeholders, and every file in it is accounted for: ${set.reason}`)
    return
  }
  // The new media/ is made whole inside the private folder, which git ignores and no server here gives out, then takes
  // the old one's place: a copy that fails leaves the build as it was. A placing cut short earlier is cleared first.
  const home = realpathSync(PRIVATE_MEDIA_DIR)
  for (const name of readdirSync(home)) {
    if (name.startsWith(PLACING_PREFIX)) rmSync(join(home, name), { recursive: true, force: true })
  }
  const staging = mkdtempSync(join(home, PLACING_PREFIX))
  try {
    cpSync(join(out, 'media'), join(staging, 'media'), { recursive: true })
    for (const [path, file] of set.files) copyFileSync(file, join(staging, ...path.split('/')))
    renameSync(join(out, 'media'), join(staging, 'placeholders'))
    try {
      renameSync(join(staging, 'media'), join(out, 'media'))
    } catch (error) {
      renameSync(join(staging, 'placeholders'), join(out, 'media'))
      throw error
    }
    console.log(`media: ${set.files.size} of the organisations' files put in place of the placeholders in ${out}; this build is not for a public host`)
  } catch (error) {
    console.error(`media: nothing was changed in ${out}: ${error instanceof Error ? error.message : String(error)}`)
    process.exitCode = 1
  } finally {
    rmSync(staging, { recursive: true, force: true })
  }
}
