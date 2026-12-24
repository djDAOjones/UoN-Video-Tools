// The branch gate's answer for one commit (UVT-24): green only for the exact
// commit, in the newest run of the one workflow, with every part and the last
// job a success. The answers are GitHub's own, recorded with `gh api` on
// 2026-12-24 from the deploy's run 51482103044, cut to the fields read; no
// branch gate had run yet, so its runs here are that recording under the branch
// gate's path and job names.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { GATE, PARTS, WORKFLOW, main } from './gate-status.mjs'

const SHA = '3182b900832347460f5348e03244901ca97177f6'
const OTHER = 'ae6fed166e03d38e393a08c49968abd252058739'
const RECORDED_RUN = { id: 51482103044, run_number: 1, run_attempt: 1, path: '.github/workflows/deploy-pages.yml', head_sha: SHA, event: 'push', status: 'completed', conclusion: 'success', html_url: 'https://github.com/djDAOjones/UoN-Video-Tools/actions/runs/51482103044' }
const RECORDED_JOB = { name: 'build', head_sha: SHA, status: 'completed', conclusion: 'success', started_at: '2026-12-24T01:24:37Z', completed_at: '2026-12-24T01:38:32Z' }

const RUN = { ...RECORDED_RUN, path: WORKFLOW }
const GREEN = [...PARTS, GATE].map((name) => ({ ...RECORDED_JOB, name }))
/** The jobs with one changed. */
const but = (/** @type {string} */ name, /** @type {object} */ change) => GREEN.map((j) => (j.name === name ? { ...j, ...change } : j))
const without = (/** @type {string[]} */ ...names) => GREEN.filter((j) => !names.includes(j.name))
const RUNNING = { status: 'in_progress', conclusion: null, completed_at: null }

/** The command's exit code, its lines and what it asked, GitHub answering with these runs, with `later` once the jobs are read, and, for each run, these jobs. */
function status(/** @type {object[]} */ runs, /** @type {object[] | Record<number, object[]>} */ jobs = [], argv = [SHA], later = runs) {
  /** @type {string[]} */
  const asked = []
  /** @type {string[]} */
  const lines = []
  const code = main(argv, (path) => {
    asked.push(path)
    const id = path.match(/^actions\/runs\/(\d+)\/jobs\?per_page=100$/)?.[1]
    if (id) {
      const list = Array.isArray(jobs) ? jobs : jobs[Number(id)]
      return JSON.stringify({ total_count: list.length, jobs: list })
    }
    assert.equal(path, `actions/runs?head_sha=${SHA}&per_page=100`)
    const list = asked.length > 1 ? later : runs
    return JSON.stringify({ total_count: list.length, workflow_runs: list })
  }, (line) => lines.push(line))
  return { code, text: lines.join('\n'), asked }
}

test("every part and the last job a success is green, each with its result and time", () => {
  const { code, text } = status([RUN], GREEN)
  assert.equal(code, 0)
  for (const name of [...PARTS, GATE]) assert.match(text, new RegExp(`^ {2}${name} +success +13 min 55 s$`, 'm'))
  assert.match(text, /run 51482103044, try 1, by push/)
})

test('any job failed, cancelled, skipped, timed out or missing is not green, the last job green or not', () => {
  for (const name of [...PARTS, GATE]) {
    for (const conclusion of ['failure', 'cancelled', 'skipped', 'timed_out', 'neutral', null]) assert.equal(status([RUN], but(name, { conclusion })).code, 1, `${name} ${conclusion}`)
    const { code, text } = status([RUN], without(name))
    assert.equal(code, 1)
    assert.match(text, new RegExp(`not green: ${name} missing`))
  }
  assert.equal(status([RUN], []).code, 1, 'a run that ended with no job, as a workflow GitHub cannot read does')
  assert.equal(status([RUN], [...GREEN, GREEN[0]]).code, 1, 'a job listed twice')
})

