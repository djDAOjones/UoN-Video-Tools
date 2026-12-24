// UVT-24: this tool's own, not the pack's. A few browser tests have stopped for no known cause on a busy Mac, a step
// that takes milliseconds open for seconds while the tests beside it ran on. This reporter only looks: it changes no
// test, limit or result, and does nothing while every step is quick. When a step has been open longer than LONG_MS it
// writes to the run's folder, outside the checkout, what else finished meanwhile, this run's browser processes (their
// numbers, state, load, memory, age and kind, no command line) and, on a Mac, a one-second `sample` of each process of
// the browser that test runs in. A sample pauses what it reads, so no other test's browser is sampled, one test is at a
// time, and the first few in a run alone; the log says when, for a stop that comes just after. It goes once the cause
// is found.
import { execFile } from 'node:child_process'
import { appendFileSync, mkdirSync, readFileSync } from 'node:fs'
import { loadavg } from 'node:os'
import { join } from 'node:path'
import { clearInterval, setInterval } from 'node:timers'
import { promisify } from 'node:util'

const run = promisify(execFile)

/** No step of 108 adaptation tests, at a load average of 120 to 210 on 2026-12-24, was open this long. */
const LONG_MS = 4_000
/** How often the open steps are looked at. */
const LOOK_MS = 500
/** How many tests a run samples, each once. */
const MOST_SAMPLED = 3

export default class Stuck {
  #open = new Map()
  #done = []
  #long = 0
  #sampled = new Set()
  #sampling = false
  #folder = join(process.env.A11Y_RUN_DIR, 'stuck') // playwright.config.ts refuses a run without one
  #timer = null

  onBegin() {
    this.#timer = setInterval(() => this.#look(), LOOK_MS)
    this.#timer.unref()
  }

  onStepBegin(test, result, step) {
    if (step.category === 'pw:api' || step.category === 'expect')
      this.#open.set(step, { test, result, at: Date.now(), told: false })
  }

  onStepEnd(test, _result, step) {
    if (this.#open.get(step)?.told)
      this.#note(`ended after ${step.duration} ms${step.error ? ', failed' : ''}: ${step.title} (${test.title})`)
    this.#open.delete(step)
  }

  onTestEnd(test, result) {
    for (const [step, open] of this.#open) if (open.result === result) this.#open.delete(step)
    this.#done.push({ at: Date.now(), took: result.duration, title: test.title })
  }

  onEnd() {
    clearInterval(this.#timer)
    if (this.#long > 0) console.log(`stuck: ${this.#long} step(s) open over ${LONG_MS} ms (UVT-24), kept in ${this.#folder}`)
  }

  // Looking must never fail a run, nor writing what was seen.
  #note(line) {
    try {
      mkdirSync(this.#folder, { recursive: true })
      appendFileSync(join(this.#folder, 'stuck.log'), `${new Date().toISOString()} ${line}\n`)
    } catch (error) {
      console.error(`stuck: ${error instanceof Error ? error.message : String(error)}`)
    }
  }

  #look() {
    try {
      // Every open step against one moment, so that nothing done here makes another look long.
      const now = Date.now()
      const long = [...this.#open].filter(([, open]) => !open.told && now - open.at >= LONG_MS)
      for (const [step, open] of long) {
        const age = now - open.at
        const worker = open.result.workerIndex
        open.told = true
        this.#long += 1
        const beside = this.#done.filter((d) => now - d.at < age).map((d) => `${d.title} ${d.took} ms`)
        this.#note(
          `#${this.#long} open ${age} ms: ${step.title} at line ${step.location?.line ?? '?'} (${open.test.title}, worker ${worker}); load ${loadavg()[0].toFixed(0)}; finished meanwhile: ${beside.join(', ') || 'none'}`,
        )
        if (this.#sampling || this.#sampled.has(open.result) || this.#sampled.size >= MOST_SAMPLED) continue
        this.#sampled.add(open.result)
        this.#sampling = true
        const number = this.#long
        void this.#sample(number, worker, step)
          .catch((error) => this.#note(`#${number} not sampled: ${String(error).split('\n')[0]}`))
          .finally(() => (this.#sampling = false))
      }
    } catch (error) {
      console.error(`stuck: ${error instanceof Error ? error.message : String(error)}`)
    }
  }

  async #sample(number, worker, step) {
    if (process.platform === 'win32') return
    const { stdout } = await run('ps', ['-axo', 'pid=,ppid=,stat=,%cpu=,rss=,etime=,command='], { maxBuffer: 1 << 26, timeout: 5_000 })
    const rows = stdout.split('\n').flatMap((line) => {
      const [, pid, parent, facts, command] = /^\s*(\d+)\s+(\d+)\s+(\S+\s+\S+\s+\S+\s+\S+)\s+(.*)$/.exec(line) ?? []
      return pid === undefined ? [] : [{ pid, parent, facts, command }]
    })
    // A process and everything it started.
    const family = (root) => {
      const own = new Set([root])
      for (let size = 0; size !== own.size; ) {
        size = own.size
        for (const { pid, parent } of rows) if (own.has(parent)) own.add(pid)
      }
      return own
    }
    // The program's own name, before its options: its folder may have a space in it.
    const isBrowser = ({ command }) => /headless_shell|chrom/i.test(command.split(' --')[0])
    const type = ({ command }) => /--type=([\w-]+)/.exec(command)?.[1] ?? 'browser'
    const ours = family(String(process.pid))
    // project.mjs writes each worker's process number as the worker opens its first state.
    let theirs = new Set()
    try {
      theirs = family(readFileSync(join(this.#folder, `worker-${worker}.pid`), 'utf8').trim())
    } catch {
      this.#note(`#${number}: worker ${worker}'s process is not known, so its browser is not sampled`)
    }
    mkdirSync(this.#folder, { recursive: true })
    const browsers = rows.filter((row) => ours.has(row.pid) && isBrowser(row))
    for (const row of browsers)
      appendFileSync(
        join(this.#folder, `${number}-processes.txt`),
        `${row.pid} ${row.parent} ${row.facts} ${type(row)}${theirs.has(row.pid) ? ' *' : ''}\n`,
      )
    if (process.platform !== 'darwin') return
    // The step may have ended while the processes were listed, and the worker's browser gone on to another test. A sample
    // once begun is let finish, a second: one killed might leave what it reads paused.
    if (!this.#open.has(step)) {
      this.#note(`#${number} ended before its browser could be sampled`)
      return
    }
    const stopped = browsers.filter((row) => theirs.has(row.pid))
    this.#note(`#${number} sampling ${stopped.length} process(es) of worker ${worker}'s browser`)
    await Promise.all(
      stopped.map((row) =>
        run('sample', [row.pid, '1', '10', '-mayDie', '-file', join(this.#folder, `${number}-${type(row)}-${row.pid}.txt`)], { timeout: 30_000 }).catch(
          (error) => this.#note(`#${number} no sample of ${row.pid}: ${error.message.split('\n')[0]}`),
        ),
      ),
    )
    this.#note(`#${number} sampled`)
  }
}
