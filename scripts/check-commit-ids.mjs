#!/usr/bin/env node
/**
 * The root check that a commit's ID matches the folders it touches (UVT-1).
 *
 * The parent's rules: every file belongs to one ledger, by its folder —
 * `finisher/` to VH, `name-graphics/` to VNG, the rest to UVT — and the ID
 * says where a commit may write. So a `VH-…` commit touches only
 * `finisher/`, a `VNG-…` commit only `name-graphics/`, a `UVT-…` commit only
 * the rest. A ledger's other IDs (INTAKE, PLAN-n, REFRESH-n, …) touch one
 * ledger's folders, and that ledger's record must name the ID.
 *
 * Checked: every commit after the parent's founding (INTAKE, `BASE`), merges
 * left out (their own commits are checked). The restructure's founding
 * commits, before it, are the rules' one exception. In a shallow clone that
 * lacks `BASE` (the deploy workflow's checkout), only HEAD is checked, and
 * the output says so; a merge at HEAD there is left out as merges are, its
 * own commits checked where the history is whole (UVT-21), as walking past
 * it would judge a branch commit cut from its parent, every file then
 * looking added, or a merge cut from its parents with no ID in its subject.
 * Merge-ness is read from HEAD's raw commit object, which a shallow clone
 * does not rewrite. A commit that broke the rule and stays in history is
 * listed in `EXCEPTIONS` with the decision that keeps it.
 *
 * A ledger founded later names its founding commit, `since` in `LEDGERS`,
 * and judges only what was made on top of it (UVT-14).
 *
 * Usage: node scripts/check-commit-ids.mjs [--range A..B]
 * (`main(argv, root, ledgers)` takes another repository and its ledgers, for the tests.)
 * Exit 0 every commit matches; 1 one or more do not; 2 a usage or git error.
 */
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
/** The parent ledger's founding commit, "INTAKE: the parent's ledger founded …". */
export const BASE = '70d8af06efe2ffc70ffe5fd6be37200cb2a8cb6a'
/** Commits kept although they break the rule: full SHA → the decision that keeps it. */
export const EXCEPTIONS = new Map()

/**
 * Each ledger: its folder prefix, its ID prefix, its record. A ledger founded
 * after the parent's carries `since`, its founding commit: only a commit made
 * on top of that one is judged by it, and every other, older or on a branch
 * cut before it, belongs to the root there, as it did when it was made.
 * @type {{ name: string, prefix: string, id: string, record: string, since?: string }[]}
 */
export const LEDGERS = [
  { name: 'finisher', prefix: 'finisher/', id: 'VH-', record: 'finisher/project/' },
  { name: 'name-graphics', prefix: 'name-graphics/', id: 'VNG-', record: 'name-graphics/project/' },
  { name: 'root', prefix: '', id: 'UVT-', record: 'project/' },
]

/** The ledger a repository path belongs to, by its folder. */
export function ledgerOf(path, ledgers = LEDGERS) {
  return ledgers.find((l) => l.prefix && path.startsWith(l.prefix)) ?? ledgers.find((l) => !l.prefix)
}

/** The ID a commit subject names (`ID: summary`), or null. */
export function idOf(subject) {
  const m = /^([A-Z][A-Z0-9]*(?:-[A-Z0-9]+)*): \S/.exec(subject)
  return m ? m[1] : null
}

/**
 * Why a commit breaks the rule, or null when it keeps it.
 * `named(ledger, id)` says whether that ledger's record names the ID.
 */
export function judge(subject, files, named, ledgers = LEDGERS) {
  const id = idOf(subject)
  if (!id) return 'its subject names no ID as `ID: summary`'
  if (files.length === 0) return null
  const touched = [...new Set(files.map((f) => ledgerOf(f, ledgers).name))]
  const owner = ledgers.find((l) => id.startsWith(l.id))
  if (owner) {
    const outside = files.filter((f) => ledgerOf(f, ledgers) !== owner)
    if (outside.length === 0) return null
    return `${id} may write only ${owner.prefix || `outside ${ledgers.filter((l) => l.prefix).map((l) => l.prefix).join(', ')}`}, but it touches ${outside.slice(0, 3).join(', ')}${outside.length > 3 ? ` and ${outside.length - 3} more` : ''}`
  }
  if (touched.length > 1)
    return `${id} touches ${touched.length} ledgers' folders (${touched.join(', ')}); one commit writes one ledger`
  const ledger = ledgers.find((l) => l.name === touched[0])
  if (!named(ledger, id))
    return `${id} is not named in ${ledger.record}, the record of the folder it touches`
  return null
}

/** A git runner in one repository, returning stdout; no inherited variable (a hook's GIT_DIR) points it elsewhere. */
function gitIn(root) {
  const env = { ...process.env }
  const local = execFileSync('git', ['rev-parse', '--local-env-vars'], { encoding: 'utf8' })
  for (const name of local.split('\n').filter(Boolean)) delete env[name]
  return (...args) =>
    execFileSync('git', args, {
      cwd: root,
      env,
      encoding: 'utf8',
      maxBuffer: 1 << 28,
      stdio: ['ignore', 'pipe', 'pipe'],
    })
}

/** Whether a revision names a commit present in the repository. */
function has(git, rev) {
  try {
    git('cat-file', '-e', `${rev}^{commit}`)
    return true
  } catch {
    return false
  }
}

