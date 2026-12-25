// Tests for the root's commit-ID check (UVT-1), run by `node --test` in the root gate.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { idOf, judge, ledgerOf, main } from './check-commit-ids.mjs'

const none = () => false
const all = () => true

test('a path belongs to the ledger of its folder', () => {
  assert.equal(ledgerOf('finisher/src/main.ts').name, 'finisher')
  assert.equal(ledgerOf('name-graphics/project/backlog.md').name, 'name-graphics')
  assert.equal(ledgerOf('shared/core/logger.ts').name, 'root')
  assert.equal(ledgerOf('lobby/index.html').name, 'root')
  assert.equal(ledgerOf('package.json').name, 'root')
  assert.equal(ledgerOf('finisher-student/index.html').name, 'root')
})

test('the ID is read from `ID: summary`', () => {
  assert.equal(idOf('VH-226: the move'), 'VH-226')
  assert.equal(idOf('REFRESH-503: refresh to build d599678'), 'REFRESH-503')
  assert.equal(idOf('INTAKE: the parent founded'), 'INTAKE')
  assert.equal(idOf('Merge pull request #8'), null)
  assert.equal(idOf('vh-1: lower case'), null)
})

test('VH, VNG and UVT commits write only their own folders', () => {
  assert.equal(judge('VH-1: x', ['finisher/a.ts', 'finisher/project/backlog.md'], none), null)
  assert.match(
    judge('VH-1: x', ['finisher/a.ts', 'RESTRUCTURE-LOG.md'], all),
    /may write only finisher\//,
  )
  assert.equal(judge('VNG-2: x', ['name-graphics/src/a.ts'], none), null)
  assert.match(judge('VNG-2: x', ['finisher/src/a.ts'], all), /may write only name-graphics\//)
  assert.equal(judge('UVT-3: x', ['shared/a.ts', 'package.json', 'lobby/index.html'], none), null)
  assert.match(
    judge('UVT-3: x', ['shared/a.ts', 'finisher/eslint.config.js'], all),
    /outside finisher\/, name-graphics\//,
  )
})

test("a ledger's other IDs write one ledger, which names them", () => {
  const finisherOnly = (ledger) => ledger.name === 'finisher'
  assert.equal(judge('REFRESH-503: x', ['finisher/tools/VERSION'], finisherOnly), null)
  assert.match(
    judge('REFRESH-503: x', ['name-graphics/tools/VERSION'], finisherOnly),
    /not named in name-graphics\/project\//,
  )
  assert.match(
    judge('PLAN-10: x', ['finisher/project/backlog.md', 'RESTRUCTURE-LOG.md'], all),
    /2 ledgers/,
  )
})

test('a subject with no ID fails; an empty commit passes', () => {
  assert.match(judge('fix things', ['package.json'], all), /names no ID/)
  assert.equal(judge('UVT-1: empty', [], none), null)
})

// The deploy's shallow checkout (fetch-depth 2), in throwaway repositories (UVT-21).

/** The environment without a Git variable, so no caller's GIT_DIR or GIT_INDEX_FILE reaches a fixture. */
const NO_GIT = Object.fromEntries(
  Object.entries(process.env).filter(([name]) => !name.startsWith('GIT_')),
)

/** Runs git in a folder with a fixed identity and clock, ignoring the user's config. */
function gitAt(cwd, step, ...args) {
  const date = `2026-01-01T00:${String(step).padStart(2, '0')}:00Z`
  return execFileSync('git', args, {
    cwd,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    env: {
      ...NO_GIT,
      GIT_CONFIG_GLOBAL: '/dev/null',
      GIT_CONFIG_NOSYSTEM: '1',
      GIT_AUTHOR_NAME: 'test',
      GIT_AUTHOR_EMAIL: 'test@example.invalid',
      GIT_COMMITTER_NAME: 'test',
      GIT_COMMITTER_EMAIL: 'test@example.invalid',
      GIT_AUTHOR_DATE: date,
      GIT_COMMITTER_DATE: date,
    },
  })
}

/**
 * The history of the two red deploys of 2026-12-10 and 2026-12-11, in small:
 * a local branch's commit, then a pull request's branch merged into main
 * (`pr`), then the local branch merging that main (`local`), each newer
 * than the last. Returns the origin's folder and its commits.
 */
function history(root) {
  const origin = join(root, 'origin')
  mkdirSync(origin)
  let step = 0
  const git = (...args) => gitAt(origin, ++step, ...args)
  const commit = (subject, path) => {
    mkdirSync(dirname(join(origin, path)), { recursive: true })
    writeFileSync(join(origin, path), `${subject}\n`)
    git('add', path)
    git('commit', '-q', '-m', subject)
    return git('rev-parse', 'HEAD').trim()
  }
  git('init', '-q', '-b', 'main')
  commit('UVT-1: the base', 'package.json')
  git('checkout', '-q', '-b', 'side')
  git('checkout', '-q', 'main')
  commit('VNG-2: on main', 'name-graphics/a.ts')
  git('checkout', '-q', 'side')
  commit('UVT-3: on the branch', 'shared/a.ts')
  const branchTip = commit('VH-4: on the branch', 'finisher/a.ts')
  git('checkout', '-q', '-b', 'local', 'main')
  commit('VH-5: on the local branch', 'finisher/b.ts')
  git('checkout', '-q', 'main')
  git('merge', '-q', '--no-ff', 'side', '-m', 'Merge pull request #1 from side')
  const pr = git('rev-parse', 'HEAD').trim()
  git('checkout', '-q', 'local')
  git('merge', '-q', '--no-ff', 'main', '-m', "VH-5: merge origin's main")
  const local = git('rev-parse', 'HEAD').trim()
  return { origin, branchTip, pr, local }
}

/** A clone of `ref` at a depth, as actions/checkout makes one. */
function shallow(root, origin, ref, depth, name) {
  const dir = join(root, name)
  gitAt(root, 0, 'init', '-q', dir)
  gitAt(dir, 0, 'fetch', '-q', `--depth=${depth}`, pathToFileURL(origin).href, ref)
  gitAt(dir, 0, 'checkout', '-q', '--detach', 'FETCH_HEAD')
  return dir
}

/** The script's exit code and what it printed, run on one repository. */
function run(dir, argv = [], ledgers = undefined) {
  const lines = []
  const { log, error } = console
  console.log = (...a) => lines.push(a.join(' '))
  console.error = (...a) => lines.push(a.join(' '))
  try {
    return { code: main(argv, dir, ledgers), out: lines.join('\n') }
  } finally {
    Object.assign(console, { log, error })
  }
}

test('in the shallow checkout a merge at the newest is left out, not walked past', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'uvt-21-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const { origin, branchTip, pr, local } = history(root)
  /** What the old check judged: the newest commit git does not see as a merge. */
  const oldWalk = (dir) => gitAt(dir, 0, 'log', '--no-merges', '-1', '--format=%H', 'HEAD').trim()

  // 2026-12-10: walking past the merge judged the branch's tip, cut from its parent.
  const prClone = shallow(root, origin, pr, 2, 'pr')
  assert.equal(oldWalk(prClone), branchTip)
  const prRun = run(prClone)
  assert.equal(prRun.code, 0, prRun.out)
  assert.match(prRun.out, /0 commit\(s\) checked \(.*the newest a merge.*\), 0 failure/)

  // 2026-12-11: walking past it judged the pull request's merge, parentless at the boundary.
  const localClone = shallow(root, origin, local, 2, 'local')
  assert.equal(oldWalk(localClone), pr)
  const localRun = run(localClone)
  assert.equal(localRun.code, 0, localRun.out)
  assert.match(localRun.out, /0 commit\(s\) checked \(.*the newest a merge.*\), 0 failure/)

  // A merge with no parent fetched is left out too.
  const alone = run(shallow(root, origin, local, 1, 'alone'))
  assert.equal(alone.code, 0, alone.out)
  assert.match(alone.out, /0 commit\(s\) checked \(.*the newest a merge.*\), 0 failure/)
})

