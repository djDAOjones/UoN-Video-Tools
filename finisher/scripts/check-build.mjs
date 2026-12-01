#!/usr/bin/env node
/**
 * Verifies the production bundle without writing the repository's `dist/`.
 *
 * `npm run build` deliberately produces the deployable artifact in `dist/`.
 * The quality gate has a different contract — `AGENTS.md` → "One-command
 * quality gate": it reports, it never writes. Running `build` inside `check`
 * broke that on every run, and it is not a theoretical breach: a gate that
 * rewrites `dist/` cannot honestly certify a change to what `dist/` contains,
 * because it has already replaced the evidence (VH-76).
 *
 * So the gate's bundle check goes to an isolated temporary directory, which is
 * removed on every exit path INCLUDING a signal — `finally` alone does not run
 * on SIGINT, and a gate interrupted with Ctrl-C is an ordinary event rather
 * than an exceptional one.
 *
 * Four bundles ship, so all are built: each edition's site (`npm run build`,
 * `npm run build:student`) and Xerte package (`npm run build:xerte`,
 * `npm run build:xerte-student`), VH-129. Each package's one structural
 * promise is checked too — no folders — because the maintainer uploads it to
 * Xerte as a single flat folder, where a subdirectory is a broken upload
 * (2026-09-21). Each bundle is held to its edition's closing masters, and a
 * mode the build does not know is refused.
 *
 * Both bundles must also carry the offline pair beside `index.html` (VH-161):
 * the service worker, and a list of files to keep in which every name is a
 * file the bundle holds and none is a source map. A list naming a file that
 * is not there would fail every visitor's install, silently.
 */

import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'

const outputDirectory = mkdtempSync(join(tmpdir(), 'uon-video-helper-check-build-'))

const clean = () => {
  rmSync(outputDirectory, { recursive: true, force: true })
}

// Signals first, so an interrupt during the build cannot leave the directory
// behind. `process.exit` in the handler is deliberate: without it Node would
// carry on and the default handler would never run.
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) {
  process.once(signal, () => {
    clean()
    process.exit(1)
  })
}

// Found as Node finds it, walking up: the install is at the repository's root (VH-226).
const viteBin = join(
  dirname(createRequire(import.meta.url).resolve('vite/package.json')),
  'bin',
  'vite.js',
)

/** Builds one bundle into its own subdirectory of the temporary directory. */
function build(name, modeArguments) {
  const directory = join(outputDirectory, name)
  execFileSync(
    process.execPath,
    [
      viteBin,
      'build',
      ...modeArguments,
      '--outDir',
      directory,
      // The directory is outside the project root, so Vite asks before
      // emptying it. It is ours and was made empty a moment ago.
      '--emptyOutDir',
    ],
    { stdio: 'inherit' },
  )
  return directory
}

/** The offline pair's promise, for one bundle: `sw.js`, and a list that is true. */
function checkOfflineFiles(name, directory) {
  const problems = []
  if (!existsSync(join(directory, 'sw.js'))) problems.push('no sw.js beside index.html')
  const listPath = join(directory, 'offline-files.json')
  if (!existsSync(listPath)) {
    problems.push('no offline-files.json beside index.html')
  } else {
    const { files } = JSON.parse(readFileSync(listPath, 'utf8'))
    if (!files.includes('index.html')) problems.push('offline-files.json does not list index.html')
    for (const file of files) {
      if (file.endsWith('.map')) problems.push(`offline-files.json lists a source map, ${file}`)
      if (!existsSync(join(directory, file)))
        problems.push(`offline-files.json lists ${file}, not in the build`)
    }
  }
  for (const problem of problems) console.error(`check:build: ${name}: ${problem}`)
  if (problems.length > 0) process.exitCode = 1
}

/**
 * The closing masters a bundle must hold, by exact path, on disk and in its
 * offline list (VH-129): the eight onsets and the twelve Internal use only
 * tails in both editions, and the four official tails in the staff edition's
 * only. Spelled out here, apart from the build's own filter and from
 * `public/branding/`, so a filter that dropped a master, let an official tail
 * through, or put one in the wrong folder could not pass.
 */
function expectedMasters(edition) {
  const colours = ['blue', 'white']
  const heights = ['1080p', '2160p']
  const names = []
  for (const colour of colours) {
    for (const height of heights) {
      for (const style of ['fade', 'slide'])
        names.push(`closing-onset-${style}-${colour}-${height}.webm`)
      for (const language of ['en-gb', 'ms-my', 'zh-hans']) {
        names.push(`closing-tail-internal-${language}-${colour}-${height}.mp4`)
      }
      if (edition === 'staff') names.push(`closing-tail-${colour}-${height}.mp4`)
    }
  }
  return names
}

/** Whether a path is a video file: every master is one, and nothing else a bundle ships is. */
const isMedia = (path) => path.endsWith('.mp4') || path.endsWith('.webm')