/** How many parents HEAD's raw commit object names, which a shallow clone leaves as written. */
function parentsOfHead(git) {
  return git('cat-file', 'commit', 'HEAD')
    .split('\n\n')[0]
    .split('\n')
    .filter((line) => line.startsWith('parent ')).length
}

/** What opens a commit's line in Git's list: no path holds an empty folder's name, so no file is read as a commit. */
const COMMIT_MARK = '//'

/** The commits to check, oldest first: [{ sha, subject, files }]. */
function commits(git, ...revs) {
  // -z, so that Git gives each path as it is: it quotes one with an accent, which then starts with no folder's name.
  const out = git(
    'log',
    '-z',
    '--reverse',
    '--no-merges',
    '--no-renames',
    `--format=${COMMIT_MARK}%H%x01%s`,
    '--name-only',
    ...revs,
  )
  const list = []
  for (const part of out.split('\0').filter(Boolean)) {
    if (part.startsWith(COMMIT_MARK)) {
      const [sha, subject] = part.slice(COMMIT_MARK.length).split('\x01')
      list.push({ sha, subject, files: [] })
    } else {
      // Git puts a line break before a commit's first file; any other is the file's own.
      const { files } = list.at(-1)
      files.push(files.length ? part : part.replace(/^\n/, ''))
    }
  }
  return list
}

/**
 * For each ledger with a founding commit, which of the commits to check were made on top of it.
 * A ledger left out of the answer judges them all: the newest commit of a shallow clone, checked
 * alone (`newest`), carries this file and so is later. A shallow clone asked for more may lack
 * the line between a commit and the founding, and a commit at its edge, cut from its parent, shows
 * every file as its own (UVT-53), so it is refused rather than guessed at, ledgers founded or not. So is a
 * founding commit that is missing, or on no line of HEAD's: it was amended or mistyped.
 */
function laterThan(git, ledgers, list, newest) {
  const later = new Map()
  if (git('rev-parse', '--is-shallow-repository').trim() === 'true') {
    if (newest) return later
    throw new Error(
      'a shallow clone cannot say what each commit changed, nor which came after a ledger was founded: run git fetch --unshallow',
    )
  }
  const founded = ledgers.filter((l) => l.since)
  for (const { name, since } of founded) {
    if (!has(git, since))
      throw new Error(`${name}'s founding commit ${since} is not in this repository`)
    if (!git('rev-list', 'HEAD').split('\n').includes(git('rev-parse', since).trim()))
      throw new Error(`${name}'s founding commit ${since} is not in HEAD's history`)
    // From the commits themselves, not HEAD: a range may lie outside HEAD's history.
    const tips = list.map((c) => c.sha)
    const out = tips.length ? git('rev-list', '--ancestry-path', `^${since}`, ...tips) : ''
    later.set(name, new Set(out.split('\n')))
  }
  return later
}

/** Whether a ledger's record, at HEAD, names the ID. */
function named(git, ledger, id) {
  try {
    git('grep', '-q', '-w', '-F', '-e', id, 'HEAD', '--', ledger.record)
    return true
  } catch {
    return false
  }
}

/**
 * Checks the commits and prints each failure and a summary.
 * @param {string[]} argv the arguments after the script's path
 * @param {string} [root] the repository to check, this one by default
 * @param {typeof LEDGERS} [ledgers] the ledgers, this repository's by default
 * @returns {number} the exit code: 0 every commit matches, 1 not, 2 a usage error
 */
export function main(argv, root = ROOT, ledgers = LEDGERS) {
  const git = gitIn(root)
  let range
  const i = argv.indexOf('--range')
  if (i >= 0) {
    range = argv[i + 1]
    if (!range) {
      console.error('usage: --range A..B')
      return 2
    }
  }
  let note = ''
  let list
  if (range) list = commits(git, range)
  else if (has(git, BASE)) list = commits(git, `${BASE}..HEAD`)
  else if (parentsOfHead(git) > 1) {
    // Merges are left out; walking past one would judge a commit cut from its history.
    note =
      ' (a shallow clone without the founding commit, the newest a merge: left out as merges are, none)'
    list = []
  } else if (has(git, 'HEAD^')) {
    note = ' (a shallow clone without the founding commit: the newest only)'
    list = commits(git, '--no-walk', 'HEAD')
  } else {
    // Without its parent a commit shows every file as added, so none is judged then.
    note = " (a shallow clone without the newest commit's parent: nothing to compare, none)"
    list = []
  }
  const later = laterThan(git, ledgers, list, !range && !has(git, BASE))
  const failures = []
  for (const c of list) {
    if (EXCEPTIONS.has(c.sha)) continue
    const why = judge(
      c.subject,
      c.files,
      (ledger, id) => named(git, ledger, id),
      ledgers.filter((l) => later.get(l.name)?.has(c.sha) ?? true),
    )
    if (why) failures.push(`${c.sha.slice(0, 8)} ${c.subject.slice(0, 72)}\n  ${why}`)
  }
  for (const f of failures) console.error(`FAIL  ${f}`)
  console.log(
    `check-commit-ids: ${list.length} commit(s) checked${note}, ${failures.length} failure(s)`,
  )
  return failures.length ? 1 : 0
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    process.exitCode = main(process.argv.slice(2))
  } catch (e) {
    console.error(`check-commit-ids: ${e.message}`)
    process.exitCode = 2
  }
}