test("the check reads the repository it is given, whatever the caller's GIT_DIR", (t) => {
  const root = mkdtempSync(join(tmpdir(), 'uvt-21-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const { origin } = history(root)
  const given = shallow(root, origin, 'side', 2, 'given')
  const saved = process.env.GIT_DIR
  process.env.GIT_DIR = join(origin, '.git')
  try {
    // GIT_DIR names the origin, whose HEAD is the local merge; the clone, at the branch's tip, is judged.
    const result = run(given)
    assert.match(result.out, /1 commit\(s\) checked \(.*the newest only\), 0 failure/)
    assert.doesNotMatch(result.out, /the newest a merge/)
  } finally {
    if (saved === undefined) delete process.env.GIT_DIR
    else process.env.GIT_DIR = saved
  }
})

test('in the shallow checkout an ordinary newest commit is still judged, alone', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'uvt-21-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const { origin, branchTip } = history(root)

  const good = run(shallow(root, origin, branchTip, 2, 'good'))
  assert.equal(good.code, 0, good.out)
  assert.match(good.out, /1 commit\(s\) checked \(.*the newest only\), 0 failure/)

  let step = 50
  const git = (...args) => gitAt(origin, ++step, ...args)
  git('checkout', '-q', 'side')
  writeFileSync(join(origin, 'shared', 'b.ts'), 'b\n')
  git('add', 'shared/b.ts')
  git('commit', '-q', '-m', 'no ID here')
  const bad = run(shallow(root, origin, 'side', 2, 'bad'))
  assert.equal(bad.code, 1, bad.out)
  assert.match(bad.out, /FAIL .* no ID here\n {2}its subject names no ID/)
  assert.match(bad.out, /1 commit\(s\) checked \(.*the newest only\), 1 failure/)

  const cut = run(shallow(root, origin, 'side', 1, 'cut'))
  assert.equal(cut.code, 0, cut.out)
  assert.match(cut.out, /nothing to compare, none\), 0 failure/)
})