/** Every file under a directory, by its path relative to it. */
function filesUnder(directory, prefix = '') {
  return readdirSync(join(directory, prefix), { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory()
      ? filesUnder(directory, `${prefix}${entry.name}/`)
      : [`${prefix}${entry.name}`],
  )
}

/**
 * Holds one bundle's video files, on disk across its whole tree and in its
 * list, duplicates and all, to exactly its edition's masters in its layout.
 */
function checkMasters(name, directory, { edition, xerte }) {
  const prefix = xerte ? '' : 'branding/'
  const expected = expectedMasters(edition)
    .map((master) => `${prefix}${master}`)
    .sort()
  const { files } = JSON.parse(readFileSync(join(directory, 'offline-files.json'), 'utf8'))
  let failed = false
  for (const [where, paths] of [
    ['on disk', filesUnder(directory).filter(isMedia)],
    ['in offline-files.json', files.filter(isMedia)],
  ]) {
    const found = [...paths].sort()
    if (JSON.stringify(found) === JSON.stringify(expected)) continue
    failed = true
    const missing = expected.filter((path) => !found.includes(path))
    const extra = found.filter((path, i) => !expected.includes(path) || found.indexOf(path) !== i)
    console.error(
      `check:build: ${name}: the closing masters ${where} are not the ${edition} edition's ` +
        `${expected.length}: missing ${missing.join(', ') || 'none'}; ` +
        `extra or repeated ${extra.join(', ') || 'none'}`,
    )
  }
  if (failed) process.exitCode = 1
}

/**
 * The official tail's name, or the template that builds it, in a script: the
 * Internal use only tails' share the prefix and are told apart by theirs.
 */
const OFFICIAL_TAIL_IN_SCRIPT = /closing-tail-(?!internal-)/

/**
 * Holds one bundle's executable scripts, the job worker's among them, to its
 * edition (VH-129): the student's name no official tail, since the code that
 * would is folded out of them; the staff's do, so the check cannot pass on a
 * bundle that names it nowhere. Source maps are not scripts, and keep their
 * sources as the diagnostics policy has it (VH-40).
 */
function checkScripts(name, directory, { edition }) {
  const scripts = filesUnder(directory).filter((path) => path.endsWith('.js'))
  const naming = scripts.filter((path) =>
    OFFICIAL_TAIL_IN_SCRIPT.test(readFileSync(join(directory, path), 'utf8')),
  )
  const worker = scripts.filter((path) => /(^|\/)job\.worker-[^/]*\.js$/.test(path))
  const problems = []
  if (worker.length !== 1) problems.push(`${worker.length} job worker scripts, not 1`)
  if (edition === 'student' && naming.length > 0) {
    problems.push(`an official tail is named in ${naming.join(', ')}`)
  }
  if (edition === 'staff' && !worker.every((path) => naming.includes(path))) {
    problems.push('the job worker names no official tail, so the student check proves nothing')
  }
  for (const problem of problems) console.error(`check:build: ${name}: ${problem}`)
  if (problems.length > 0) process.exitCode = 1
}

/** The opening tag of the one element with `id`, or `''`. */
function tagWithId(html, id) {
  return new RegExp(`<[a-z]+\\b[^>]*\\bid="${id}"[^>]*>`).exec(html)?.[0] ?? ''
}

/** Each radio of `name` as `value` and whether it opens checked. */
function radios(html, name) {
  return [...html.matchAll(new RegExp(`<input\\b[^>]*name="${name}"[^>]*>`, 'g'))].map(
    ([tag]) => `${/value="([^"]*)"/.exec(tag)?.[1]}${/\schecked\b/.test(tag) ? ' checked' : ''}`,
  )
}

/**
 * The built page's controls as it opens, before any script (VH-129): the
 * staff edition's switch hidden with only its staff side; the student
 * edition's Coursework submission (checked) or Other video, Cut, "Internal
 * use only" ticked and locked, and Smaller file.
 */
function checkPage(name, directory, { edition }) {
  const html = readFileSync(join(directory, 'index.html'), 'utf8').replace(/<!--[\s\S]*?-->/g, '')
  const student = edition === 'student'
  const internal = tagWithId(html, 'closing-internal')
  // Each attribute apart, so a staff box that opens ticked, or locked, fails (codex-8).
  const found = {
    'the switch hidden': /\shidden\b/.test(tagWithId(html, 'video-kind')),
    'the sides': radios(html, 'video-kind').join(', '),
    'Internal use only there': internal !== '',
    'Internal use only ticked': /\schecked\b/.test(internal),
    'Internal use only locked': /\sdisabled\b/.test(internal),
    'the outputs': radios(html, 'preset').join(', '),
    'Cut chosen': /<option value="cut"[^>]*\sselected\b/.test(html),
    // Step 5 (answers 6 and 8, criterion 11): the name, the help, the link to the student edition.
    'the title': /<title>([^<]*)<\/title>/.exec(html)?.[1],
    'the heading': /<h1\b[^>]*>([^<]*)<\/h1>/.exec(html)?.[1],
    'the heading bound to': /<h1\b[^>]*data-i18n="([^"]*)"/.exec(html)?.[1],
    'the Creators team': tagWithId(html, 'contact-creators') !== '',
    'Self Service': tagWithId(html, 'contact-self-service') !== '',
    'the link to the student edition': tagWithId(html, 'student-edition-link') !== '',
    // Step 6 (criterion 9): each statement names its edition, and claims only its page's checks.
    'the statement covers': /<p id="statement-covers">([^<]*)<\/p>/.exec(html)?.[1],
    'the statement compliance': [...html.matchAll(/<p data-i18n="statement\.compliance\.([a-z]+)"/g)]
      .map((match) => match[1])
      .join(', '),
    'the statement testing': [
      ...html.matchAll(/<p (?:data-i18n="statement\.testing\.([a-z]+)"|id="statement-(wave)")/g),
    ]
      .map((match) => match[1] ?? `#${match[2]}`)
      .join(', '),
  }
  const expected = {
    'the switch hidden': !student,
    'the sides': student ? 'submission checked, other' : 'staff checked',
    'Internal use only there': true,
    'Internal use only ticked': student,
    'Internal use only locked': student,
    'the outputs': student ? 'best, smaller checked' : 'best checked, smaller',
    'Cut chosen': true,
    'the title': student ? 'UoN Student Video Finisher' : 'UoN Staff Video Finisher',
    'the heading': student ? 'UoN Student Video Finisher' : 'UoN Staff Video Finisher',
    'the heading bound to': student ? 'app.title.student' : 'app.title.staff',
    'the Creators team': !student,
    'Self Service': student,
    'the link to the student edition': !student,
    'the statement covers': `This statement covers ${student ? 'UoN Student Video Finisher' : 'UoN Staff Video Finisher'}, the page you are on. The University publishes it at https://xerte.nottingham.ac.uk/${student ? 'play_57263' : 'play_56624'}.`,
    'the statement compliance': student ? 'pending' : 'text',
    'the statement testing': student ? 'automated, pending' : '#wave, automated, manual, walk',
  }
  const problems = Object.keys(expected)
    .filter((key) => found[key] !== expected[key])
    .map((key) => `${key}: ${String(found[key])}, not ${String(expected[key])}`)
  for (const problem of problems) console.error(`check:build: ${name}: the page opens wrong: ${problem}`)
  if (problems.length > 0) process.exitCode = 1
}

