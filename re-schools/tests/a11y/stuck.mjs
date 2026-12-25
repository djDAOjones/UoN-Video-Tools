// UVT-24, put back by UVT-58: this tool's own, not the pack's. A few browser tests have stopped for no known cause, on a
// busy Mac and on GitHub's Linux, a step that takes milliseconds open for seconds while the tests beside it ran on. This
// reporter only looks: it changes no test, limit or result, and does nothing while every step is quick. It writes to the
// run's folder, outside the checkout:
// - When a step has been open longer than ASK_MS, a file named for that test's worker, taken away as the step ends; while
//   it is there, looks.mjs asks that worker's page how it stands, through a state's setup, a function's keys and its check.
// - When one has been open longer than LONG_MS, what else finished meanwhile, how long each of the test's last steps took,
//   this run's browser processes (their numbers, state, load, memory, age and kind, no command line), and what the
//   threads of the browser that test runs in are at. On a Mac that is a one-second `sample` of each process, which pauses
//   what it reads, so no other test's browser is sampled, one test is at a time, and the first few in a run alone. On
//   Linux it is each thread's state, the kernel's word for what it waits in, the processor time it took in a second and
//   the calls it waits in (stacks.mjs), read from /proc, which pauses nothing. What a thread that is running is at cannot
//   be had there: that would need a debugger, which the runner does not have.
// GitHub keeps nothing of a run but its log, so there what was seen is printed as the run ends, whether it passed or not.
// It goes once the cause is found.
import { execFile } from 'node:child_process'
import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { loadavg } from 'node:os'
import { basename, join } from 'node:path'
import { clearInterval, setInterval } from 'node:timers'
import { setTimeout as pause } from 'node:timers/promises'
import { promisify } from 'node:util'

import { callsOf, writeStacks } from './stacks.mjs'

const run = promisify(execFile)

/** A page is asked how it stands from here, so that its answers come inside the shortest wait of a state's steps, 5 s. */
const ASK_MS = 2_500
/** No step of 108 adaptation tests, at a load average of 120 to 210 on 2026-12-24, was open this long. */
const LONG_MS = 4_000
/** How often the open steps are looked at. */
const LOOK_MS = 500
/** How many tests a run samples, each once: few on a Mac, where a sample pauses what it reads. */
const MOST_SAMPLED = process.platform === 'darwin' ? 3 : 20
/** How many of a test's last steps are kept, and how much of each file GitHub's log is given. */
const STEPS_KEPT = 30
const PRINTED = 120_000
/** The kernel counts a thread's processor time in hundredths of a second. */
const TICK_MS = 10

/** What has been done yet about an open step: its page asked, its line written, its browser's threads read. */
const UNSEEN = { asked: false, told: false, read: false, number: 0 }

const isLook = (step) => step.location !== undefined && basename(step.location.file) === 'looks.mjs'

export default class Stuck {
  #open = new Map()
  #last = new Map()
  #steps = new WeakMap()
  #done = []
  #asked = 0
  #long = 0
  #sampled = new Set()
  #sampling = false
  #stacks = []
  #folder = join(process.env.A11Y_RUN_DIR, 'stuck') // playwright.config.ts refuses a run without one
  #timer = null

  onBegin() {
    this.#timer = setInterval(() => this.#look(), LOOK_MS)
    this.#timer.unref()
  }

  onTestBegin(test, result) {
    this.#last.set(result, { test, at: Date.now(), what: 'its start' })
  }

  onStepBegin(test, result, step) {
    // The looks' own questions are no step of the test's.
    if (isLook(step)) return
    this.#heard(test, result, `"${step.title}" began`)
    if (step.category !== 'pw:api' && step.category !== 'expect') return
    this.#open.set(step, { test, result, at: Date.now(), ...UNSEEN })
  }

