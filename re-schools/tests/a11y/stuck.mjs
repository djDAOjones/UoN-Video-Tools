// UVT-24: this tool's own, not the pack's. A few browser tests have stopped for no known cause on a busy Mac, a step
// that takes milliseconds open for seconds while the tests beside it ran on. This reporter only looks: it changes no
// test, limit or result, and does nothing while every step is quick. When a step has been open longer than LONG_MS it
// writes to the run's folder, outside the checkout, what else finished meanwhile, this run's browser processes (their
// numbers, state, load, memory, age and kind, no command line) and, on a Mac, a one-second `sample` of each; the first few times in a run, so a slow run is not slowed more. It goes once
// the cause is found.
import { execFile, execFileSync } from 'node:child_process'
import { appendFileSync, mkdirSync } from 'node:fs'
import { loadavg } from 'node:os'
import { join } from 'node:path'
import { clearInterval, setInterval } from 'node:timers'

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
      for (const [step, open] of this.#open) {
        const age = Date.now() - open.at
        if (open.told || age < LONG_MS) continue
        open.told = true
        this.#long += 1
        const beside = this.#done.filter((d) => Date.now() - d.at < age).map((d) => `${d.title} ${d.took} ms`)
        this.#note(
          `#${this.#long} open ${age} ms: ${step.title} at line ${step.location?.line ?? '?'} (${open.test.title}, worker ${open.result.workerIndex}); load ${loadavg()[0].toFixed(0)}; finished meanwhile: ${beside.join(', ') || 'none'}`,
        )
        if (this.#sampled.has(open.result) || this.#sampled.size >= MOST_SAMPLED) continue
        this.#sampled.add(open.result)
        this.#sample(this.#long)
      }
    } catch (error) {
      console.error(`stuck: ${error instanceof Error ? error.message : String(error)}`)
    }
  }

  #sample(number) {
    if (process.platform === 'win32') return
    const rows = execFileSync('ps', ['-axo', 'pid=,ppid=,stat=,%cpu=,rss=,etime=,command='], { encoding: 'utf8', maxBuffer: 1 << 26, timeout: 5_000 })
      .split('\n')
      .map((line) => line.trim().split(/\s+/))
    // This run's own processes: this one, its workers, their browsers and the browsers' parts.
    const own = new Set([String(process.pid)])
    for (let size = 0; size !== own.size; ) {
      size = own.size
      for (const [pid, parent] of rows) if (own.has(parent)) own.add(pid)
    }
    const browsers = rows.filter(([pid, , , , , , command]) => own.has(pid) && /headless_shell|chrom/i.test(command ?? ''))
    mkdirSync(this.#folder, { recursive: true })
    for (const row of browsers) {
      const type = row.find((word) => word.startsWith('--type=')) ?? '--type=browser'
      appendFileSync(join(this.#folder, `${number}-processes.txt`), `${row.slice(0, 6).join(' ')} ${type}\n`)
      if (process.platform !== 'darwin') continue
      const file = join(this.#folder, `${number}-${type.slice('--type='.length)}-${row[0]}.txt`)
      execFile('sample', [row[0], '1', '10', '-mayDie', '-file', file], (error) => {
        if (error) this.#note(`no sample of ${row[0]}: ${error.message.split('\n')[0]}`)
      })
    }
  }
}