test('a run still going is asked for again, until a job has failed', () => {
  const going = { ...RUN, status: 'in_progress', conclusion: null }
  assert.equal(status([going], but('root', RUNNING)).code, 3)
  assert.equal(status([going], but(GATE, { status: 'queued', conclusion: null, started_at: null, completed_at: null })).code, 3)
  assert.equal(status([going], without(GATE)).code, 3, 'every part ended, the last job not listed yet')
  assert.equal(status([going], []).code, 3, 'no job listed yet')
  assert.equal(status([going], but('root', RUNNING).map((j) => (j.name === 'finisher' ? { ...j, conclusion: 'failure' } : j))).code, 1)
})

test('a commit with no run of this workflow has no answer yet, whatever else ran green on it: the recorded deploy alone', () => {
  const { code, text, asked } = status([RECORDED_RUN], [RECORDED_JOB])
  assert.equal(code, 3)
  assert.match(text, /no run of \.github\/workflows\/gate-branch\.yml yet/)
  assert.equal(asked.length, 1)
  assert.equal(status([]).code, 3)
})

test("another commit's run or job never answers for this one", () => {
  assert.equal(status([{ ...RUN, head_sha: OTHER }], GREEN).code, 3)
  assert.equal(status([RUN], but('root', { head_sha: OTHER })).code, 1)
})

test('the newest run decides, whatever order GitHub lists them in', () => {
  const second = { ...RUN, id: 2, run_number: 2 }
  const red = but('finisher', { conclusion: 'failure' })
  for (const runs of [[RUN, second], [second, RUN]]) {
    assert.equal(status(runs, { [RUN.id]: GREEN, 2: red }).code, 1)
    assert.equal(status(runs, { [RUN.id]: red, 2: GREEN }).code, 0)
  }
})

test('a run or a try begun while the jobs were read leaves the answer to come, green or red', () => {
  const red = but('finisher', { conclusion: 'failure' })
  const second = { ...RUN, id: 2, run_number: 2, status: 'queued', conclusion: null }
  const again = { ...RUN, run_attempt: 2, status: 'in_progress', conclusion: null }
  for (const later of [[RUN, second], [again], []]) {
    for (const jobs of [GREEN, red]) {
      const { code, text } = status([RUN], jobs, [SHA], later)
      assert.equal(code, 3)
      assert.match(text, /superseded: .*ask again$/)
      assert.doesNotMatch(text, /green: /)
    }
  }
  // A run whose jobs all ended before GitHub closed it is the same run still.
  assert.equal(status([{ ...RUN, status: 'in_progress', conclusion: null }], GREEN, [SHA], [RUN]).code, 0)
})

test('the command runs, and never exits 0 in silence, when called by a linked path', () => {
  const dir = mkdtempSync(join(tmpdir(), 'uvt24-link-'))
  try {
    symlinkSync(fileURLToPath(new URL('.', import.meta.url)), join(dir, 'folder'))
    symlinkSync(fileURLToPath(new URL('./gate-status.mjs', import.meta.url)), join(dir, 'file.mjs'))
    for (const path of [join(dir, 'folder', 'gate-status.mjs'), join(dir, 'file.mjs')]) {
      const r = spawnSync(process.execPath, [path, 'HEAD'], { encoding: 'utf8' })
      assert.equal(r.status, 2, path)
      assert.match(r.stdout, /^usage: /)
    }
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('a wrong call and an answer that cannot be read exit 2, never 0', () => {
  for (const argv of [[], ['HEAD'], [SHA.slice(0, 12)], [SHA.toUpperCase()], [`${SHA}\n`], [SHA, '--wait']]) assert.equal(status([RUN], GREEN, argv).code, 2, JSON.stringify(argv))
  const answers = ['', 'null', '{}', '{"total_count":1,"workflow_runs":{}}', JSON.stringify({ total_count: 101, workflow_runs: [RUN] })]
  for (const answer of answers) assert.equal(main([SHA], () => answer, () => {}), 2, answer)
  /** @type {string[]} */
  const said = []
  assert.equal(main([SHA], () => { throw Object.assign(new Error('Command failed'), { stderr: 'gh: Not Found (HTTP 404)\n' }) }, (line) => said.push(line)), 2)
  assert.match(said.join('\n'), /gh: Not Found \(HTTP 404\)$/)
})