  onStepEnd(test, result, step) {
    if (isLook(step)) return
    this.#heard(test, result, `"${step.title}"`)
    if (!this.#open.has(step)) return
    this.#close(step, step.duration, step.error !== undefined)
    this.#keep(result, `${step.title} ${step.duration} ms`)
  }

  onTestEnd(test, result) {
    this.#last.delete(result)
    for (const [step, open] of this.#open) if (open.result === result) this.#close(step, Date.now() - open.at, true)
    this.#done.push({ at: Date.now(), took: result.duration, title: test.title })
  }

  // Playwright tells a reporter nothing of a call that only reads, `isChecked`, `isVisible`, `textContent`, and the stop
  // UVT-58 is for was in one. So a test with no step open, and none begun or ended since, is taken to be in such a call.
  #heard(test, result, what) {
    const now = Date.now()
    for (const [step, open] of this.#open)
      if (step.isUntold && open.result === result) {
        this.#close(step, now - open.at, false, `, met by ${what}`)
        this.#keep(result, `(untold) ${now - open.at} ms`)
      }
    this.#last.set(result, { test, at: now, what })
  }

  #keep(result, line) {
    const steps = this.#steps.get(result) ?? []
    steps.push(line)
    if (steps.length > STEPS_KEPT) steps.shift()
    this.#steps.set(result, steps)
  }

  #close(step, took, isFailed, by = '') {
    const open = this.#open.get(step)
    this.#open.delete(step)
    if (open.told) this.#note(`ended after ${took} ms${isFailed ? ', failed' : ''}${by}: ${step.title} (${open.test.title})`)
    if (open.asked) this.#unask(open.result)
  }

