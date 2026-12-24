#!/usr/bin/env node
// What the gate on GitHub's machines said of one commit (UVT-24): each part's
// result and time from .github/workflows/gate-branch.yml, and an exit code a
// landing can stand on. It asks GitHub through `gh`, reads only, and answers
// for the exact commit named, never for a branch, which may have moved.
//
// Green is every part and the last job, `gate`, each finished as a success in
// the newest run of that one workflow for that commit. An earlier run never
// stands in for a newer one, so a commit gated again is judged by the second:
// the runs are read again after the jobs, and a run or a try begun meanwhile
// is an answer still to come.
//
// Usage: node scripts/gate-status.mjs <the commit's 40-character SHA>
// Exit 0 green; 1 not green, as soon as one job is, whatever the others still
// do; 2 a wrong call, or no answer from GitHub that can be read; 3 no run yet,
// or one not finished: ask again.
import { execFileSync } from 'node:child_process'
import { realpathSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

/** The workflow whose runs are read; another workflow's job of the same name counts for nothing. */
export const WORKFLOW = '.github/workflows/gate-branch.yml'
/** The jobs that each run one part of the gate, held to the workflow by scripts/gate-branch.test.mjs. */
export const PARTS = ['finisher', 'name-graphics', 're-schools', 'root']
/** The last job, green only when every part is. */
export const GATE = 'gate'

/**
 * @typedef {object} Run a workflow run, as GitHub's API gives it, by the fields read here
 * @property {number} id its number in the address
 * @property {number} run_number its place among the workflow's runs, the newest highest
 * @property {number} run_attempt which try of it this is
 * @property {string} path the workflow's file
 * @property {string} head_sha the commit it ran on
 * @property {string} status `completed` once every job has ended
 * @property {string} event what started it
 * @property {string} html_url its page
 */

/**
 * @typedef {object} Job a run's job, by the fields read here
 * @property {string} name the job's name
 * @property {string} head_sha the commit it ran on
 * @property {string} status `completed` once it has ended
 * @property {string | null} conclusion how it ended, `success` alone being green
 * @property {string | null} started_at when it started
 * @property {string | null} completed_at when it ended
 */

/**
 * The newest run of the gate's workflow for a commit.
 *
 * @param {string} sha the commit
 * @param {Run[]} runs the runs GitHub lists for it, any workflow's
 * @returns {Run | null} the run, or null where there is none
 */
export function newestRun(sha, runs) {
  const own = runs.filter((r) => r.path === WORKFLOW && r.head_sha === sha)
  return own.reduce((/** @type {Run | null} */ best, r) => (!best || r.run_number > best.run_number ? r : best), null)
}

/** A job's time from start to end, or a dash where it has not both. */
function took(/** @type {Job} */ job) {
  const ms = Date.parse(job.completed_at ?? '') - Date.parse(job.started_at ?? '')
  if (!(ms >= 0)) return '-'
  const s = Math.round(ms / 1000)
  return s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${s % 60} s`
}

/**
 * The verdict on a run's jobs, a line for each and the exit code.
 *
 * @param {Pick<Run, 'head_sha' | 'status'>} run the run
 * @param {Job[]} jobs its jobs
 * @returns {{ code: number, lines: string[] }} 0 green, 1 not green, 3 not finished
 */
export function judge(run, jobs) {
  // GitHub may list a job only once it can start, so while the run goes on an absent one is a wait; after it, a fault.
  const over = run.status === 'completed'
  const want = [...PARTS, GATE]
  const rows = want.map((name) => {
    const named = jobs.filter((j) => j.name === name && j.head_sha === run.head_sha)
    const job = named.length === 1 ? named[0] : null
    const state = named.length > 1 ? 'listed twice' : !job ? (over ? 'missing' : 'not started') : job.status === 'completed' ? (job.conclusion ?? 'no result') : job.status
    return { name, state, time: job ? took(job) : '-', waiting: named.length === 0 ? !over : named.length === 1 && job?.status !== 'completed' }
  })
  const width = Math.max(...want.map((name) => name.length))
  const lines = rows.map((r) => `  ${r.name.padEnd(width)}  ${r.state.padEnd(11)}  ${r.time}`)
  const red = rows.filter((r) => !r.waiting && r.state !== 'success')
  if (red.length) return { code: 1, lines: [...lines, `not green: ${red.map((r) => `${r.name} ${r.state}`).join(', ')}`] }
  if (rows.some((r) => r.waiting)) return { code: 3, lines: [...lines, 'not finished: ask again'] }
  return { code: 0, lines: [...lines, 'green: every part passed'] }
}

/** GitHub's answer to one read, through `gh`, in the repository of the working folder, whatever other one the caller's environment names. */
function ask(/** @type {string} */ path) {
  const env = { ...process.env }
  for (const name of ['GH_REPO', 'GH_HOST']) delete env[name]
  return execFileSync('gh', ['api', '--method', 'GET', `repos/{owner}/{repo}/${path}`], { env, encoding: 'utf8', maxBuffer: 64 << 20, timeout: 60_000, stdio: ['ignore', 'pipe', 'pipe'] })
}

/**
 * A list in GitHub's answer, whole or refused: a page that holds fewer than
 * GitHub counts would hide a newer run or a failed job.
 *
 * @param {string} answer the answer's JSON
 * @param {'workflow_runs' | 'jobs'} key the list's name
 * @returns {any[]} the list
 */
function listIn(answer, key) {
  const read = JSON.parse(answer)
  const list = read?.[key]
  if (!Array.isArray(list) || typeof read.total_count !== 'number') throw new Error(`GitHub's answer holds no ${key}`)
  if (list.length !== read.total_count) throw new Error(`GitHub lists ${list.length} of ${read.total_count} ${key}`)
  return list
}

/**
 * The command.
 *
 * @param {string[]} argv its arguments
 * @param {(path: string) => string} [api] how GitHub is asked, for the tests
 * @param {(line: string) => void} [say] where a line goes, for the tests
 * @returns {number} the exit code
 */
export function main(argv, api = ask, say = console.log) {
  const [sha] = argv
  if (argv.length !== 1 || !/^[0-9a-f]{40}$/.test(sha)) {
    say('usage: node scripts/gate-status.mjs <the commit\'s 40-character SHA>, as `git rev-parse HEAD` prints it')
    return 2
  }
  try {
    const newest = () => newestRun(sha, listIn(api(`actions/runs?head_sha=${sha}&per_page=100`), 'workflow_runs'))
    const run = newest()
    if (!run) {
      say(`gate-status: ${sha}: no run of ${WORKFLOW} yet; it starts on a push to gate/<name>, a few seconds after, and only where the commit holds that file`)
      return 3
    }
    const { code, lines } = judge(run, listIn(api(`actions/runs/${run.id}/jobs?per_page=100`), 'jobs'))
    say(`gate-status: ${sha}: run ${run.id}, try ${run.run_attempt}, by ${run.event}: ${run.html_url}`)
    const now = newest()
    const superseded = now?.id !== run.id || now.run_attempt !== run.run_attempt
    // The last line is the verdict, said only once the run is known to be the newest still.
    for (const line of superseded ? [...lines.slice(0, -1), 'superseded: a newer run or try of this commit began meanwhile: ask again'] : lines) say(line)
    return superseded ? 3 : code
  } catch (error) {
    const stderr = /** @type {{ stderr?: string }} */ (error).stderr
    say(`gate-status: ${sha}: no answer that can be read: ${(stderr || (error instanceof Error ? error.message : String(error))).trim().split('\n')[0]}`)
    return 2
  }
}

// Both paths are read through any link: compared as written, a call by a linked path would do nothing and exit 0, green.
if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) process.exitCode = main(process.argv.slice(2))