/** The Xerte package's promise: no folders, since the maintainer uploads it flat (2026-09-21). */
function checkFlat(name, directory) {
  const folders = readdirSync(directory, { withFileTypes: true }).filter((entry) =>
    entry.isDirectory(),
  )
  if (folders.length > 0) {
    console.error(
      `check:build: ${name}: the Xerte package must be flat, but contains ${folders.map((entry) => `${entry.name}/`).join(', ')}`,
    )
    process.exitCode = 1
  }
}

/**
 * The four bundles (VH-129): each edition's site and Xerte package, by the
 * same modes the npm scripts use.
 */
const BUNDLES = [
  { name: 'site', mode: [], edition: 'staff', xerte: false },
  { name: 'xerte', mode: ['--mode', 'xerte'], edition: 'staff', xerte: true },
  { name: 'student site', mode: ['--mode', 'student'], edition: 'student', xerte: false },
  { name: 'student xerte', mode: ['--mode', 'xerte-student'], edition: 'student', xerte: true },
]

try {
  for (const bundle of BUNDLES) {
    const directory = build(bundle.name.replace(' ', '-'), bundle.mode)
    checkOfflineFiles(bundle.name, directory)
    checkMasters(bundle.name, directory, bundle)
    checkScripts(bundle.name, directory, bundle)
    checkPage(bundle.name, directory, bundle)
    if (bundle.xerte) checkFlat(bundle.name, directory)
  }
  // A mode the table does not know stops the build, through Vite itself, so
  // a mistyped mode can never ship the staff edition as the student's.
  let refused = false
  try {
    execFileSync(
      process.execPath,
      [
        viteBin,
        'build',
        '--mode',
        'students',
        '--outDir',
        join(outputDirectory, 'refused'),
        '--emptyOutDir',
      ],
      {
        stdio: 'pipe',
      },
    )
  } catch (error) {
    refused = String(error.stderr).includes('unknown build mode')
  }
  if (!refused) {
    console.error('check:build: a build in an unknown mode, "students", was not refused')
    process.exitCode = 1
  }
} finally {
  clean()
}