  async onEnd() {
    clearInterval(this.#timer)
    if (this.#asked === 0) return
    if (this.#stacks.length > 0)
      await writeStacks(join(this.#folder, 'stacks.txt'), this.#stacks).catch((error) => this.#note(`the stacks not written: ${String(error)}`))
    // Said whenever a page was asked anything, so that no step a look may have woken goes unseen.
    console.log(`stuck: ${this.#long} step(s) open over ${LONG_MS} ms, ${this.#asked} over ${ASK_MS} ms (UVT-58), kept in ${this.#folder}`)
    if (process.env.GITHUB_ACTIONS === 'true') this.#print()
  }

  #print() {
    try {
      for (const name of readdirSync(this.#folder).filter((file) => /\.(log|txt)$/.test(file)).sort()) {
        const all = readFileSync(join(this.#folder, name), 'utf8')
        console.log(`---- stuck/${name}${all.length > PRINTED ? `, its last ${PRINTED} characters of ${all.length}` : ''}\n${all.slice(-PRINTED)}`)
      }
    } catch (error) {
      console.error(`stuck: ${error instanceof Error ? error.message : String(error)}`)
    }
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

  #call(result) {
    return join(this.#folder, `worker-${result.workerIndex}.open`)
  }

  #unask(result) {
    if ([...this.#open.values()].some((open) => open.asked && open.result === result)) return
    try {
      rmSync(this.#call(result), { force: true })
    } catch (error) {
      console.error(`stuck: ${error instanceof Error ? error.message : String(error)}`)
    }
  }

  #look() {
    try {
      // Every open step against one moment, so that nothing done here makes another look long.
      const now = Date.now()
      const busy = new Set([...this.#open.values()].map((open) => open.result))
      for (const [result, { test, at, what }] of this.#last)
        if (!busy.has(result) && now - at >= ASK_MS)
          this.#open.set({ title: `a call reporters are not told of, or none, after ${what}`, isUntold: true }, { test, result, at, ...UNSEEN })
      const all = [...this.#open]
      for (const [step, open] of all)
        if (!open.asked && now - open.at >= ASK_MS) {
          open.asked = true
          this.#asked += 1
          mkdirSync(this.#folder, { recursive: true })
          writeFileSync(this.#call(open.result), `"${step.title}" of ${open.test.title}`)
        }
      for (const [step, open] of all.filter(([, one]) => !one.told && now - one.at >= LONG_MS)) {
        const age = now - open.at
        const worker = open.result.workerIndex
        open.told = true
        this.#long += 1
        const beside = this.#done.filter((d) => now - d.at < age).map((d) => `${d.title} ${d.took} ms`)
        this.#note(
          `#${this.#long} open ${age} ms: ${step.title} at line ${step.location?.line ?? '?'} (${open.test.title}, worker ${worker}); load ${loadavg()[0].toFixed(0)}; its steps before: ${this.#steps.get(open.result)?.join(', ') ?? 'none'}; finished meanwhile: ${beside.join(', ') || 'none'}`,
        )
        open.number = this.#long
      }
      // One at a time; a stop met while another is read is read at a later look, if it is still open.
      for (const [step, open] of all) {
        if (this.#sampling) break
        if (!open.told || open.read || this.#sampled.has(open.result) || this.#sampled.size >= MOST_SAMPLED) continue
        open.read = true
        this.#sampled.add(open.result)
        this.#sampling = true
        void this.#sample(open.number, open.result.workerIndex, step)
          .catch((error) => this.#note(`#${open.number} not sampled: ${String(error).split('\n')[0]}`))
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
    // looks.mjs writes each worker's process number as the worker opens its first state.
    let theirs = new Set()
    try {
      theirs = family(readFileSync(join(this.#folder, `worker-${worker}.pid`), 'utf8').trim())
    } catch {
      this.#note(`#${number}: worker ${worker}'s process is not known, so its browser is not sampled`)
    }
    const browsers = rows.filter((row) => ours.has(row.pid) && isBrowser(row))
    for (const row of browsers)
      appendFileSync(
        join(this.#folder, `${number}-processes.txt`),
        `${row.pid} ${row.parent} ${row.facts} ${type(row)}${theirs.has(row.pid) ? ' *' : ''}\n`,
      )
    // The step may have ended while the processes were listed, and the worker's browser gone on to another test. A sample
    // once begun is let finish, a second: one killed might leave what it reads paused.
    if (!this.#open.has(step)) {
      this.#note(`#${number} ended before its browser could be sampled`)
      return
    }
    const stopped = browsers.filter((row) => theirs.has(row.pid))
    if (process.platform === 'linux') {
      await this.#threads(number, stopped.map((row) => ({ pid: row.pid, type: type(row) })))
      return
    }
    if (process.platform !== 'darwin') return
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

  // Linux: what each thread of the stopped test's browser is at, and which of them took processor time in a second.
  async #threads(number, processes) {
    const read = (file) => {
      try {
        return readFileSync(file, 'utf8').trim()
      } catch {
        return ''
      }
    }
    const at = () => {
      const threads = new Map()
      for (const { pid, type } of processes) {
        const tasks = `/proc/${pid}/task`
        for (const tid of existsSync(tasks) ? readdirSync(tasks) : []) {
          // "tid (name) state parent ...", the name of any characters, its user and system times the 14th and 15th.
          const stat = read(join(tasks, tid, 'stat'))
          const rest = stat.slice(stat.lastIndexOf(')') + 2).split(' ')
          threads.set(`${pid}/${tid}`, {
            who: `${type} ${pid} ${tid === pid ? 'main' : tid} ${read(join(tasks, tid, 'comm'))}`,
            state: rest[0],
            waits: read(join(tasks, tid, 'wchan')) || '-',
            took: (Number(rest[11]) + Number(rest[12])) * TICK_MS,
          })
        }
      }
      return threads
    }
    const before = at()
    for (const { pid, type } of processes)
      if (type === 'renderer' || type === 'gpu-process')
        for (const [id, { who }] of before)
          if (id.startsWith(`${pid}/`)) {
            const stack = callsOf(pid, id.slice(pid.length + 1))
            if (stack !== null && stack.calls.length > 0) this.#stacks.push({ who: `#${number} ${who}`, ...stack })
          }
    await pause(1_000)
    const lines = [...at()].map(([id, now]) => `${now.who}: ${now.state} ${now.waits}, ${now.took - (before.get(id)?.took ?? 0)} ms of the last 1000, ${now.took} ms in all`)
    writeFileSync(join(this.#folder, `${number}-threads.txt`), `${lines.join('\n')}\n`)
    this.#note(`#${number} the threads of ${processes.length} process(es) read`)
  }
}
