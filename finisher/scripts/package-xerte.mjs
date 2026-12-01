#!/usr/bin/env node
/**
 * Makes the Xerte upload in one command (VH-103): the flat build, a
 * `README-HOSTING.txt` beside it, zipped and named for the build identity the
 * build carries — `release/uon-<edition>-video-finisher-<build id>-site.zip`.
 *
 * `npm run build:xerte` made the build, and the README and the zip were made
 * by hand from the recipe in DEV-INFRASTRUCTURE.md -> "Xerte package". By hand
 * is how a zip gets named for one build and holds another.
 *
 * So the name is READ from the build, not worked out beside it: the build id
 * is baked into the bundle, and a build that straddles midnight would
 * otherwise be named for a day it does not carry. And a dirty tree is refused,
 * because the build id names a commit, and a build of uncommitted code would
 * claim to be code it is not.
 *
 * The zip itself is the system `zip`, as `build-branding.mjs` uses `ffmpeg`:
 * a maintainer tool, not a dependency. It writes the edition's build folder,
 * `dist/` or `dist-student/`, as its build script always has — the deployable
 * artifact — and `release/`, all gitignored. `check:build` is untouched, and
 * still never writes either.
 *
 * Each edition is its own package (VH-129): the staff edition by default, the
 * student edition with `--edition student`. The edition picks the build
 * command and the folder it writes together, so a package can never zip one
 * edition's build under the other's name, and each has its own zip name and
 * README, which says it goes in its own upload folder.
 *
 * Usage, from a clean checkout of the commit to ship:
 *
 *   npm run package:xerte
 *   npm run package:xerte -- --edition student
 */

