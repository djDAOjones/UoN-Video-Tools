// UVT-58: this tool's own, not the pack's: how the page stands while a step of its test has stopped. A browser test here
// now and then stops for no known cause, on a Mac (UVT-24) and on GitHub's Linux (UVT-58). stuck.mjs, the reporter, sees
// each step of every test begin and end, a key's, a check's and a state's alike; when one has been open too long it
// leaves a file named for that test's worker, and only then is that worker's page asked anything. What the page does by
// itself, its last requests, keys, errors and navigations, is kept as Playwright tells of it, and nothing is asked for it.
// It only looks: no test waits for it, no key is held for it, and no limit, assertion or error is changed. The one thing it
// could do is wake a page that waits for any message at all; the log would show such a step end just after a look, and
// stuck.mjs prints the log on GitHub whether the run passed or not. It goes once the cause is found.
/* global document, requestAnimationFrame, matchMedia, navigator, performance, self */
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { clearInterval, setInterval } from 'node:timers'

// The gate's own runs alone have a folder: the extended tools open a state without one, and are not watched.
const RUN = process.env.A11Y_RUN_DIR
const WORKER = process.env.TEST_WORKER_INDEX
const FOLDER = RUN ? join(RUN, 'stuck') : null
/** How often the reporter's file is looked for. */
const CALL_MS = 500
/** How far apart two looks at one page are. */
const LOOK_MS = 3_000
const ANSWER_MS = 1_500
const EVENTS_KEPT = 24
/** What the page's own note of a key begins with, among its console's lines (project.mjs, `reached`). */
const MARK = 'stuck:'

const EVENTS = new WeakMap()
const clock = () => new Date().toISOString().slice(17, 23)
const firstLine = (cause) => String(cause).split('\n')[0]

// The page's requests, workers, keys and errors as Playwright tells of them, the last few kept: a request never answered,
// or a worker never started, is seen by its missing second line.
const listen = (page) => {
  const events = { name: '', last: [], open: new Map(), unanswered: 0 }
  EVENTS.set(page, events)
  const say = (what) => {
    events.last.push(`${clock()} ${what}`)
    if (events.last.length > EVENTS_KEPT) events.last.shift()
  }
  const named = (request) => `${request.resourceType()} ${request.url().split('/').pop().slice(0, 60)}`
  page.on('request', (request) => {
    events.open.set(request, named(request))
    say(`asked ${named(request)}`)
  })
  for (const [event, word] of [
    ['requestfinished', 'got'],
    ['requestfailed', 'failed'],
  ])
    page.on(event, (request) => {
      events.open.delete(request)
      say(`${word} ${named(request)}`)
    })
  page.on('worker', (worker) => {
    say('worker attached')
    worker.on('close', () => say('worker gone'))
  })
  page.on('framenavigated', () => say('navigated'))
  page.on('console', (message) => {
    const line = message.text()
    if (line.startsWith(MARK)) say(line.slice(MARK.length).trim())
    else if (message.type() === 'error') say(`the page's console: ${firstLine(line).slice(0, 120)}`)
  })
  page.on('pageerror', (error) => say(`the page's error: ${firstLine(error).slice(0, 120)}`))
  page.on('crash', () => say('crashed'))
}

const pageState = async (page) => {
  const events = EVENTS.get(page)
  const waiting = [...events.open.values()]
  const before = [...events.last]
  const asked = Date.now()
  const ask = (what) => {
    events.unanswered += 1
    return Promise.race([
      what()
        .finally(() => (events.unanswered -= 1))
        .then(
          (answer) => `${JSON.stringify(answer)} in ${Date.now() - asked} ms`,
          (cause) => `refused: ${firstLine(cause)}`,
        ),
      new Promise((resolve) => setTimeout(() => resolve(`no answer in ${ANSWER_MS} ms`), ANSWER_MS).unref()),
    ])
  }
  const [browser, answers, frame, locks, stored, ...workers] = await Promise.all([
    // Answered by the browser's own process, not the page's: the two are told apart.
    ask(async () => (await page.context().cookies()).length),
    ask(() =>
      page.evaluate(() => ({
        ready: document.readyState,
        shown: document.visibilityState,
        dark: matchMedia('(prefers-color-scheme: dark)').matches,
        ticked: [...document.querySelectorAll('input:checked')].map((box) => box.id),
        focus: document.activeElement?.id || document.activeElement?.tagName,
        age: Math.round(performance.now()),
      })),
    ),
    ask(() => page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => resolve('drawn'))))),
    ask(() =>
      page.evaluate(async () => {
        const { held, pending } = await navigator.locks.query()
        return { held: held.length, pending: pending.length }
      }),
    ),
    ask(() =>
      page.evaluate(async () => {
        const files = []
        for await (const name of (await navigator.storage.getDirectory()).keys()) files.push(name)
        return { files: files.length }
      }),
    ),
    // A stand-in's script has run once its handler is there; the real worker listens another way.
    ...page.workers().map((worker) => ask(() => worker.evaluate(() => ({ handler: typeof self.onmessage })))),
  ])
  return `the browser: ${browser}; the page: ${answers}; a frame: ${frame}; locks: ${locks}; storage: ${stored}; workers: ${workers.length === 0 ? 'none' : workers.join(', ')}; requests not answered: ${JSON.stringify(waiting)}; before: ${before.join(', ')}`
}

// stuck.mjs reads the threads of the stopped test's browser alone, found by its worker's process number.
let isSaid = false
const sayWorker = () => {
  if (isSaid) return
  isSaid = true
  try {
    mkdirSync(FOLDER, { recursive: true })
    writeFileSync(join(FOLDER, `worker-${WORKER}.pid`), String(process.pid))
  } catch {
    // Its browser is then not looked at.
  }
}

/**
 * Watch a page from here until it closes, through its state's setup and whatever its test does after. It returns at once
 * and asks the page nothing: looks begin only while the reporter says a step of this worker's test is open too long.
 * @param {import('@playwright/test').Page} page The page.
 * @param {string} name The state being opened in it.
 */
export const watch = (page, name) => {
  if (FOLDER === null) return
  if (EVENTS.has(page)) {
    EVENTS.get(page).name = name
    return
  }
  listen(page)
  EVENTS.get(page).name = name
  sayWorker()
  const call = join(FOLDER, `worker-${WORKER}.open`)
  let lookedAt = 0
  const look = async () => {
    try {
      if (Date.now() - lookedAt < LOOK_MS || !existsSync(call)) return
      lookedAt = Date.now()
      const step = readFileSync(call, 'utf8')
      // A page that has not answered the last look is not asked again: its questions would only pile up.
      const { unanswered, last } = EVENTS.get(page)
      const said =
        unanswered > 0
          ? `${unanswered} question(s) of an earlier look still not answered; before: ${last.slice(-4).join(', ')}`
          : await pageState(page)
      appendFileSync(
        join(FOLDER, 'pages.log'),
        `${new Date(lookedAt).toISOString()} worker ${WORKER}, ${step}, the page opened as ${EVENTS.get(page).name}: ${said}\n`,
      )
    } catch {
      // Looking never fails a test.
    }
  }
  const timer = setInterval(() => void look(), CALL_MS)
  timer.unref()
  page.once('close', () => clearInterval(timer))
}

/** Whether pages are watched; the page's own note of each key, in project.mjs, is made only then. */
export const isWatched = FOLDER !== null
