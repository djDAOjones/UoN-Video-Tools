#!/usr/bin/env node
// The organisations' media on this disk (UVT-12): the project's illustrations
// and logo, the partners' logos and the licensed music, kept in the
// git-ignored `private-media/` and laid out as `public/media/` is. The
// repository tracks a placeholder at each path instead.
//
// This file says whether that folder is here and whole, and which files it is:
// exactly the paths `scripts/media-manifest.json` pins a placeholder for, each
// a plain file inside the folder. Vite's configuration serves those in
// development; after a build that succeeded, `node scripts/private-media.mjs
// place <outDir>` holds the whole build to the manifest, then copies them
// over the built placeholders. `node scripts/private-media.mjs fingerprint`
// writes the set's git names, hashes only, into the manifest for the gate. The set is swapped
// whole or not at all, and the page says which it has: with no folder, on
// GitHub's runners, or where `RE_SCHOOLS_MEDIA=placeholder` asks, every
// placeholder stands; a folder that is here but lacks any one file stops the
// run with the files to put right, so no half set is ever served or built.
import { createHash } from 'node:crypto'
import { copyFileSync, cpSync, existsSync, lstatSync, mkdtempSync, readdirSync, readFileSync, realpathSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const tool = fileURLToPath(new URL('..', import.meta.url))
const scriptPath = fileURLToPath(import.meta.url)
const MANIFEST = join(tool, 'scripts', 'media-manifest.json')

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
 * @param {string} out the build's folder
 * @returns {string[]} each thing wrong, none for a build with the placeholders and nothing else
 */
export function buildProblems(out) {
  const { published, imports } = mediaPins()
  const pinnedImports = new Set(imports.values())
  let entries = []
  try {
    if (!lstatSync(join(out, 'index.html')).isFile()) return [`${out} has no index.html: it is not a finished build`]
    entries = entriesUnder(out)
  } catch {
    return [`${out} is not a finished build that can be read`]
  }
  const wrong = []
  for (const { path, plain } of entries) {
    if (!plain) {
      wrong.push(`${path} is a link or not a plain file`)
      continue
    }
    const file = join(out, ...path.split('/'))
    if (path.startsWith('media/')) {
      if (published.get(path) !== fileHash(file)) wrong.push(`${path} is not a file scripts/media-manifest.json pins`)
    } else if (TEXT_NAME.test(path)) {
      if (INLINE_MEDIA.test(readFileSync(file, 'utf8'))) wrong.push(`${path} carries media inline`)
    } else if (!pinnedImports.has(fileHash(file))) {
      wrong.push(`${path} is not an import scripts/media-manifest.json pins`)
    }
  }
  for (const path of published.keys()) {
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
 * @returns {string | null} `project`, `placeholder`, or null where the page carries no mark
 */
export function builtMediaKind(out) {
  try {
    return new RegExp(`<meta name="${MEDIA_KIND_META}" content="([a-z]+)"`).exec(readFileSync(join(out, 'index.html'), 'utf8'))?.[1] ?? null
  } catch {
    return null
  }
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

if (process.argv[1] && resolve(process.argv[1]) === scriptPath) {
  const [command, outArg] = process.argv.slice(2)
  if (command === 'fingerprint') {
    // Asked of the disk alone, whatever the environment says of this run.
    const set = privateMediaSet({})
    // Every file the manifest pins as the repository's own to hold: what public/ carries and what the source imports.
    const published = new Set([...mediaPins().published.values(), ...mediaPins().imports.values()])
    if (set.kind === 'placeholder') {
      console.error(`private-media: the fingerprints are taken from the whole set only: ${set.reason}`)
      process.exitCode = 1
    } else if ([...set.files.values()].some((file) => published.has(fileHash(file)))) {
      // A published file's fingerprint, once kept, would have the gate refuse the placeholder itself.
      const strays = [...set.files].filter(([, file]) => published.has(fileHash(file))).map(([path]) => path)
      console.error(`private-media: nothing was written: private-media/ holds a copy of a file the repository publishes where the organisation's own belongs (${strays.join(', ')})`)
      process.exitCode = 1
    } else {
      const manifest = JSON.parse(readFileSync(MANIFEST, 'utf8'))
      const current = [...set.files.values()].map(gitName).sort()
      // A file the set held before is still an organisation's: its fingerprint is retired, never forgotten.
      const before = [...(manifest.privateFingerprints ?? []), ...(manifest.retiredFingerprints ?? [])]
      manifest.privateFingerprints = current
      manifest.retiredFingerprints = [...new Set(before)].filter((name) => !current.includes(name)).sort()
      writeFileSync(MANIFEST, `${JSON.stringify(manifest, null, 2)}\n`)
      console.log(`private-media: ${current.length} fingerprints written to scripts/media-manifest.json, ${manifest.retiredFingerprints.length} kept as retired: hashes only`)
    }
  } else if (command !== 'place' || outArg === undefined) {
    console.error('private-media: run as `node scripts/private-media.mjs place <outDir>`, after a build, or `node scripts/private-media.mjs fingerprint`')
    process.exitCode = 2
  } else {
    const out = resolve(outArg)
    const set = privateMediaSet()
    // Said in either mode, of the whole build: a folder that is no build, or holds any file the manifest does not pin, is
    // never reported as one with placeholders, and never given the set.
    const wrong = buildProblems(out)
    if (set.kind === 'placeholder' && set.incomplete) {
      console.error(`private-media: ${set.reason}: put them right, or build with RE_SCHOOLS_MEDIA=placeholder`)
      process.exitCode = 1
    } else if (wrong.length > 0) {
      for (const problem of wrong) console.error(`private-media: ${problem}`)
      console.error(`private-media: ${out} is not a finished build of this tool with its placeholders and nothing else, so nothing was copied into it`)
      process.exitCode = 1
    } else if (builtMediaKind(out) !== set.kind) {
      // The page says which media it holds: a set chosen one way for the build and another way here would make it say wrong.
      console.error(`private-media: the page in ${out} was built for ${builtMediaKind(out) ?? 'no known'} media and this run chooses ${set.kind}: build again, with one setting for the whole command`)
      process.exitCode = 1
    } else if (set.kind === 'placeholder') {
      console.log(`private-media: the build keeps its placeholders, and every file in it is pinned: ${set.reason}`)
    } else {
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
        console.log(`private-media: ${set.files.size} of the organisations' files put in place of the placeholders in ${out}; this build is not for a public host`)
      } catch (error) {
        console.error(`private-media: nothing was changed in ${out}: ${error instanceof Error ? error.message : String(error)}`)
        process.exitCode = 1
      } finally {
        rmSync(staging, { recursive: true, force: true })
      }
    }
  }
}