// A ledger founded after the parent's (UVT-14): `since` names its founding commit.

test('a founded ledger judges what was made on top of its founding commit, and nothing else', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'uvt-14-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const origin = join(root, 'origin')
  mkdirSync(join(origin, 'tool'), { recursive: true })
  let step = 0
  const git = (...args) => gitAt(origin, ++step, ...args)
  const commit = (subject, name) => {
    writeFileSync(join(origin, 'tool', name), `${subject}\n`)
    git('add', '.')
    git('commit', '-q', '-m', subject)
    return git('rev-parse', 'HEAD').trim()
  }
  git('init', '-q', '-b', 'main')
  const base = commit('UVT-1: the base', 'a.ts')
  commit('UVT-2: before the founding', 'b.ts')
  git('branch', 'older')
  const since = commit('UVT-3: the founding', 'c.ts')
  const own = commit('NEW-1: the new ledger writes its folder', 'd.ts')
  const ledgers = [
    { name: 'tool', prefix: 'tool/', id: 'NEW-', record: 'tool/', since },
    { name: 'root', prefix: '', id: 'UVT-', record: 'project/' },
  ]
  const good = run(origin, ['--range', `${base}..HEAD`], ledgers)
  assert.equal(good.code, 0, good.out)
  assert.match(good.out, /3 commit\(s\) checked, 0 failure/)

  // A branch cut before the founding keeps its old ID, once merged too.
  git('checkout', '-q', 'older')
  const old = commit('UVT-2: on the older branch', 'e.ts')
  git('checkout', '-q', 'main')
  assert.equal(run(origin, ['--range', `${old}^..${old}`], ledgers).code, 0)
  git('merge', '-q', '--no-ff', 'older', '-m', 'Merge the older branch')
  assert.equal(run(origin, ['--range', `${base}..HEAD`], ledgers).code, 0)

  // A branch cut after it does not, though HEAD's history lacks the commit.
  git('checkout', '-q', '-b', 'newer', own)
  const wrong = commit('UVT-4: the old ID after the founding', 'f.ts')
  git('checkout', '-q', 'main')
  const bad = run(origin, ['--range', `${wrong}^..${wrong}`], ledgers)
  assert.equal(bad.code, 1, bad.out)
  assert.match(bad.out, /UVT-4 may write only outside tool\/, but it touches tool\/f\.ts/)

  // The deploy's shallow clone lacks the founding commit: its newest commit is still judged.
  assert.equal(run(shallow(root, origin, own, 1, 'cut'), [], ledgers).code, 0)
  git('checkout', '-q', 'newer')
  commit('UVT-4: the old ID again', 'g.ts')
  const cut = run(shallow(root, origin, 'newer', 2, 'newest'), [], ledgers)
  assert.equal(cut.code, 1, cut.out)
  git('checkout', '-q', 'main')

  // Its history cut, a shallow clone cannot place any older commit, so it judges none, whether it
  // holds the founding commit or not; its newest commit alone is judged as before.
  const partial = shallow(root, origin, own, 1, 'partial')
  const older = () => run(partial, ['--range', 'HEAD'], ledgers)
  assert.throws(older, /a shallow clone cannot say .* git fetch --unshallow/)
  gitAt(partial, 0, 'fetch', '-q', '--depth=1', pathToFileURL(origin).href, since)
  assert.throws(older, /a shallow clone cannot say/)

  // The founding commit there, the line to it cut: the newest commit is still judged.
  git('checkout', '-q', '-b', 'later', own)
  commit('NEW-5: later', 'h.ts')
  git('checkout', '-q', 'main')
  const two = shallow(root, origin, 'later', 2, 'two')
  gitAt(two, 0, 'fetch', '-q', '--depth=1', pathToFileURL(origin).href, since)
  const kept = run(two, [], ledgers)
  assert.equal(kept.code, 0, kept.out)
  assert.match(kept.out, /1 commit\(s\) checked \(.*the newest only\), 0 failure/)

  // Amended, its old name is refused, whether the object is still here or not.
  const with_ = (rev) => [{ ...ledgers[0], since: rev }, ledgers[1]]
  assert.throws(() => run(origin, [], with_(wrong)), /founding commit .* is not in HEAD's history/)
  assert.throws(() => run(origin, [], with_('0'.repeat(40))), /founding commit .* is not in this repository/)
})