import { execFileSync, spawnSync } from 'node:child_process'
import {
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

/**
 * Each edition's package: its name (as `src/config/edition-build.ts` has it,
 * which a test holds this to), its Xerte page, the npm script that builds it,
 * the folder that script writes, and the zip's name before the build id.
 */
export const PACKAGES = {
  staff: {
    name: 'UoN Staff Video Finisher',
    address: 'https://xerte.nottingham.ac.uk/play_56624',
    script: 'build:xerte',
    dist: 'dist',
    zip: 'uon-staff-video-finisher',
  },
  student: {
    name: 'UoN Student Video Finisher',
    address: 'https://xerte.nottingham.ac.uk/play_57263',
    script: 'build:xerte-student',
    dist: 'dist-student',
    zip: 'uon-student-video-finisher',
  },
}

/**
 * The edition a command line asks for: `--edition staff|student`, or
 * `--edition=…`, staff when none is given.
 *
 * @param {readonly string[]} args - The arguments after the script's path.
 * @returns {'staff' | 'student'}
 * @throws For an unknown edition or argument, so a typo never packages the
 *   staff edition under a name the maintainer did not mean.
 */
export function editionFromArgs(args) {
  /** @type {'staff' | 'student'} */
  let edition = 'staff'
  for (let i = 0; i < args.length; i++) {
    const arg = args[i]
    let value
    if (arg === '--edition') value = args[++i]
    else if (arg.startsWith('--edition=')) value = arg.slice('--edition='.length)
    else throw new Error(`unknown argument "${arg}": use --edition staff or --edition student`)
    if (!Object.hasOwn(PACKAGES, value ?? '')) {
      throw new Error(`unknown edition "${value ?? ''}": use --edition staff or --edition student`)
    }
    edition = /** @type {'staff' | 'student'} */ (value)
  }
  return edition
}

/**
 * The zip's file name for an edition and a build.
 *
 * @param {'staff' | 'student'} edition
 * @param {string} buildId
 * @returns {string}
 */
export function zipName(edition, buildId) {
  return `${PACKAGES[edition].zip}-${buildId}-site.zip`
}

/**
 * The build identity a built bundle carries, read from its scripts.
 *
 * @param {readonly string[]} scripts - The text of every `.js` file in the build.
 * @param {string} version - `package.json`'s version, e.g. `0.1.0`.
 * @returns {string} The one build id, e.g. `v0.1.0+20261001.231c621`.
 * @throws When the build carries none, or more than one — a zip named for
 *   either would be named for something it might not hold.
 */
export function readBuildId(scripts, version) {
  const escaped = version.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const pattern = new RegExp(`v${escaped}\\+\\d{8}\\.[0-9a-z]+`, 'g')
  const found = new Set(scripts.flatMap((text) => text.match(pattern) ?? []))
  if (found.size !== 1) {
    throw new Error(
      found.size === 0
        ? `no build id for v${version} in the build`
        : `more than one build id in the build: ${[...found].join(', ')}`,
    )
  }
  return [...found][0]
}

/**
 * The README that travels beside the build.
 *
 * In the shape of Route Plotter's, the package the University already hosts
 * this way, with what this app adds: it needs HTTPS, it needs nothing else
 * from the server, and an update must leave the previous scripts in place.
 *
 * Each edition says which it is, where it is hosted, and that it needs a
 * folder of its own (VH-129): the two editions share file names, so one
 * uploaded over the other would replace it. Neither names the other: the
 * student side never names the staff side (the root's rules).
 *
 * @param {{ edition?: 'staff' | 'student', appVersion: string, buildId: string, files: readonly { name: string, bytes: number }[] }} build
 * @returns {string}
 */
export function hostingReadme({ edition = 'staff', appVersion, buildId, files }) {
  const { name, address } = PACKAGES[edition]
  const sizes = files.map((file) => file.bytes.toLocaleString('en-GB'))
  const nameWidth = Math.max(...files.map((file) => file.name.length))
  const sizeWidth = Math.max(...sizes.map((size) => size.length))
  const listed = files
    .map((file, i) => `  ${file.name.padEnd(nameWidth)}  ${sizes[i].padStart(sizeWidth)} bytes`)
    .join('\n')
  return `${name} ${appVersion} — build ${buildId}
Static site bundle. No server-side code, no database, nothing to compile.
Video is processed in the visitor's browser and never uploaded anywhere.
Hosted at ${address}

HOW TO HOST
  Upload the contents of this zip — every file, index.html among them — into
  one folder on the web server, then open that folder's index.html in a
  browser. There are no subfolders: every file sits beside index.html.

  This edition needs a folder of its own. The Finisher's editions share
  file names, so two uploaded into one folder would replace each other.

  Every path is relative, so it works from any folder, e.g. a Xerte upload.

REQUIREMENTS
  - HTTPS. The app keeps its working files in the browser's private storage
    and saves through the browser's file picker, and both need a secure
    page. Opening index.html from disk (file://) will not work.
  - No special headers. It does not need COOP/COEP, and asks the server for
    nothing but its own files.
  - Chrome or Edge, current versions. Firefox opens the page but cannot make
    a video with sound, and says so.

UPDATING
  Upload the new files over the old ones and leave the previous app-*.js and
  job.worker-*.js in place for a while: a browser still holding the old
  index.html needs the scripts it names.

  sw.js and offline-files.json let the app work offline after a first visit:
  the browser keeps a copy of this version's files, and replaces it with the
  next version once that is uploaded and the old page is closed. Keep both
  files, with the rest, in every upload.

MIME TYPES
  .js as text/javascript, .css as text/css, .webm as video/webm, .mp4 as
  video/mp4, .svg as image/svg+xml, .woff2 as font/woff2, .json as
  application/json. Default on virtually all servers.

FILES
${listed}
`
}

/** Runs a command and fails loudly, with its own output shown. */
function run(command, args, options = {}) {
  const result = spawnSync(command, args, { stdio: 'inherit', ...options })
  if (result.error) throw new Error(`${command}: ${result.error.message}`)
  if (result.status !== 0) throw new Error(`${command} ${args.join(' ')} exited ${result.status}`)
}

function main() {
  const edition = editionFromArgs(process.argv.slice(2))
  const { script, dist: distName } = PACKAGES[edition]
  const root = process.cwd()
  const dirty = execFileSync('git', ['status', '--porcelain'], { encoding: 'utf8' }).trim()
  if (dirty) {
    console.error(
      'package-xerte: the tree has uncommitted changes. The build id names a commit, so a\n' +
        'package of uncommitted code would claim to be code it is not. Commit or stash, then\n' +
        'run this again.\n\n' +
        dirty,
    )
    process.exit(1)
  }

  run('npm', ['run', script])

  const dist = join(root, distName)
  const entries = readdirSync(dist, { withFileTypes: true })
  const folders = entries.filter((entry) => entry.isDirectory()).map((entry) => entry.name)
  if (folders.length > 0) {
    throw new Error(
      `the build is not flat: ${folders.join(', ')} (DEV-INFRASTRUCTURE.md -> "Xerte package")`,
    )
  }
  if (!entries.some((entry) => entry.name === 'index.html'))
    throw new Error('the build has no index.html')

  const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
  const names = entries.map((entry) => entry.name).sort()
  const buildId = readBuildId(
    names
      .filter((name) => name.endsWith('.js'))
      .map((name) => readFileSync(join(dist, name), 'utf8')),
    pkg.version,
  )
  const files = names.map((name) => ({ name, bytes: statSync(join(dist, name)).size }))

  // Beside the build, never in it: the build's folder is its output, and nothing
  // else writes there.
  const staging = mkdtempSync(join(tmpdir(), 'uon-video-helper-xerte-'))
  try {
    writeFileSync(
      join(staging, 'README-HOSTING.txt'),
      hostingReadme({ edition, appVersion: `v${pkg.version}`, buildId, files }),
    )
    mkdirSync(join(root, 'release'), { recursive: true })
    const zip = resolve(root, 'release', zipName(edition, buildId))
    // `zip` adds to an archive that already exists, so a rebuild of the same
    // commit on the same day would carry the last one's files too.
    rmSync(zip, { force: true })
    run('zip', ['-q', '-X', '-r', zip, '.'], { cwd: dist })
    run('zip', ['-q', '-X', '-j', zip, join(staging, 'README-HOSTING.txt')])

    const listing = execFileSync('unzip', ['-Z1', zip], { encoding: 'utf8' }).trim().split('\n')
    if (listing.some((name) => name.includes('/'))) throw new Error('the zip holds a folder')
    for (const wanted of ['index.html', 'README-HOSTING.txt']) {
      if (!listing.includes(wanted)) throw new Error(`the zip has no ${wanted}`)
    }
    console.log(
      `\npackage-xerte: ${PACKAGES[edition].name}: ${zip}\n  ${listing.length} files, ${statSync(zip).size.toLocaleString('en-GB')} bytes, build ${buildId}`,
    )
  } finally {
    rmSync(staging, { recursive: true, force: true })
  }
}

// Importable for its tests without packaging anything.
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    main()
  } catch (error) {
    console.error(`package-xerte: ${error instanceof Error ? error.message : String(error)}`)
    process.exit(1)
  }
}