test('a path Git would quote is still judged by its folder', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'uvt-14-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const { origin } = history(root)
  const git = (...args) => gitAt(origin, 55, ...args)
  git('checkout', '-q', 'main')
  for (const name of ['café.ts', 'a "b".ts']) writeFileSync(join(origin, 'finisher', name), 'x\n')
  git('add', '.')
  git('commit', '-q', '-m', 'VH-6: names Git quotes')
  const good = run(origin, ['--range', 'HEAD^..HEAD'])
  assert.equal(good.code, 0, good.out)
  git('commit', '-q', '--amend', '-m', 'UVT-6: the wrong ID')
  const bad = run(origin, ['--range', 'HEAD^..HEAD'])
  assert.equal(bad.code, 1, bad.out)
  assert.match(bad.out, /touches finisher\/a "b"\.ts, finisher\/café\.ts/)
})

test('a shallow clone asked for a range is refused, since a commit cut from its parent shows every file as its own (UVT-53)', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'uvt-53-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const { origin, pr } = history(root)
  // Main's own commit, VNG-2, is the merge's first parent and the clone's edge: it looks to have added package.json.
  const range = ['--range', `${pr}^2..${pr}`]
  assert.equal(run(origin, range).code, 0, 'the whole history holds no breach')
  assert.throws(() => run(shallow(root, origin, pr, 2, 'edge'), range), /a shallow clone cannot say .* git fetch --unshallow/)
})

test('no file name is read as a commit, nor as another file (UVT-53)', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'uvt-53-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const { origin } = history(root)
  const git = (...args) => gitAt(origin, 56, ...args)
  const commit = (subject, ...paths) => {
    for (const path of paths) {
      mkdirSync(dirname(join(origin, path)), { recursive: true })
      writeFileSync(join(origin, path), 'x\n')
    }
    git('add', '.')
    git('commit', '-q', '-m', subject)
    return run(origin, ['--range', 'HEAD^..HEAD'])
  }
  git('checkout', '-q', 'main')
  // The name of a commit's line in Git's list: what follows it was laid to that commit, and the breach passed.
  const posing = commit('VH-7: outside its folder', `${'0'.repeat(40)}\x01UVT-1: posing`, 'shared/z.ts')
  assert.equal(posing.code, 1, posing.out)
  assert.match(posing.out, /VH-7 may write only finisher\/, but it touches .*shared\/z\.ts/)
  assert.match(posing.out, /1 commit\(s\) checked, 1 failure/)
  // A folder whose name opens with a line break is not the one named after it.
  const broken = commit('VH-8: a folder like its own', '\nfinisher/a.ts', '\nfinisher/b.ts', 'finisher/c.ts')
  assert.equal(broken.code, 1, broken.out)
  assert.match(broken.out, /touches \nfinisher\/a\.ts, \nfinisher\/b\.ts\n/)
})
