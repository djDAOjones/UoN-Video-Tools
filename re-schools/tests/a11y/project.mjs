// The RE in Schools Video Tool's declarations for the accessibility gate (UVT-13), after Name Graphics' (VNG-15) and the
// Finisher's file states (VH-249): the page served as GitHub Pages serves the preview, a fresh build with the
// repository's placeholders held in memory at the Pages base path (scripts/serve-a11y.mjs), every state in the light
// scheme and the dark, each proving the scheme it is drawn in; the reviewed ARIA snapshots; what the adaptations must
// keep; the keyboard functions; a journey for each applicable row a journey method checks. Features live in
// project/a11y/coverage.json, with their evidence.
//
// The recording. The pack's browser, Playwright's Chromium headless shell, plays no H.264 or AAC and makes no H.264,
// and the gate runs with no ffmpeg (CI installs with --ignore-scripts), so the test recording is made in that browser
// at run time: six seconds of 640 × 360 picture at 25 frames a second, VP9, with a 440 Hz tone in Opus, put in an MP4
// by the installed Mediabunny's own bundle (WebCodecs, its MP4 muxer), into the system's temporary folder, never the
// checkout. It is chosen through the real file input (setInputFiles, or the file chooser a key or a tap opens), and
// the first thing a state with a recording waits for is the page's own reading of it: "0:06.0 long · 640 × 360".
//
// The video's making. The page starts its render worker (src/workers/render.worker.ts) as assets/render.worker-*.js;
// the real one runs in the states that need its answer, and in this browser it refuses the H.264 encode, the
// render-refused state. Two labelled stand-ins answer that request where the state needs another answer: HELD, which
// reports a share and never finishes (working, cancelled), and FINISHING, which hands back the chosen recording's
// own bytes as the finished video (done, question). So the finished states measure the page around a video, never the
// encode; the real encode-to-download is the owner's own trial in Chrome (UVT-12). STEPPING reports a share every
// 200 ms, for the progress journey.
//
// Not declared, with the reason (the journeys below cover what they can of each):
// - The browser that cannot make videos (no VideoEncoder or OffscreenCanvas): every engine the pack runs has both.
// - Loading the tool's pictures and music, reading a recording and the illustration loading: transient, each ends on
//   its own within a second; the assets that failed are declared.
// - One illustration that failed while the others loaded: the same blocked line as the assets failed, by its words.
// - A recording dragged over the drop zone: the file must come from the operating system; Playwright drags only within
//   the page, and synthetic drag events are not real input. The drop's alternative, the chooser, is in every state.
// - A preview playing: it plays for a few seconds and stops on its own; the play button's "Stop" is a reviewed
//   interaction snapshot.
/* global document, window, requestAnimationFrame, localStorage, matchMedia, getComputedStyle, MutationObserver, OffscreenCanvas, OfflineAudioContext, Blob, btoa, navigator, performance, Storage, self */
import { Buffer } from 'node:buffer'
import { appendFileSync, existsSync, linkSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { clearInterval, setInterval } from 'node:timers'

// The gate's own port, or the run's A11Y_PORT, which the runner hands to every child: two checkouts on one machine
// can then run their gates at once (UVT-24).
const PORT = Number(process.env.A11Y_PORT || 4182)
// The Pages base path, as the deploy workflow derives it; serve-a11y.mjs reads the same.
const base = process.env.BASE_PATH || '/UoN-Video-Tools/re-schools/'
const ORIGIN = `http://127.0.0.1:${PORT}`

// ---- The recording --------------------------------------------------------------------------------------------------

const FIXTURE = { seconds: 6, width: 640, height: 360, fps: 25 }
// Named for what it holds, so a change to the recording is a new file, never an old one read again.
const FIXTURE_FILE = join(
  tmpdir(),
  'uon-video-tools-a11y',
  `re-schools-vp9-opus-${FIXTURE.width}x${FIXTURE.height}-${FIXTURE.seconds}s-${FIXTURE.fps}fps.mp4`,
)
const require = createRequire(import.meta.url)
// Mediabunny's own browser bundle, from the one install: the module the page's worker is built from.
const mediabunny = () =>
  readFileSync(
    require.resolve('mediabunny').replace(/dist[\\/].*$/, 'dist/bundles/mediabunny.min.mjs'),
    'utf8',
  )

// In the browser: the recording made by WebCodecs and muxed by Mediabunny, handed back as base64.
async function make({ src, seconds, width, height, fps }) {
  const M = await import(URL.createObjectURL(new Blob([src], { type: 'text/javascript' })))
  const canvas = new OffscreenCanvas(width, height),
    g = canvas.getContext('2d')
  const target = new M.BufferTarget()
  const output = new M.Output({ format: new M.Mp4OutputFormat({ fastStart: 'in-memory' }), target })
  const video = new M.CanvasSource(canvas, { codec: 'vp9', bitrate: 400_000, keyFrameInterval: 1 })
  output.addVideoTrack(video, { frameRate: fps })
  const audio = new M.AudioBufferSource({ codec: 'opus', bitrate: 64_000 })
  output.addAudioTrack(audio)
  await output.start()
  for (let i = 0; i < seconds * fps; i++) {
    g.fillStyle = `hsl(${(i * 3) % 360} 50% 35%)`
    g.fillRect(0, 0, width, height)
    g.fillStyle = '#fff'
    g.font = '48px sans-serif'
    g.fillText(`${(i / fps).toFixed(2)} s`, 40, 200)
    await video.add(i / fps, 1 / fps)
  }
  const tone = new OfflineAudioContext(2, 48_000 * seconds, 48_000)
  const osc = tone.createOscillator(),
    gain = tone.createGain()
  osc.frequency.value = 440
  gain.gain.value = 0.2
  osc.connect(gain).connect(tone.destination)
  osc.start()
  await audio.add(await tone.startRendering())
  await output.finalize()
  const bytes = new Uint8Array(target.buffer)
  let s = ''
  for (let i = 0; i < bytes.length; i += 0x8000)
    s += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(s)
}

// The recording's file, made on this page the first time and kept in the temporary folder; written beside its name
// and linked to it, so a run stopped part-way leaves no half file under it, and of several workers that make it at
// once the first to finish names it and the rest leave it be (UVT-24): Chromium refuses to read a chosen file that
// has changed on disk since, so a recording another test has chosen is never replaced.
async function recording(page) {
  if (existsSync(FIXTURE_FILE)) return FIXTURE_FILE
  const b64 = await page.evaluate(make, { src: mediabunny(), ...FIXTURE })
  mkdirSync(join(FIXTURE_FILE, '..'), { recursive: true })
  const part = `${FIXTURE_FILE}.${process.pid}.part`
  writeFileSync(part, Buffer.from(b64, 'base64'))
  try {
    linkSync(part, FIXTURE_FILE)
  } catch (error) {
    if (error.code !== 'EEXIST') throw error
  } finally {
    rmSync(part, { force: true })
  }
  return FIXTURE_FILE
}

// A file that is no video, as a mistaken choice arrives: named and typed as an MP4.
const NOT_A_VIDEO = {
  name: 'not-a-video.mp4',
  mimeType: 'video/mp4',
  buffer: Buffer.from('This file is text, not a video.\n'),
}
const FACTS = new RegExp(`0:0${FIXTURE.seconds}\\.0 long · ${FIXTURE.width} × ${FIXTURE.height}`)
// The page's own reading of the recording: its length and frame as made.
const readIn = (page) => page.locator('.facts', { hasText: FACTS }).waitFor({ timeout: 15_000 })
// The recording chosen through the real file input.
async function choose(page) {
  await page.locator('input[type=file]').setInputFiles(await recording(page))
  await readIn(page)
}
// The recording chosen again over one already chosen. Chromium fires no change when the input is handed the file it
// already holds, where the user's click on the drop zone clears it first (Carbon), so it is cleared here first too.
async function chooseAgain(page) {
  const input = page.locator('input[type=file]')
  await input.setInputFiles([])
  await input.setInputFiles(await recording(page))
}
const TITLE = 'Studying Nonreligion'
// The page's heading as VoiceOver says it, role first (Name Graphics' runs, 2026-11-30, both engines).
const VO_HEADING = 'heading level 1 RE in Schools Video Tool'
const SUBTITLE = 'An interview'

// ---- The render worker's stand-ins ----------------------------------------------------------------------------------

const HELD = "self.onmessage = () => self.postMessage({ type: 'progress', share: 0.42 });"
const FINISHING = `self.onmessage = async (event) => {
  const buffer = await event.data.recording.arrayBuffer();
  self.postMessage({ type: 'done', outcome: { buffer, seconds: ${FIXTURE.seconds}, width: ${FIXTURE.width}, height: ${FIXTURE.height} } }, [buffer]);
};`
const STEPPING =
  "self.onmessage = () => { let share = 0; setInterval(() => { share = Math.min(0.95, share + 0.05); self.postMessage({ type: 'progress', share }); }, 200); };"
// The pages a state's steps left a route on. The next state opened in the same page clears it and loads the page
// again (the sampler opens every declared state in one page and then walks it; a journey may open several states); a
// page the gate opens for one state has none (UVT-13 step 3).
const ROUTED = new WeakSet()
// The page's request for its worker answered by a stand-in, labelled as one in each state that uses it.
const standIn = (page, body) => {
  ROUTED.add(page)
  return page.route('**/assets/render.worker-*.js', (route) =>
    route.fulfill({ contentType: 'text/javascript', body }),
  )
}
// The tool's own pictures and music refused by the server.
const blockMedia = (page) => {
  ROUTED.add(page)
  return page.route('**/media/**', (route) => route.abort())
}
// The download each page's Save started, if any.
const SAVED = new WeakMap()
const create = (page) => page.getByRole('button', { name: /^Create (the video|it again)$/ }).click()

// ---- The scheme -----------------------------------------------------------------------------------------------------

// WCAG's contrast ratio of two computed colours; an unreadable or translucent colour gives 0, a failure.
const ratio = (fg, bg) => {
  const parse = (c) => {
    const m = /^rgba?\(([^)]+)\)$/.exec(c)
    const v = m
      ? m[1]
          .split(/[ ,/]+/)
          .filter(Boolean)
          .map(Number)
      : []
    return v.length >= 3 && (v[3] ?? 1) === 1 ? v.slice(0, 3) : null
  }
  const lum = (c) =>
    c
      .map((v) => {
        v /= 255
        return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
      })
      .reduce((a, v, i) => a + v * [0.2126, 0.7152, 0.0722][i], 0)
  const [a, b] = [parse(fg), parse(bg)]
  if (!a || !b) return 0
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p)
  return (x + 0.05) / (y + 0.05)
}

// Each state opens the page in one colour scheme, as the system asks for it, and proves the page is drawn in that
// scheme before anything is measured, as Name Graphics' do: the page matches the scheme's media query, and its ground
// is lighter than its text in light and darker in dark (shared/brand/uon/tokens.css); with colours forced, the
// browser's own system colours stand as the proof.
const scheme = async (page, colorScheme) => {
  await page.emulateMedia({ colorScheme })
  await page.waitForFunction(
    (s) => matchMedia(`(prefers-color-scheme: ${s})`).matches,
    colorScheme,
    { timeout: 5_000 },
  )
  const { color, ground, forced, system } = await page.evaluate(() => {
    const body = getComputedStyle(document.body)
    const forced = matchMedia('(forced-colors: active)').matches
    let system = null
    if (forced) {
      const probe = document.createElement('div')
      probe.style.setProperty('color', 'CanvasText', 'important')
      probe.style.setProperty('background-color', 'Canvas', 'important')
      document.body.append(probe)
      const c = getComputedStyle(probe)
      system = { text: c.color, canvas: c.backgroundColor }
      probe.remove()
    }
    return { color: body.color, ground: body.backgroundColor, forced, system }
  })
  const luminance = (c) =>
    (
      /^rgba?\(([^)]+)\)$/
        .exec(c)?.[1]
        .split(/[ ,/]+/)
        .slice(0, 3)
        .map(Number) ?? []
    ).reduce((a, v, i) => a + v * [0.2126, 0.7152, 0.0722][i], 0)
  const drawn =
    luminance(ground) > luminance(color) === (colorScheme === 'light') ||
    (forced && color === system?.text && ground === system?.canvas)
  if (ratio(color, ground) === 0 || !drawn)
    throw new Error(
      `the page is not drawn in the ${colorScheme} scheme${forced ? ` nor in the forced system colours, ${system?.text} on ${system?.canvas}` : ''}: text ${color} on ${ground}`,
    )
}

// Each state opens as a first visit: the page keeps its choices in this browser (src/ui/settings.ts), so a check that
// reopens a state in the same page after changing one would otherwise find it changed. A page with choices kept has
// them cleared and is loaded again, and one with a route or a listener another state's steps left has it removed. A
// first visit keeps the choices it starts from as soon as it opens, so a page keeping just those is one already and is
// not loaded twice (UVT-24): what a first visit keeps is read once in each worker, from a page cleared and loaded again
// in a browser context no state has been opened in, where no earlier choice can be saved late.
let FIRST_KEPT = null
const OPENED = new WeakSet()
const kept = (page) => page.evaluate(() => JSON.stringify(Object.entries(localStorage).sort()))
const firstVisit = async (page) => {
  page.removeAllListeners('filechooser')
  page.removeAllListeners('download')
  SAVED.delete(page)
  if (ROUTED.has(page)) {
    ROUTED.delete(page)
    await page.unrouteAll({ behavior: 'ignoreErrors' })
    await page.reload()
  }
  const isNew = !OPENED.has(page.context())
  OPENED.add(page.context())
  const now = await kept(page)
  if (now === '[]' || now === FIRST_KEPT) return
  // A page still drawing itself could save the choices it opened with after they are cleared, and the page loaded again
  // would start from them, so the page left behind saves nothing more; the one loaded again is a new document, and does.
  await page.evaluate(() => {
    localStorage.clear()
    Storage.prototype.setItem = () => undefined
  })
  await page.reload()
  if (!isNew || FIRST_KEPT !== null) return
  const first = await kept(page)
  if (first !== '[]') FIRST_KEPT = first
}

// A state's steps leave focus in the field they typed in: the start of sequential focus is put back at the top of the
// page, where a keyboard user opening the state begins and the pack's Tab walk of the whole state starts. Where focus
// itself is the finding, a journey reaches it by the user's own keys (reading-and-focus-order, make-and-keep).
const reached = async (page) => {
  await page.evaluate(() => {
    const body = document.body
    body.tabIndex = -1
    body.focus()
    body.removeAttribute('tabindex')
  })
}

// ---- Shared probes --------------------------------------------------------------------------------------------------

const text = async (page, selector) =>
  ((await page.locator(selector).first().textContent()) ?? '').trim()
const status = (page) => text(page, 'p[role=status]')

// ---- The states -----------------------------------------------------------------------------------------------------

// While a state's steps take long, how the page then stands is written to the run's folder, beside what stuck.mjs keeps:
// whether it answers and draws, and what a job waits on before its worker starts, the storage and its locks
// (src/ui/use-render-job.ts), so a page that has stopped is told from one that is slow (UVT-24). It only asks: the steps
// never wait for it, and what they throw is theirs alone. The first look and its answers come inside the shortest wait
// here, 5 s.
const LOOK_MS = 3_000
const ANSWER_MS = 1_500
const EVENTS_KEPT = 16
const EVENTS = new WeakMap()
// The page's requests and workers as Playwright tells of them, the last few kept: a request never answered, or a worker
// never started, is seen by its missing second line.
const listen = (page) => {
  const events = { last: [], open: new Map(), unanswered: 0 }
  EVENTS.set(page, events)
  const say = (what) => {
    events.last.push(`${new Date().toISOString().slice(17, 23)} ${what}`)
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
  page.on('crash', () => say('crashed'))
}
const pageState = async (page) => {
  const events = EVENTS.get(page)
  const { last, open } = events
  const waiting = [...open.values()]
  const before = [...last]
  const asked = Date.now()
  const ask = (what) => {
    events.unanswered += 1
    return Promise.race([
      what()
        .finally(() => (events.unanswered -= 1))
        .then(
          (answer) => `${JSON.stringify(answer)} in ${Date.now() - asked} ms`,
          (cause) => `refused: ${String(cause).split('\n')[0]}`,
        ),
      new Promise((resolve) => setTimeout(() => resolve(`no answer in ${ANSWER_MS} ms`), ANSWER_MS).unref()),
    ])
  }
  const [answers, frame, locks, stored, ...workers] = await Promise.all([
    ask(() =>
      page.evaluate(() => ({
        ready: document.readyState,
        shown: document.visibilityState,
        dark: matchMedia('(prefers-color-scheme: dark)').matches,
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
  return `the page: ${answers}; a frame: ${frame}; locks: ${locks}; storage: ${stored}; workers: ${workers.length === 0 ? 'none' : workers.join(', ')}; requests not answered: ${JSON.stringify(waiting)}; before: ${before.join(', ')}`
}
// stuck.mjs samples the browser of the test that stopped alone, found by its worker's process number.
let isSaid = false
const sayWorker = (run) => {
  if (isSaid) return
  isSaid = true
  try {
    mkdirSync(join(run, 'stuck'), { recursive: true })
    writeFileSync(join(run, 'stuck', `worker-${process.env.TEST_WORKER_INDEX}.pid`), String(process.pid))
  } catch {
    // Its browser is then not sampled.
  }
}
const watched = async (page, name, steps) => {
  // The gate's own runs alone have a folder: the extended tools open a state without one, and are not watched.
  const run = process.env.A11Y_RUN_DIR
  if (!run) return steps()
  if (!EVENTS.has(page)) listen(page)
  sayWorker(run)
  const began = Date.now()
  const look = async () => {
    try {
      const at = Date.now() - began
      // A page that has not answered the last look is not asked again: its questions would only pile up.
      const { unanswered } = EVENTS.get(page)
      const said = unanswered > 0 ? `${unanswered} question(s) of an earlier look still not answered` : await pageState(page)
      appendFileSync(
        join(run, 'stuck', 'pages.log'),
        `${new Date().toISOString()} ${name}, worker ${process.env.TEST_WORKER_INDEX}, its steps ${at} ms in: ${said}\n`,
      )
    } catch {
      // Looking never fails a test.
    }
  }
  const timer = setInterval(() => void look(), LOOK_MS)
  timer.unref()
  try {
    await steps()
  } finally {
    clearInterval(timer)
  }
}

// Each state's own steps after the scheme; the scheme's name is the state's suffix.
const STEPS = {
  // The first visit: nothing chosen, the card's title empty and so its field refused. The file chooser a key or a tap
  // opens is answered with the recording, as a person picks it.
  empty: async (page) => {
    const file = await recording(page)
    page.on('filechooser', (chooser) => chooser.setFiles(file))
  },
  // A recording read and a title typed: Create is offered.
  read: async (page) => {
    await choose(page)
    await page.locator('#card-title').fill(TITLE)
    await page.locator('#card-subtitle').fill(SUBTITLE)
  },
  // A file chosen that is no video.
  unreadable: async (page) => {
    await page.locator('input[type=file]').setInputFiles(NOT_A_VIDEO)
    await page.getByText('This recording cannot be used.', { exact: true }).waitFor({ timeout: 10_000 })
  },
  // The trim refused, an end before the start, and the card refused, a title too long for it.
  refused: async (page) => {
    await STEPS.read(page)
    await page.locator('#trim-start').fill('0:04')
    await page.locator('#trim-end').fill('0:02')
    await page
      .locator('#card-title')
      .fill('Studying Nonreligion and Worldviews in Schools Across the Country and Beyond')
    await page.getByText('The end must come after the start.').first().waitFor({ timeout: 5_000 })
  },
  // The real worker's refusal: this browser makes no H.264.
  'render-refused': async (page) => {
    await STEPS.read(page)
    await create(page)
    await page.getByText('The video could not be made.').first().waitFor({ timeout: 20_000 })
  },
  // Working, by the HELD stand-in.
  working: async (page) => {
    await standIn(page, HELD)
    await STEPS.read(page)
    await create(page)
    await page.getByRole('button', { name: 'Cancel', exact: true }).waitFor({ timeout: 10_000 })
    await page.getByText('42% · keep this tab open and in front').waitFor({ timeout: 10_000 })
  },
  // Cancelled, from working.
  cancelled: async (page) => {
    await STEPS.working(page)
    await page.getByRole('button', { name: 'Cancel', exact: true }).click()
    await page
      .getByText('Cancelled. No video was made.', { exact: true })
      .last()
      .waitFor({ timeout: 5_000 })
  },
  // Finished, by the FINISHING stand-in: the video ready to check and save.
  done: async (page) => {
    await standIn(page, FINISHING)
    await STEPS.read(page)
    await create(page)
    await page.getByText('The video is ready.', { exact: true }).waitFor({ timeout: 15_000 })
    page.on('download', (download) => SAVED.set(page, download))
  },
  // Finished, then changed and Create pressed again before saving: the page asks first.
  question: async (page) => {
    await STEPS.done(page)
    await page.locator('#card-subtitle').fill('An interview, part 2')
    await page
      .getByText('This video was made before your latest changes.', { exact: true })
      .waitFor({ timeout: 5_000 })
    await create(page)
    await page.getByRole('button', { name: 'Keep it', exact: true }).waitFor({ timeout: 5_000 })
  },
  // The tool's own pictures and music refused by the server.
  'assets-failed': async (page) => {
    await blockMedia(page)
    await page.reload()
    await page
      .getByText(/did not load/)
      .first()
      .waitFor({ timeout: 10_000 })
  },
}

// ---- The reviewed ARIA snapshots ------------------------------------------------------------------------------------

// Captured from the build `npm run a11y` serves, in the pack's browser, 2026-12-08, the same in light and dark, and
// reviewed against src/ui/App.tsx. What changes by build or machine is a /pattern/: the version line, the recording's
// size, and the address of the finished video.
//
// The first visit (EMPTY). Banner: the University's logo. Main: the h1 and the lede; the placeholder notice, a region
// named by its title (App.tsx PLACEHOLDER_MEDIA); step 1's region with Carbon's drop zone, one button (its hidden file
// input and label kept out of the tree, src/styles/app.css); step 2 waiting for a recording; step 3 with the card ticked, its title refused
// as empty ("Type a title for the card."), the one-line field's empty alert slot, the fourteen illustrations' buttons and No
// illustration's (the chosen one marked aria-current, which the tree does not show), the music box, the preview's described picture and its play button; step 4's five logos and its music
// box, its preview; step 5's empty status, Announce progress and Create disabled with the reason. Contentinfo: the
// version line.
const EMPTY = String.raw`- link "Skip to main content":
  - /url: "#main"
- banner:
  - img "University of Nottingham"
- main:
  - heading "RE in Schools Video Tool" [level=1]
  - paragraph: "Finish an interview recording for Introducing Religion and Worldviews: trim it, open it with the project’s title card and close it with the partners’ logos."
  - paragraph: The video is made on this computer. Your recording is not uploaded anywhere.
  - region "This copy uses placeholder pictures and music.":
    - paragraph: This copy uses placeholder pictures and music.
    - paragraph: The project’s illustrations, the partners’ logos and the music are not kept in the public repository. Videos for the project are made on the project team’s copy, which has them.
  - region "1. Choose your recording":
    - heading "1. Choose your recording" [level=2]
    - paragraph: Use the graded export with its finished sound, as an MP4 or MOV file.
    - button "Drag a recording here, or click to choose one"
  - region "2. Keep the part you want":
    - heading "2. Keep the part you want" [level=2]
    - paragraph: Choose a recording first.
  - region "3. Title card":
    - heading "3. Title card" [level=2]
    - checkbox "Open the video with the title card" [checked]
    - text: Open the video with the title card Title
    - textbox "Title"
    - alert
    - text: Type a title for the card. Subtitle
    - textbox "Subtitle":
      - /placeholder: ""
    - text: Press Enter to start a new line. A longer subtitle moves the text up; the type never gets smaller.
    - group "Illustration":
      - text: Illustration
      - button "A student in a natural environment"
      - button "A student in a church, at the font"
      - button "A student welcomed at a mosque"
      - button "A student in a humanist setting"
      - button "Students listening to a teacher (secondary age)"
      - button "Students working together (primary age)"
      - button "Students working together (secondary age)"
      - button "Students speaking to members of the public (primary age)"
      - button "Students speaking to members of the public (secondary age)"
      - button "Students conducting a survey (secondary age)"
      - button "Nobody stands nowhere"
      - button "Worldviews can be unique"
      - button "Worldviews can be religious or non-religious"
      - 'button "This is a new approach: philosophy, theology and social science"'
      - button "No illustration"
    - checkbox "Play the music under the title card" [checked]
    - text: Play the music under the title card
    - paragraph: "Preview of the title card. Title: none yet. Subtitle: none."
    - button "Play the opening"
  - region "4. Ending":
    - heading "4. Ending" [level=2]
    - group "Logos to close the video with":
      - text: Logos to close the video with
      - checkbox "Introducing Religion and Worldviews, the project’s logo" [checked]
      - text: Introducing Religion and Worldviews, the project’s logo
      - checkbox "Aston University" [checked]
      - text: Aston University
      - checkbox "University of Birmingham" [checked]
      - text: University of Birmingham
      - checkbox "Culham St Gabriel’s Trust" [checked]
      - text: Culham St Gabriel’s Trust
      - checkbox "University of Nottingham, on its own card at the end" [checked]
      - text: University of Nottingham, on its own card at the end
    - checkbox "Play the music under the ending" [checked]
    - text: Play the music under the ending
    - paragraph: "Preview of the ending: the project’s logo, Aston University, University of Birmingham, Culham St Gabriel’s Trust, then the University of Nottingham’s card."
    - button "Play the ending"
  - region "5. Create the video":
    - heading "5. Create the video" [level=2]
    - status
    - checkbox "Announce progress" [checked]
    - text: Announce progress
    - paragraph: Tells a screen reader how far the video has got while it is made. The result is always announced.
    - button "Create the video" [disabled]
    - paragraph: Choose a recording in step 1.
- contentinfo:
  - paragraph: /RE in Schools Video Tool v\d+\.\d+\.\d+ · build v\d+\.\d+\.\d+\+\d{8}\.(?:[0-9a-f]+|nogit)/`
// The recording read and the card's title and subtitle typed (READ): step 1 names the file, its size, length and
// frame; step 2 its fields, Start 0:00.0 and End the recording's length, each with its helper and position button, and
// what is kept; step 3's title accepted, its helper shown; Create offered.
const READ = String.raw`- link "Skip to main content":
  - /url: "#main"
- banner:
  - img "University of Nottingham"
- main:
  - heading "RE in Schools Video Tool" [level=1]
  - paragraph: "Finish an interview recording for Introducing Religion and Worldviews: trim it, open it with the project’s title card and close it with the partners’ logos."
  - paragraph: The video is made on this computer. Your recording is not uploaded anywhere.
  - region "This copy uses placeholder pictures and music.":
    - paragraph: This copy uses placeholder pictures and music.
    - paragraph: The project’s illustrations, the partners’ logos and the music are not kept in the public repository. Videos for the project are made on the project team’s copy, which has them.
  - region "1. Choose your recording":
    - heading "1. Choose your recording" [level=2]
    - paragraph: Use the graded export with its finished sound, as an MP4 or MOV file.
    - button "Drag another recording here, or click to choose one"
    - paragraph:
      - strong: re-schools-vp9-opus-640x360-6s-25fps.mp4
      - text: /· \d+\.\d MB · 0:06\.0 long · 640 × 360/
  - region "2. Keep the part you want":
    - heading "2. Keep the part you want" [level=2]
    - paragraph: Play the recording, pause where the video should start or end, and press the button. Or type a time.
    - button "Play the recording"
    - text: Position in the recording 0:00.0
    - slider "Position in the recording"
    - text: 0:06.0
    - paragraph: 0:00.0 of 0:06.0
    - text: Start
    - textbox "Start": 0:00.0
    - alert
    - text: Minutes and seconds, such as 0:05.5
    - button "Start at the player’s position"
    - text: End
    - textbox "End": 0:06.0
    - alert
    - text: Minutes and seconds, such as 4:30
    - button "End at the player’s position"
    - paragraph: Keeping 0:06.0 of 0:06.0.
  - region "3. Title card":
    - heading "3. Title card" [level=2]
    - checkbox "Open the video with the title card" [checked]
    - text: Open the video with the title card Title
    - textbox "Title": Studying Nonreligion
    - alert
    - text: The series, such as Studying Nonreligion Subtitle
    - textbox "Subtitle":
      - /placeholder: ""
      - text: An interview
    - text: Press Enter to start a new line. A longer subtitle moves the text up; the type never gets smaller.
    - group "Illustration":
      - text: Illustration
      - button "A student in a natural environment"
      - button "A student in a church, at the font"
      - button "A student welcomed at a mosque"
      - button "A student in a humanist setting"
      - button "Students listening to a teacher (secondary age)"
      - button "Students working together (primary age)"
      - button "Students working together (secondary age)"
      - button "Students speaking to members of the public (primary age)"
      - button "Students speaking to members of the public (secondary age)"
      - button "Students conducting a survey (secondary age)"
      - button "Nobody stands nowhere"
      - button "Worldviews can be unique"
      - button "Worldviews can be religious or non-religious"
      - 'button "This is a new approach: philosophy, theology and social science"'
      - button "No illustration"
    - checkbox "Play the music under the title card" [checked]
    - text: Play the music under the title card
    - paragraph: "Preview of the title card. Title: Studying Nonreligion. Subtitle: An interview."
    - button "Play the opening"
  - region "4. Ending":
    - heading "4. Ending" [level=2]
    - group "Logos to close the video with":
      - text: Logos to close the video with
      - checkbox "Introducing Religion and Worldviews, the project’s logo" [checked]
      - text: Introducing Religion and Worldviews, the project’s logo
      - checkbox "Aston University" [checked]
      - text: Aston University
      - checkbox "University of Birmingham" [checked]
      - text: University of Birmingham
      - checkbox "Culham St Gabriel’s Trust" [checked]
      - text: Culham St Gabriel’s Trust
      - checkbox "University of Nottingham, on its own card at the end" [checked]
      - text: University of Nottingham, on its own card at the end
    - checkbox "Play the music under the ending" [checked]
    - text: Play the music under the ending
    - paragraph: "Preview of the ending: the project’s logo, Aston University, University of Birmingham, Culham St Gabriel’s Trust, then the University of Nottingham’s card."
    - button "Play the ending"
  - region "5. Create the video":
    - heading "5. Create the video" [level=2]
    - status
    - checkbox "Announce progress" [checked]
    - text: Announce progress
    - paragraph: Tells a screen reader how far the video has got while it is made. The result is always announced.
    - button "Create the video"
- contentinfo:
  - paragraph: /RE in Schools Video Tool v\d+\.\d+\.\d+ · build v\d+\.\d+\.\d+\+\d{8}\.(?:[0-9a-f]+|nogit)/`

// A state's snapshot from a template, each block swapped for its replacement; a block the template does not hold
// exactly once stops the load, so a template and its states cannot drift apart unseen.
function swap(template, ...pairs) {
  let t = template
  for (const [from, to] of pairs) {
    const at = t.indexOf(from)
    if (at < 0 || t.indexOf(from, at + 1) >= 0)
      throw new Error(
        `tests/a11y/project.mjs: the snapshot template holds ${at < 0 ? 'no' : 'more than one'} block ${JSON.stringify(from.split('\n')[0])}`,
      )
    t = t.slice(0, at) + to + t.slice(at + from.length)
  }
  return t
}
const lines = (...l) => l.join('\n')
// While a video is made only the drop zone is held: the other fields stay open, and a change made meanwhile marks the
// video made as made before it (UVT-13).
const disabled = (template) =>
  template.replace(
    /^(\s*- button "Drag another recording here, or click to choose one")$/m,
    '$1 [disabled]',
  )
const DROP = '    - button "Drag a recording here, or click to choose one"'
const DROP_AGAIN = DROP.replaceAll('Drag a recording', 'Drag another recording')
const CREATE_STATUS = lines('    - status', '    - checkbox "Announce progress" [checked]')
const said = (words) => CREATE_STATUS.replace('    - status', `    - status: ${words}`)
// The finished video's length and size, said and shown; and the warning that it predates a change, said in its place.
const FINISHED_FACTS = String.raw`0:06\.0 long, \d+\.\d MB\. Check it, then save it\.`
const READY = new RegExp(String.raw`^The video is ready\. ${FINISHED_FACTS}$`)
const SAID_READY = said(String(READY))
const OUTDATED = 'This video was made before your latest changes.'
const REMEDY = 'Create it again to include them.'
const FINISHED = lines(
  '    - button "Create it again"',
  '    - region "The video is ready.":',
  '      - paragraph: The video is ready.',
  `      - paragraph: /^${FINISHED_FACTS}$/`,
  '    - button "Play the video"',
  '    - text: Position in the video 0:00.0',
  '    - slider "Position in the video"',
  '    - text: 0:06.0',
  '    - paragraph: 0:00.0 of 0:06.0',
  '    - link "Save the video":',
  String.raw`      - /url: /blob:http:\/\/127\.0\.0\.1:\d+\/[0-9a-f-]+/`,
  '    - paragraph: Saved as Studying Nonreligion - An interview.mp4',
)
const REFUSAL =
  'This browser cannot make an H.264 video at 640 × 360. Use Chrome or Edge on a computer.'
const UNREADABLE =
  'This browser cannot play this file. Export it as an H.264 MP4 and choose that.'

const SNAPSHOTS = {
  empty: EMPTY,
  read: READ,
  // A text file named as an MP4: step 1 names it with its size and shows why it cannot be used, which step 5's status
  // says; step 2 opens with no end, since the player read no length; Create says the same reason.
  unreadable: swap(
    EMPTY,
    [
      DROP,
      lines(
        DROP_AGAIN,
        '    - paragraph:',
        '      - strong: not-a-video.mp4',
        '      - text: · 0.0 MB',
        '    - region "This recording cannot be used.":',
        '      - paragraph: This recording cannot be used.',
        `      - paragraph: ${UNREADABLE}`,
      ),
    ],
    [CREATE_STATUS, said(`This recording cannot be used. ${UNREADABLE}`)],
    [
      '    - paragraph: Choose a recording first.',
      lines(
        '    - paragraph: Play the recording, pause where the video should start or end, and press the button. Or type a time.',
        '    - button "Play the recording" [disabled]',
        '    - paragraph: This recording cannot be played here.',
        '    - text: Start',
        '    - textbox "Start": 0:00.0',
        '    - alert',
        '    - text: Minutes and seconds, such as 0:05.5',
        '    - button "Start at the player’s position"',
        '    - text: End',
        '    - textbox "End"',
        '    - alert',
        '    - text: Minutes and seconds, such as 4:30',
        '    - button "End at the player’s position"',
      ),
    ],
    [
      '    - paragraph: Choose a recording in step 1.',
      `    - paragraph: ${UNREADABLE}`,
    ],
  ),
  // The end typed before the start and a title too long for the card: each field says its problem where its helper
  // was, nothing is kept, the preview describes the long title, and Create is disabled with the trim's reason.
  refused: swap(
    READ,
    ['    - textbox "Start": 0:00.0', '    - textbox "Start": 0:04'],
    ['    - textbox "End": 0:06.0', '    - textbox "End": 0:02'],
    [
      '    - text: Minutes and seconds, such as 4:30',
      '    - text: The end must come after the start.',
    ],
    ['    - paragraph: Keeping 0:06.0 of 0:06.0.\n', ''],
    [
      '    - textbox "Title": Studying Nonreligion',
      '    - textbox "Title": Studying Nonreligion and Worldviews in Schools Across the Country and Beyond',
    ],
    [
      '    - text: The series, such as Studying Nonreligion Subtitle',
      String.raw`    - text: /The title needs \d+ lines and the card has room for 2 lines\. Cut about \d+ characters\. Subtitle/`,
    ],
    [
      'Title: Studying Nonreligion. Subtitle',
      'Title: Studying Nonreligion and Worldviews in Schools Across the Country and Beyond. Subtitle',
    ],
    [
      '    - button "Create the video"',
      lines(
        '    - button "Create the video" [disabled]',
        '    - paragraph: The end must come after the start.',
      ),
    ],
  ),
  // The real worker's refusal, said in the status line and shown below Create as an error notice.
  'render-refused': swap(
    READ,
    [CREATE_STATUS, said(`The video could not be made. ${REFUSAL}`)],
    [
      '    - button "Create the video"',
      lines(
        '    - button "Create the video"',
        '    - region "The video could not be made.":',
        '      - paragraph: The video could not be made.',
        `      - paragraph: ${REFUSAL}`,
      ),
    ],
  ),
  // Working (HELD at 42%): every choice locked, the status line at its tens, the bar and Cancel in Create's place.
  working: swap(
    disabled(READ),
    [CREATE_STATUS, said('"Creating the video: 40 percent."')],
    [
      '    - text: Announce progress\n    - paragraph: Tells a screen reader how far the video has got while it is made. The result is always announced.\n    - button "Create the video"',
      lines(
        '    - text: Announce progress',
        '    - paragraph: Tells a screen reader how far the video has got while it is made. The result is always announced.',
        '    - paragraph: Creating the video',
        '    - progressbar "Creating the video"',
        '    - paragraph: 42% · keep this tab open and in front',
        '    - button "Cancel"',
      ),
    ],
  ),
  // Cancelled: said, and shown below Create.
  cancelled: swap(
    READ,
    [CREATE_STATUS, said('Cancelled. No video was made.')],
    [
      '    - button "Create the video"',
      lines('    - button "Create the video"', '    - paragraph: Cancelled. No video was made.'),
    ],
  ),
  // Finished (FINISHING): said; Create it again, the success notice with the length and size, the video's player (no
  // role in the snapshot), Save as a link and the name it saves under.
  done: swap(READ, [CREATE_STATUS, SAID_READY], ['    - button "Create the video"', FINISHED]),
}
// Changed after it was made, and Create pressed again: the question in Create's place, Keep it first, and the warning
// that the video predates the change.
SNAPSHOTS.question = swap(
  SNAPSHOTS.done,
  [SAID_READY, said(`${OUTDATED} ${REMEDY}`)],
  ['      - text: An interview', '      - text: An interview, part 2'],
  ['Subtitle: An interview.', 'Subtitle: An interview, part 2.'],
  [
    '    - button "Create it again"',
    lines(
      '    - group "Keep the video you made?":',
      '      - paragraph: Keep the video you made?',
      '      - paragraph: Creating it again lets go of the video you made. It has not been saved. Save it first if you need it.',
      '      - button "Keep it"',
      '      - button "Discard it and create again"',
    ),
  ],
  [
    '    - button "Play the video"',
    lines(
      `    - region "${OUTDATED}":`,
      `      - paragraph: ${OUTDATED}`,
      `      - paragraph: ${REMEDY}`,
      '    - button "Play the video"',
    ),
  ],
)
// The tool's pictures and music refused: the card's title not yet judged, the previews' buttons disabled, and Create's
// reason naming the failure and the way out; the browser's own words for it are its own.
SNAPSHOTS['assets-failed'] = swap(
  EMPTY,
  [
    '    - text: Type a title for the card. Subtitle',
    '    - text: The series, such as Studying Nonreligion Subtitle',
  ],
  ['    - button "Play the opening"', '    - button "Play the opening" [disabled]'],
  ['    - button "Play the ending"', '    - button "Play the ending" [disabled]'],
  [
    '    - paragraph: Choose a recording in step 1.',
    String.raw`    - paragraph: /The tool’s own pictures and music did not load \(.+\)\. Reload the page\./`,
  ],
)

// After an interaction, as reviewed.
const AFTER = {
  // The card unticked: step 3 keeps its box alone; Create's reason is unchanged.
  untickCard: (template) =>
    template.slice(
      0,
      template.indexOf('    - checkbox "Open the video with the title card" [checked]'),
    ) +
    '    - checkbox "Open the video with the title card"\n    - text: Open the video with the title card\n' +
    template.slice(template.indexOf('  - region "4. Ending"')),
  // The opening playing: its button says Stop.
  playOpening: (template) =>
    swap(template, ['    - button "Play the opening"', '    - button "Stop"']),
  // Every logo unticked: the ending's music box and preview give way to the sentence that the video ends with the
  // recording.
  noLogos: (template) =>
    template.slice(0, template.indexOf('    - group "Logos to close the video with":')) +
    lines(
      '    - group "Logos to close the video with":',
      '      - text: Logos to close the video with',
      '      - checkbox "Introducing Religion and Worldviews, the project’s logo"',
      '      - text: Introducing Religion and Worldviews, the project’s logo',
      '      - checkbox "Aston University"',
      '      - text: Aston University',
      '      - checkbox "University of Birmingham"',
      '      - text: University of Birmingham',
      '      - checkbox "Culham St Gabriel’s Trust"',
      '      - text: Culham St Gabriel’s Trust',
      '      - checkbox "University of Nottingham, on its own card at the end"',
      '      - text: University of Nottingham, on its own card at the end',
      '    - paragraph: No logos are chosen, so the video ends with the recording.\n',
    ) +
    template.slice(template.indexOf('  - region "5. Create')),
  // Announce progress unticked.
  quiet: (template) =>
    swap(template, [
      '    - checkbox "Announce progress" [checked]',
      '    - checkbox "Announce progress"',
    ]),
}
const LOGOS = [
  '#ending-project',
  '#ending-aston',
  '#ending-birmingham',
  '#ending-culham-st-gabriels',
  '#ending-uon',
]
const INTERACTIONS = {
  empty: [
    {
      name: 'untick the title card',
      run: async ({ page }) => {
        await page.locator('#has-title-card').uncheck()
      },
      snapshot: AFTER.untickCard(EMPTY),
    },
    {
      name: 'play the opening',
      run: async ({ page }) => {
        await page.getByRole('button', { name: 'Play the opening' }).click()
      },
      snapshot: AFTER.playOpening(EMPTY),
    },
  ],
  read: [
    {
      name: 'untick every logo',
      run: async ({ page }) => {
        for (const id of LOGOS) await page.locator(id).uncheck()
      },
      snapshot: AFTER.noLogos(READ),
    },
    {
      name: 'untick announce progress',
      run: async ({ page }) => {
        await page.locator('#announce-progress').uncheck()
      },
      snapshot: AFTER.quiet(READ),
    },
  ],
  done: [
    // Played by keyboard and paused again: the button says Play once more, the time wherever it stopped. Saved: nothing
    // the page says changes.
    {
      name: 'play and pause the video',
      run: async ({ page }) => {
        const play = page.getByRole('button', { name: 'Play the video' })
        await play.focus()
        await page.keyboard.press('Enter')
        await page.getByRole('button', { name: 'Pause the video' }).waitFor({ timeout: 5_000 })
        await page.keyboard.press('Enter')
        await play.waitFor({ timeout: 5_000 })
      },
      snapshot: SNAPSHOTS.done.replace(
        '    - paragraph: 0:00.0 of 0:06.0',
        String.raw`    - paragraph: /\d:\d\d\.\d of 0:06\.0/`,
      ),
    },
    {
      name: 'save the video',
      run: async ({ page }) => {
        await page.getByRole('link', { name: 'Save the video' }).click()
      },
      snapshot: SNAPSHOTS.done,
    },
  ],
  question: [
    // Keep it: the question goes, Create it again is back, the warning stays.
    {
      name: 'keep it',
      run: async ({ page }) => {
        await page.getByRole('button', { name: 'Keep it', exact: true }).click()
      },
      snapshot: swap(SNAPSHOTS.question, [
        SNAPSHOTS.question.slice(
          SNAPSHOTS.question.indexOf('    - group "Keep'),
          SNAPSHOTS.question.indexOf('    - region "The video is ready."'),
        ),
        '    - button "Create it again"\n',
      ]),
    },
  ],
}

// The adaptations keep each block's words and the page's functions; each selector names one element.
const CONTENT = [
  'h1',
  '.lede p:nth-child(1)',
  '.lede p:nth-child(2)',
  '#step-recording',
  '#step-trim',
  '#step-card',
  '#step-ending',
  '#step-create',
  'footer p',
]
const FUNCTIONS = {
  empty: [
    {
      name: 'type a title',
      run: async ({ page }) => {
        await page.locator('#card-title').fill('Week 1')
        return (await page.locator('#card-title').inputValue()) === 'Week 1'
      },
    },
  ],
  read: [
    {
      name: 'set the start by typing',
      run: async ({ page }) => {
        await page.locator('#trim-start').fill('0:01')
        return page.getByText('Keeping 0:05.0 of 0:06.0.').isVisible()
      },
    },
  ],
  done: [
    {
      name: 'save the video',
      run: async ({ page }) => {
        const d = page.waitForEvent('download', { timeout: 5_000 })
        await page.getByRole('link', { name: 'Save the video' }).click()
        return (
          (await d.then(
            (x) => x.suggestedFilename(),
            () => '',
          )) === 'Studying Nonreligion - An interview.mp4'
        )
      },
    },
  ],
}

// The title card unticked by its checkbox, and the tree after it as reviewed: the state's own with step 3 closed.
const untickCard = (kind) => ({
  name: 'untick the title card',
  run: async ({ page }) => {
    await page.locator('#has-title-card').uncheck()
  },
  snapshot: AFTER.untickCard(SNAPSHOTS[kind]),
})

const state = (kind, colorScheme) => ({
  name: `${kind}-${colorScheme}`,
  path: base,
  setup: async ({ page }) => {
    await watched(page, `${kind}-${colorScheme}`, async () => {
      await firstVisit(page)
      await scheme(page, colorScheme)
      await STEPS[kind](page)
      await reached(page)
    })
  },
  snapshot: SNAPSHOTS[kind],
  // A state with no interaction of its own has its checkboxes' change reviewed by the title card's (4.1.2).
  interactions: INTERACTIONS[kind] ?? [untickCard(kind)],
  keeps: { content: CONTENT, cues: [], functions: FUNCTIONS[kind] ?? [] },
})
// The media's failure first, so the last state the sampler opens before its walk leaves no route that refuses the
// media (UVT-13 step 3).
const KINDS = ['assets-failed', ...Object.keys(STEPS).filter((kind) => kind !== 'assets-failed')]
// The sampler walks from the state it opened last, by its address alone: unreadable-light leaves no route, listener
// or kept choice, and the light scheme, so it comes last (Codex's review 8, UVT-13 step 3).
const LAST = 'unreadable-light'
const every = KINDS.flatMap((kind) => ['light', 'dark'].map((s) => state(kind, s)))
const states = [...every.filter((s) => s.name !== LAST), ...every.filter((s) => s.name === LAST)]

// ---- Keyboard functions and journeys --------------------------------------------------------------------------------

// The focused control as the journeys name it: its id; a slider by its label; else its words, less any hidden from
// assistive technology (the chosen illustration's visible "Chosen").
const focusKey = (page) =>
  page.evaluate(() => {
    const e = document.activeElement
    if (!e || e === document.body) return null
    if (e.getAttribute('role') === 'slider')
      return `slider:${(document.getElementById(e.getAttribute('aria-labelledby') ?? '')?.textContent ?? '').trim()}`
    if (e.id) return `#${e.id}`
    const shown = e.cloneNode(true)
    shown.querySelectorAll('[aria-hidden="true"]').forEach((h) => h.remove())
    return (e.getAttribute('aria-label') || shown.textContent || '').trim()
  })
// The page's next frame drawn: what a press changed is on screen, with no set time waited.
const frame = (page) => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => r())))
// Tab, as a keyboard user does, until the named control has focus, round the page if need be; null if it is not
// reached in 80 presses.
const tabTo = async (page, key) => {
  for (let i = 0; i < 80; i++) {
    if ((await focusKey(page)) === key) return key
    await page.keyboard.press('Tab')
  }
  return null
}
const DROP_ZONE = '.cds--file-browse-btn'
// The headings and group legends top to bottom, as reviewed against src/ui/App.tsx.
const REVIEWED_READING = [
  'RE in Schools Video Tool',
  '1. Choose your recording',
  '2. Keep the part you want',
  '3. Title card',
  'Illustration',
  '4. Ending',
  'Logos to close the video with',
  '5. Create the video',
]
// The illustrations' buttons in the page's order, as reviewed against src/config/assets.ts, then none.
const ILLUSTRATION_BUTTONS = [
  'A student in a natural environment',
  'A student in a church, at the font',
  'A student welcomed at a mosque',
  'A student in a humanist setting',
  'Students listening to a teacher (secondary age)',
  'Students working together (primary age)',
  'Students working together (secondary age)',
  'Students speaking to members of the public (primary age)',
  'Students speaking to members of the public (secondary age)',
  'Students conducting a survey (secondary age)',
  'Nobody stands nowhere',
  'Worldviews can be unique',
  'Worldviews can be religious or non-religious',
  'This is a new approach: philosophy, theology and social science',
  'No illustration',
]
// The Tab order with a recording read, from the skip link to Create, as reviewed: the player's button and slider, and
// each illustration a button of its own (the owner's choices of 2026-12-08).
const REVIEWED_TAB_ORDER = [
  'Skip to main content',
  'Drag another recording here, or click to choose one',
  'Play the recording',
  'slider:Position in the recording',
  '#trim-start',
  'Start at the player’s position',
  '#trim-end',
  'End at the player’s position',
  '#has-title-card',
  '#card-title',
  '#card-subtitle',
  ...ILLUSTRATION_BUTTONS,
  '#opening-music',
  'Play the opening',
  '#ending-project',
  '#ending-aston',
  '#ending-birmingham',
  '#ending-culham-st-gabriels',
  '#ending-uon',
  '#closing-music',
  'Play the ending',
  '#announce-progress',
  'Create the video',
]
// Every field on the page with a recording read, and what it asks: none asks for information about the person using it,
// the purposes WCAG 1.3.5 lists (reviewed against src/ui/App.tsx).
const REVIEWED_FIELDS = {
  'trim-start': 'a time in the recording',
  'trim-end': 'a time in the recording',
  'has-title-card': 'a choice',
  'card-title': 'the series title for the card',
  'card-subtitle': "the card's subtitle",
  'opening-music': 'a choice',
  'ending-project': 'a choice',
  'ending-aston': 'a choice',
  'ending-birmingham': 'a choice',
  'ending-culham-st-gabriels': 'a choice',
  'ending-uon': 'a choice',
  'closing-music': 'a choice',
  'announce-progress': 'a choice',
}
// A field's description, the text of every element its aria-describedby names.
const described = (page, selector) =>
  page.locator(selector).evaluate((e) =>
    (e.getAttribute('aria-describedby') || '')
      .split(/\s+/)
      .filter(Boolean)
      .map((id) => document.getElementById(id)?.textContent?.trim() ?? '')
      .join(' | '),
  )
const keeping = (page, words) => page.getByText(words, { exact: true }).isVisible()
const createButton = (page) => page.getByRole('button', { name: /^Create (the video|it again)$/ })
const LIGHT = (kind) => `${kind}-light`

const keyboardFunctions = [
  {
    name: 'choose-recording-by-enter',
    state: LIGHT('empty'),
    steps: [{ focus: DROP_ZONE }, { press: 'Enter' }],
    check: async ({ page }) =>
      readIn(page).then(
        () => true,
        () => false,
      ),
  },
  {
    name: 'type-a-title',
    state: LIGHT('empty'),
    steps: [{ focus: '#card-title' }, { type: 'Week 1' }],
    check: async ({ page }) =>
      (await page.locator('#card-title').inputValue()) === 'Week 1' &&
      !(await page.getByText('Type a title for the card.').isVisible()),
  },
  {
    name: 'untick-the-card-by-space',
    state: LIGHT('empty'),
    steps: [{ focus: '#has-title-card' }, { press: 'Space' }],
    check: async ({ page }) => (await page.locator('#card-title').count()) === 0,
  },
  {
    name: 'choose-an-illustration-by-enter',
    state: LIGHT('empty'),
    steps: [{ focus: `button:has-text("${ILLUSTRATION_BUTTONS[1]}")` }, { press: 'Enter' }],
    check: async ({ page }) =>
      (await page
        .getByRole('button', { name: ILLUSTRATION_BUTTONS[1], exact: true })
        .getAttribute('aria-current')) === 'true',
  },
  {
    name: 'play-the-recording-by-enter',
    state: LIGHT('read'),
    steps: [{ focus: 'button:has-text("Play the recording")' }, { press: 'Enter' }],
    check: async ({ page }) =>
      page
        .getByRole('button', { name: 'Pause the recording' })
        .waitFor({ timeout: 5_000 })
        .then(
          () => true,
          () => false,
        ),
  },
  {
    name: 'move-the-position-by-arrow',
    state: LIGHT('read'),
    steps: [{ focus: '.player-position [role=slider]' }, { press: 'ArrowRight' }],
    // Waited for as the other functions' results are, not read the instant the key is let go: Carbon reports the move
    // from an effect after its render. The video itself must have moved, not only the words.
    check: async ({ page }) =>
      page
        .getByText('0:00.1 of 0:06.0', { exact: true })
        .waitFor({ timeout: 5_000 })
        .then(
          () =>
            page
              .locator('.player-block')
              .first()
              .locator('video')
              .evaluate((video) => Math.abs(video.currentTime - 0.1) < 0.01),
          () => false,
        ),
  },
  {
    name: 'play-the-opening-by-enter',
    state: LIGHT('read'),
    steps: [{ focus: 'button:has-text("Play the opening")' }, { press: 'Enter' }],
    check: async ({ page }) => page.getByRole('button', { name: 'Stop', exact: true }).isVisible(),
  },
  {
    name: 'set-the-start-by-typing',
    state: LIGHT('read'),
    steps: [{ focus: '#trim-start' }, { press: 'ControlOrMeta+A' }, { type: '0:01' }],
    check: async ({ page }) => keeping(page, 'Keeping 0:05.0 of 0:06.0.'),
  },
  {
    name: 'untick-a-logo-by-space',
    state: LIGHT('read'),
    steps: [{ focus: '#ending-aston' }, { press: 'Space' }],
    check: async ({ page }) =>
      !(await page.locator('#ending-aston').isChecked()) &&
      // The ending's own description, still shown, names the logos left and not Aston.
      (await page
        .getByRole('region', { name: '4. Ending' })
        .locator('.preview-description')
        .isVisible()) &&
      (await page
        .getByRole('region', { name: '4. Ending' })
        .locator('.preview-description')
        .textContent()
        .then(
          (said) =>
            said !== null && said.includes('University of Birmingham') && !said.includes('Aston'),
          () => false,
        )),
  },
  {
    name: 'turn-off-announcements-by-space',
    state: LIGHT('read'),
    steps: [{ focus: '#announce-progress' }, { press: 'Space' }],
    check: async ({ page }) => !(await page.locator('#announce-progress').isChecked()),
  },
  // The real worker answers: in this browser, its refusal.
  {
    name: 'create-by-enter',
    state: LIGHT('read'),
    steps: [{ focus: 'button:has-text("Create the video")' }, { press: 'Enter' }],
    check: async ({ page }) =>
      page
        .getByText('The video could not be made.')
        .first()
        .waitFor({ timeout: 20_000 })
        .then(
          () => true,
          () => false,
        ),
  },
  {
    name: 'cancel-by-enter',
    state: LIGHT('working'),
    steps: [{ focus: 'button:has-text("Cancel")' }, { press: 'Enter' }],
    check: async ({ page }) => (await status(page)) === 'Cancelled. No video was made.',
  },
  {
    name: 'save-by-enter',
    state: LIGHT('done'),
    steps: [{ focus: 'a:has-text("Save the video")' }, { press: 'Enter' }],
    check: async ({ page }) => {
      for (let i = 0; i < 50 && !SAVED.has(page); i++) await page.waitForTimeout(100)
      return SAVED.has(page) && (await SAVED.get(page).failure()) === null
    },
  },
  {
    name: 'keep-it-by-enter',
    state: LIGHT('question'),
    steps: [{ focus: 'button:has-text("Keep it")' }, { press: 'Enter' }],
    check: async ({ page }) =>
      !(await page.getByRole('button', { name: 'Keep it' }).count()) &&
      (await page.getByRole('link', { name: 'Save the video' }).isVisible()) &&
      (await focusKey(page)) === 'Create it again',
  },
  {
    name: 'discard-it-by-enter',
    state: LIGHT('question'),
    steps: [{ focus: 'button:has-text("Discard it and create again")' }, { press: 'Enter' }],
    check: async ({ page }) =>
      page
        .waitForFunction(
          () =>
            /^The video is ready/.test(
              document.querySelector('p[role=status]')?.textContent ?? '',
            ) && !document.body.textContent.includes('made before your latest changes'),
          null,
          { timeout: 15_000 },
        )
        .then(
          () => true,
          () => false,
        ),
  },
]

const journeys = [
  {
    name: 'reading-and-focus-order',
    method: 'j-order',
    rows: ['1.3.2', '2.4.3'],
    run: async ({ page, open, record, tab }) => {
      await open(LIGHT('read'))
      const blocks = await page
        .locator('h1, h2, h3, legend')
        .evaluateAll((els) =>
          els.map((e) => ({ text: e.textContent.trim(), top: e.getBoundingClientRect().top })),
        )
      const descending = blocks.every((b, i) => i === 0 || b.top > blocks[i - 1].top)
      const reading = blocks.map((b) => b.text)
      record(
        '1.3.2',
        descending && JSON.stringify(reading) === JSON.stringify(REVIEWED_READING),
        `headings and legends ${reading.join(' > ')}, each below the one before: ${descending}`,
      )
      // From the skip link, Tab by Tab to Create.
      await page.locator('.cds--skip-to-content').focus()
      const order = [await focusKey(page)]
      for (let i = 0; i < 60 && order.at(-1) !== 'Create the video'; i++) {
        await tab()
        order.push(await focusKey(page))
      }
      const tabOk = JSON.stringify(order) === JSON.stringify(REVIEWED_TAB_ORDER)
      // The question takes focus to its safe answer, and Keep it gives it back to Create: from a finished video, Create
      // it again is reached by Tab and pressed.
      await open(LIGHT('done'))
      await tabTo(page, 'Create it again')
      await page.keyboard.press('Enter')
      const onKeep = (await focusKey(page)) === 'Keep it'
      await page.keyboard.press('Enter')
      const back = await focusKey(page)
      record(
        '2.4.3',
        tabOk && onKeep && back === 'Create it again',
        `Tab order ${order.join(' > ')}; the question ${onKeep ? 'took focus to Keep it' : 'left focus elsewhere'}, and Keep it returned it to ${back ?? 'nothing'}`,
      )
    },
  },
  {
    name: 'page-title',
    method: 'j-routes',
    rows: ['2.4.2'],
    run: async ({ page, open, record }) => {
      await open(LIGHT('empty'))
      const title = await page.title()
      const heading = (await page.locator('h1').textContent())?.trim()
      record(
        '2.4.2',
        title === 'RE in Schools Video Tool' && title === heading,
        `the one route's title is "${title}", its heading "${heading}"`,
      )
    },
  },
  {
    name: 'pointer-abandon',
    method: 'j-pointer',
    rows: ['2.5.2'],
    run: async ({ page, open, record, pointer }) => {
      await open(LIGHT('read'))
      const play = page.getByRole('button', { name: 'Play the opening' })
      await play.scrollIntoViewIfNeeded()
      const b = await play.boundingBox()
      const label = () => page.locator('.preview button').first().textContent()
      await pointer.down(b.x + b.width / 2, b.y + b.height / 2)
      await pointer.move(b.x + b.width / 2, b.y + b.height + 200)
      await pointer.up()
      await frame(page)
      const abandoned = await label()
      await pointer.down(b.x + b.width / 2, b.y + b.height / 2)
      await frame(page)
      const onDown = await label()
      await pointer.up()
      await frame(page)
      const onUp = await label()
      record(
        '2.5.2',
        abandoned === 'Play the opening' && onDown === 'Play the opening' && onUp === 'Stop',
        `a press moved off before release left "${abandoned}"; pressed, "${onDown}"; released on the button, "${onUp}"`,
      )
    },
  },
  {
    name: 'pointer-alternatives',
    method: 'j-pointer',
    rows: ['2.5.1', '2.5.7'],
    run: async ({ page, open, record, pointer }) => {
      // The drop's alternative: one tap on the drop zone opens the chooser (answered with the recording). The trim's: a
      // tap in Start and a typed time; the player's slider also takes a tap on its track.
      await open(LIGHT('empty'))
      const zone = page.locator(DROP_ZONE)
      await zone.scrollIntoViewIfNeeded()
      const z = await zone.boundingBox()
      await pointer.tap(z.x + z.width / 2, z.y + z.height / 2)
      const read = await readIn(page).then(
        () => true,
        () => false,
      )
      await page.locator('#trim-start').scrollIntoViewIfNeeded()
      const t = await page.locator('#trim-start').boundingBox()
      await pointer.tap(t.x + t.width / 2, t.y + t.height / 2)
      await page.keyboard.press('ControlOrMeta+A')
      await page.keyboard.type('0:01')
      const trimmed = await keeping(page, 'Keeping 0:05.0 of 0:06.0.')
      // The position slider's alternative to dragging its handle: one tap on its track, past the middle, seeks there.
      const track = page.locator('.player-position .cds--slider')
      await track.scrollIntoViewIfNeeded()
      const k = await track.boundingBox()
      await pointer.tap(k.x + k.width * 0.75, k.y + k.height / 2)
      const sought = await page
        .waitForFunction(
          () => {
            const v = document.querySelector('video.player')
            return v !== null && v.currentTime > 3
          },
          null,
          { timeout: 5_000 },
        )
        .then(
          () => true,
          () => false,
        )
      const why = `a tap on the drop zone opened the chooser and the recording was read (${read}); a tap in Start and a typed 0:01 kept 0:05.0 (${trimmed}); a tap three quarters along the position slider's track moved the recording past 0:03 (${sought})`
      record('2.5.7', read && trimmed && sought, why)
      record(
        '2.5.1',
        read && trimmed && sought,
        `no function needs a path or more than one pointer: ${why}`,
      )
    },
  },
  {
    name: 'card-and-trim-fields',
    method: 'j-forms',
    rows: ['1.3.5', '3.3.1', '3.3.2', '3.3.3', '3.3.5'],
    run: async ({ page, open, record }) => {
      await open(LIGHT('read'))
      const fields = await page.evaluate(() =>
        [
          ...document.querySelectorAll(
            'main input:not([type=hidden]):not([type=file]), main textarea, main select',
          ),
        ].map((e) => ({
          key: e.id,
          auto: e.getAttribute('autocomplete') ?? '',
          label: !!(
            e.labels?.[0] &&
            e.labels[0].getBoundingClientRect().height > 0 &&
            e.labels[0].textContent.trim()
          ),
        })),
      )
      const keys = [...new Set(fields.map((f) => f.key))]
      const unreviewed = keys.filter((k) => !(k in REVIEWED_FIELDS)),
        gone = Object.keys(REVIEWED_FIELDS).filter((k) => !keys.includes(k))
      record(
        '1.3.5',
        !unreviewed.length && !gone.length,
        `${keys.length} field(s) and the recording's file input, none asking for information about the user; unreviewed: ${unreviewed.join(', ') || 'none'}; reviewed but absent: ${gone.join(', ') || 'none'}`,
      )
      const unlabelled = fields.filter((f) => !f.label).map((f) => f.key)
      record(
        '3.3.2',
        !unlabelled.length,
        unlabelled.length
          ? `no visible label: ${unlabelled.join(', ')}`
          : `every one of ${fields.length} field(s) has a visible label`,
      )
      const help = {
        start: await described(page, '#trim-start'),
        end: await described(page, '#trim-end'),
        title: await described(page, '#card-title'),
        subtitle: await described(page, '#card-subtitle'),
        announce: await described(page, '#announce-progress'),
      }
      record(
        '3.3.5',
        /0:05\.5/.test(help.start) &&
          /4:30/.test(help.end) &&
          /Studying Nonreligion/.test(help.title) &&
          /new line/.test(help.subtitle) &&
          /screen reader/.test(help.announce),
        `each field described by its help: ${JSON.stringify(help)}`,
      )
      // Errors, each beside its field, the field marked invalid and described by it; then corrected.
      await page.locator('#trim-end').fill('abc')
      const notTime = {
        words: await described(page, '#trim-end'),
        invalid: await page.locator('#trim-end').getAttribute('aria-invalid'),
      }
      await page.locator('#trim-start').fill('0:04')
      await page.locator('#trim-end').fill('0:02')
      const order = {
        words: await described(page, '#trim-end'),
        invalid: await page.locator('#trim-end').getAttribute('aria-invalid'),
        blocked: await createButton(page).isDisabled(),
      }
      await page
        .locator('#card-title')
        .fill('Studying Nonreligion and Worldviews in Schools Across the Country and Beyond')
      const long = {
        words: await described(page, '#card-title'),
        invalid: await page.locator('#card-title').getAttribute('aria-invalid'),
      }
      await page.locator('#trim-end').fill('0:05')
      await page.locator('#card-title').fill(TITLE)
      const fixed =
        (await page.locator('#trim-end').getAttribute('aria-invalid')) !== 'true' &&
        (await keeping(page, 'Keeping 0:01.0 of 0:06.0.')) &&
        (await createButton(page).isEnabled())
      const identified =
        notTime.invalid === 'true' &&
        order.invalid === 'true' &&
        long.invalid === 'true' &&
        /Type a time/.test(notTime.words) &&
        /after the start/.test(order.words) &&
        /room for/.test(long.words) &&
        order.blocked
      record(
        '3.3.1',
        identified && fixed,
        `"abc": ${JSON.stringify(notTime)}; end before start: ${JSON.stringify(order)}; a title too long: ${JSON.stringify(long)}; corrected, the errors went and Create was offered: ${fixed}`,
      )
      record(
        '3.3.3',
        /such as 4:30/.test(notTime.words) &&
          /after the start/.test(order.words) &&
          /Cut about \d+ characters/.test(long.words),
        `each error names the correction: "${notTime.words}"; "${order.words}"; "${long.words}"`,
      )
    },
  },
  {
    name: 'make-and-keep',
    method: 'j-forms',
    rows: ['3.3.4', '3.3.6', '4.1.3'],
    run: async ({ page, open, record }) => {
      // The finished video is the FINISHING stand-in's: the recording's own bytes, handed back as made.
      await open(LIGHT('read'))
      await standIn(page, FINISHING)
      await create(page)
      const ready = await page
        .getByText('The video is ready.', { exact: true })
        .waitFor({ timeout: 15_000 })
        .then(
          () => true,
          () => false,
        )
      const said = await status(page)
      const onStatus = await page.evaluate(
        () => document.activeElement?.getAttribute('role') === 'status',
      )
      const href = await page.getByRole('link', { name: 'Save the video' }).getAttribute('href')
      // A change after it is warned of alone; undone, the finished video's words are not said a second time.
      await page.locator('#card-subtitle').fill('An interview, part 2')
      const warned = await status(page)
      await page.locator('#card-subtitle').fill(SUBTITLE)
      const undone = await status(page)
      record(
        '4.1.3',
        ready && READY.test(said) && !onStatus && warned === `${OUTDATED} ${REMEDY}` && undone === '',
        `"${said}" in the status line, role=status; focus ${onStatus ? 'moved to it' : 'left where it was'}; a change after it said "${warned}", and undone "${undone}"`,
      )
      // Create again, unsaved: asked first, focus on Keep it; kept.
      await page.locator('#card-subtitle').fill('An interview, part 2')
      await create(page)
      const asked =
        (await page.getByRole('button', { name: 'Keep it', exact: true }).isVisible()) &&
        (await page.getByRole('button', { name: 'Discard it and create again' }).isVisible())
      const onKeep = (await focusKey(page)) === 'Keep it'
      await page.getByRole('button', { name: 'Keep it', exact: true }).click()
      const kept =
        (await page.getByRole('link', { name: 'Save the video' }).getAttribute('href')) === href
      // Another recording, unsaved: asked again; kept.
      await chooseAgain(page)
      const askedAgain = await page
        .getByRole('button', { name: 'Discard it and use the new recording' })
        .isVisible()
      await page.getByRole('button', { name: 'Keep it', exact: true }).click()
      const keptAgain =
        (await page.getByRole('link', { name: 'Save the video' }).getAttribute('href')) === href
      // Saved: Create again still asks, since the page cannot see the download finish, and asks the user to check it.
      const download = page.waitForEvent('download', { timeout: 8_000 })
      await page.getByRole('link', { name: 'Save the video' }).click()
      const saved = await download.then(
        (d) => d.failure().then((f) => f === null),
        () => false,
      )
      await create(page)
      const checkAsked = await page
        .getByText('Check that the saved file is in your downloads before you let it go.', {
          exact: false,
        })
        .isVisible()
      await page.getByRole('button', { name: 'Keep it', exact: true }).click()
      // Another recording, and Discard: the video goes and the new recording is read.
      await chooseAgain(page)
      await page.getByRole('button', { name: 'Discard it and use the new recording' }).click()
      const replaced =
        (await readIn(page).then(
          () => true,
          () => false,
        )) && !(await page.getByRole('link', { name: 'Save the video' }).count())
      const why = `with the video unsaved, Create again ${asked ? 'asked first (Keep it, Discard it and create again)' : 'did not ask'}, focus ${onKeep ? 'on Keep it' : 'elsewhere'}, and Keep it kept the video (${kept}); another recording ${askedAgain ? 'asked too' : 'did not ask'} and Keep it kept it (${keptAgain}); saved (${saved}), Create again still asked, to check the download (${checkAsked}); another recording discarded it and was read (${replaced})`
      record(
        '3.3.4',
        asked && onKeep && kept && askedAgain && keptAgain && saved && checkAsked && replaced,
        why,
      )
      record(
        '3.3.6',
        asked && onKeep && kept && askedAgain && keptAgain && saved && checkAsked && replaced,
        why,
      )
    },
  },
  {
    // What the user typed and chose outlives the render's refusal and the tool's own media failing to load, and the
    // making's progress and its result are each said in the status line (UVT-13 step 3).
    name: 'work-kept-through-errors',
    method: 'j-forms',
    rows: ['SUP05'],
    run: async ({ page, open, record }) => {
      const typed = async () => [
        await page.locator('#card-title').inputValue(),
        await page.locator('#card-subtitle').inputValue(),
      ]
      // The real worker's refusal: this browser makes no H.264.
      await open(LIGHT('read'))
      await page.locator('#trim-start').fill('0:01')
      await create(page)
      await page.getByText('The video could not be made.').first().waitFor({ timeout: 20_000 })
      const refusal = {
        typed: (await typed()).join('; '),
        start: await page.locator('#trim-start').inputValue(),
        recording: await page.locator('.facts', { hasText: FACTS }).isVisible(),
        again: await createButton(page).isEnabled(),
      }
      const keptRefused =
        refusal.typed === `${TITLE}; ${SUBTITLE}` &&
        refusal.start === '0:01' &&
        refusal.recording &&
        refusal.again
      // Progress (the HELD stand-in) and the result (the FINISHING one), each in the status line.
      await open(LIGHT('working'))
      const progress = await status(page)
      await open(LIGHT('done'))
      const result = await status(page)
      // What is wrong with a subtitle, said there too as it is typed: the kit's text area makes no sound (UVT-26).
      await open(LIGHT('read'))
      await page.locator('#card-subtitle').fill('One\nTwo\nThree\nFour\nFive\nSix\nSeven')
      await page.locator('#card-subtitle-error-msg').waitFor({ timeout: 10_000 })
      const wrong = await page.locator('#card-subtitle-error-msg').innerText()
      const wrongSaid = await status(page)
      await open(LIGHT('done'))
      // The tool's own pictures and music refused by the server, and the page loaded again over the finished choices.
      await blockMedia(page)
      await page.reload()
      await page
        .getByText(/did not load/)
        .first()
        .waitFor({ timeout: 10_000 })
      const afterFetch = (await typed()).join('; ')
      const reported =
        progress === 'Creating the video: 40 percent.' &&
        READY.test(result) &&
        /^The subtitle needs 7 lines/.test(wrong) &&
        wrongSaid === wrong
      record(
        'SUP05',
        keptRefused && afterFetch === `${TITLE}; ${SUBTITLE}` && reported,
        `after the render was refused the card, the start and the recording read ${JSON.stringify(refusal)}; with the media failing to load the card read ${afterFetch}; progress said "${progress.trim()}", the result "${result.trim()}", a subtitle too long "${wrongSaid.trim()}"`,
      )
    },
  },
  {
    name: 'progress-quiet-and-stop',
    method: 'j-timing',
    rows: ['2.2.2', '2.2.4'],
    run: async ({ page, open, record }) => {
      // The STEPPING stand-in reports 5% more every 200 ms.
      await open(LIGHT('read'))
      await standIn(page, STEPPING)
      await create(page)
      const spoken = await page
        .waitForFunction(
          () =>
            /: [1-9]0 percent\.$/.test(document.querySelector('p[role=status]')?.textContent ?? ''),
          null,
          { timeout: 10_000 },
        )
        .then(
          () => true,
          () => false,
        )
      await page.locator('#announce-progress').focus()
      await page.keyboard.press('Space')
      const watch = () =>
        page.evaluate(() => {
          const w = window,
            line = document.querySelector('p[role=status]'),
            helper = () => document.querySelector('.progress-bar-help')
          w.__said = []
          w.__moved = 0
          new MutationObserver(() => w.__said.push(line.textContent)).observe(line, {
            childList: true,
            characterData: true,
            subtree: true,
          })
          new MutationObserver(() => {
            w.__moved++
          }).observe(helper() ?? document.querySelector('#step-create'), {
            childList: true,
            characterData: true,
            subtree: true,
          })
        })
      await watch()
      await page.waitForTimeout(2_000)
      const quiet = await page.evaluate(() => ({
        said: window.__said,
        moved: window.__moved,
        line: document.querySelector('p[role=status]').textContent,
      }))
      record(
        '2.2.4',
        spoken &&
          quiet.moved >= 5 &&
          quiet.said.length === 0 &&
          quiet.line === 'Creating the video.',
        `with Announce progress on, the status line spoke the tens (${spoken}); turned off by Space, it held "${quiet.line}" and announced ${quiet.said.length} change(s) while the bar moved ${quiet.moved} time(s) in 2 s`,
      )
      await page.getByRole('button', { name: 'Cancel', exact: true }).click()
      await page.evaluate(() => {
        window.__moved = 0
      })
      await page.waitForTimeout(2_000)
      const still = await page.evaluate(() => ({
        bar: document.querySelectorAll('progress, [role=progressbar]').length,
        animating: document.getAnimations().filter((a) => a.playState === 'running').length,
      }))
      // The previews move only when asked, and Stop stops them.
      const play = page.getByRole('button', { name: 'Play the opening' })
      await play.click()
      const playing = await page.getByRole('button', { name: 'Stop', exact: true }).isVisible()
      await page.getByRole('button', { name: 'Stop', exact: true }).click()
      const stopped = await play.isVisible()
      record(
        '2.2.2',
        still.bar === 0 && still.animating === 0 && playing && stopped,
        `after Cancel: ${still.bar} progress bar(s), ${still.animating} animation(s) running; the opening's preview played on request (${playing}) and its Stop stopped it (${stopped})`,
      )
    },
  },
  {
    name: 'choices-kept',
    method: 'j-multi-step',
    rows: ['3.3.7'],
    run: async ({ page, open, record }) => {
      await open(LIGHT('read'))
      await page.locator('#ending-aston').uncheck()
      await chooseAgain(page)
      await readIn(page)
      const across = [
        await page.locator('#card-title').inputValue(),
        await page.locator('#card-subtitle').inputValue(),
        String(await page.locator('#ending-aston').isChecked()),
      ]
      await page.reload()
      await page.locator('#card-title').waitFor()
      const visit = [
        await page.locator('#card-title').inputValue(),
        await page.locator('#card-subtitle').inputValue(),
        String(await page.locator('#ending-aston').isChecked()),
      ]
      const want = JSON.stringify([TITLE, SUBTITLE, 'false'])
      record(
        '3.3.7',
        JSON.stringify(across) === want && JSON.stringify(visit) === want,
        `with another recording chosen the card and ending read ${across.join('; ')}; on the next visit ${visit.join('; ')}, nothing typed again`,
      )
    },
  },
  {
    name: 'make-by-keyboard',
    method: 'keyboard',
    // P06 and CONF03 are credited for every step the page asks of the user, the encode between them a labelled stand-in:
    // the pack holds no row unverified, and the owner chose this on 2026-12-08; the made video is checked by the owner's
    // trial in Chrome (UVT-13 step 3).
    rows: ['2.4.3', '3.2.2', '3.2.5', 'P06', 'CONF03'],
    run: async ({ page, open, record }) => {
      // By keys alone: choose, type, change settings, create, cancel, create again, save. The making is the HELD and
      // then the FINISHING stand-in's; every control on the way is the page's own.
      await open(LIGHT('empty'))
      await standIn(page, HELD)
      const url = page.url(),
        steps = []
      const reachedBy = []
      // Every control Tab passes on the way, in turn: the task's order is checked against the reviewed one (2.4.3).
      const passed = []
      const to = async (key) => {
        let at = await focusKey(page)
        for (let i = 0; i < 80 && at !== key; i++) {
          await page.keyboard.press('Tab')
          at = await focusKey(page)
          passed.push(at)
        }
        reachedBy.push(at === key)
      }
      await to('Drag a recording here, or click to choose one')
      await page.keyboard.press('Enter')
      await readIn(page)
      steps.push('choose (Tab to the drop zone, Enter, the chooser)')
      await to('#card-title')
      await page.keyboard.type(TITLE)
      steps.push('type the title')
      const second = page.getByRole('button', { name: ILLUSTRATION_BUTTONS[1], exact: true })
      await to(ILLUSTRATION_BUTTONS[1])
      await page.keyboard.press('Enter')
      const moved = (await second.getAttribute('aria-current')) === 'true'
      const stayed = (await focusKey(page)) === ILLUSTRATION_BUTTONS[1]
      await to('#ending-aston')
      await page.keyboard.press('Space')
      const unticked = !(await page.locator('#ending-aston').isChecked())
      await page.keyboard.press('Space')
      record(
        '3.2.2',
        unticked && moved && stayed && page.url() === url && page.context().pages().length === 1,
        `a logo unticked by Space (${unticked}) and an illustration chosen by Enter (${moved}); focus ${stayed ? 'stayed' : 'moved'}; the page and the tab count stayed`,
      )
      await to('#announce-progress')
      await page.keyboard.press('Tab')
      const onCreate = (await focusKey(page)) === 'Create the video'
      passed.push(await focusKey(page))
      // From the title to Create, the controls passed are the reviewed Tab order's, none skipped, none out of turn.
      const from = REVIEWED_TAB_ORDER.indexOf('#card-title')
      const inOrder =
        JSON.stringify(passed.slice(passed.indexOf('#card-title'))) ===
        JSON.stringify(REVIEWED_TAB_ORDER.slice(from))
      record(
        '2.4.3',
        inOrder && reachedBy.every(Boolean),
        `Tab from the title to Create passed ${passed.slice(passed.indexOf('#card-title')).join(' > ')}, ${inOrder ? 'the reviewed order' : 'not the reviewed order'}`,
      )
      await page.keyboard.press('Enter')
      steps.push(`create (Tab from Announce progress reached it: ${onCreate})`)
      const cancel = page.getByRole('button', { name: 'Cancel', exact: true })
      await cancel.waitFor({ timeout: 10_000 })
      await to('Cancel')
      await page.keyboard.press('Enter')
      await page.waitForFunction(
        () => /^Cancelled/.test(document.querySelector('p[role=status]')?.textContent ?? ''),
        null,
        { timeout: 10_000 },
      )
      steps.push('cancel')
      await page.unroute('**/assets/render.worker-*.js')
      await standIn(page, FINISHING)
      await to('Create the video')
      await page.keyboard.press('Enter')
      steps.push('create again')
      const save = page.getByRole('link', { name: 'Save the video' })
      await save.waitFor({ timeout: 15_000 })
      steps.push('ready')
      record(
        '3.2.5',
        page.url() === url && page.context().pages().length === 1,
        `no change of context but those asked for, through ${steps.join(' > ')}`,
      )
      const download = page.waitForEvent('download', { timeout: 8_000 }).then(
        (d) => d.failure().then((f) => (f === null ? d.suggestedFilename() : null)),
        () => null,
      )
      await to('Save the video')
      await page.keyboard.press('Enter')
      const file = await download
      steps.push(file ? `save (${file})` : 'no download')
      const keys = onCreate && reachedBy.every(Boolean)
      const standing =
        "every control reached by Tab and used by its keys; the encode in between is a labelled stand-in, since this browser makes no H.264, handing back the recording unchanged, so the made video itself is checked by the owner's trial in Chrome (UVT-13 step 3), not here"
      record(
        'P06',
        keys && !!file,
        `the user's whole task by keyboard, recovery by Cancel included, ${standing}: ${steps.join(' > ')}`,
      )
      record(
        'CONF03',
        keys && !!file,
        `every step the page asks of the user, the browser's own download included, ${standing}: ${steps.join(' > ')}`,
      )
    },
  },
]

export default {
  baseURL: ORIGIN,
  server: { command: `node scripts/serve-a11y.mjs --port ${PORT}`, url: ORIGIN, timeout: 180_000 },
  lint: ['src'],
  houseTarget: 44,
  states,
  keyboardFunctions,
  journeys,
  // Extended depth, read by `npm run a11y:extended` alone, never by the gate (UVT-13 step 3). The VoiceOver journeys of
  // the owner's attended session (docs/extended.md), in WebKit and Chromium from the light first visit, since the
  // scheme changes nothing VoiceOver says: Name Graphics' four, which its runs settled, on this page's own words, and
  // one by Tab. None is heard yet: the first live run is their first reading, and a phrase changed after it names the
  // speech log it was changed from. The heading is spoken role first, as Name Graphics' runs heard it in both engines.
  // No journey yet claims 4.1.2 (the illustration picker's state), 4.1.3 and SUP05 (a status said) or P06 (the whole
  // task with VoiceOver): the session adds them before the item's second attended run (its step 3).
  extended: {
    voJourneys: [
      {
        // The page read item by item from where VoiceOver enters it: the logo by its alternative (1.1.1), the heading,
        // the two paragraphs, the placeholder notice and the first two steps' headings, in the reviewed order (1.3.2),
        // past the first step's button with nothing holding the reader (2.1.2), usable as a VoiceOver reader moves
        // through it (CONF04). Sixteen moves pass the second step however VoiceOver splits the banner and landmarks.
        name: 'read-page-vo',
        state: 'empty-light',
        engines: ['webkit', 'chromium'],
        rows: ['1.1.1', '1.3.2', '2.1.2', 'CONF04'],
        steps: Array.from({ length: 16 }, () => ({ next: true })),
        expected: [
          'University of Nottingham',
          VO_HEADING,
          'Finish an interview recording',
          'Your recording is not uploaded anywhere',
          'placeholder pictures and music',
          '1. Choose your recording',
          '2. Keep the part you want',
        ],
      },
      {
        // The page's title found by VoiceOver's heading command, spoken as a heading of the first level (1.3.1).
        name: 'heading-vo',
        state: 'empty-light',
        engines: ['webkit', 'chromium'],
        rows: ['1.3.1'],
        steps: [{ perform: 'findNextHeading' }],
        expected: [{ phrase: VO_HEADING, step: 1 }],
      },
      {
        // The skip link's visible label spoken as its name where VoiceOver enters on it (2.5.3); the wait captures
        // nothing.
        name: 'skip-link-name-vo',
        state: 'empty-light',
        engines: ['webkit', 'chromium'],
        rows: ['2.5.3'],
        steps: [{ wait: 500 }],
        expected: [{ phrase: 'Skip to main content', step: 0 }],
      },
      {
        // The skip link pressed by VoiceOver's own action: what the press made VoiceOver say is the main heading, where
        // the link put focus (2.1.1, 2.1.3), a control usable with VoiceOver (CONF04). A press that did nothing leaves
        // VoiceOver on the link, so the journey fails.
        name: 'skip-link-vo',
        state: 'empty-light',
        engines: ['webkit', 'chromium'],
        rows: ['2.1.1', '2.1.3', 'CONF04'],
        steps: [{ act: true }],
        expected: [
          { phrase: 'link', step: 0 },
          { phrase: VO_HEADING, step: 1 },
        ],
      },
      {
        // Tab from the top of the page, VoiceOver following focus: the skip link, the drop zone and the title card's
        // checkbox in the reviewed order (2.4.3), each left by the next Tab (2.1.2), and on the Title field the empty
        // title's error with its correction (3.3.1, 3.3.3), one phrase for the one entry a press makes. Chromium only:
        // WebKit on macOS reaches buttons by Option+Tab (wish UVT-13.6).
        name: 'tab-order-vo',
        state: 'empty-light',
        engines: ['chromium'],
        rows: ['2.1.2', '2.4.3', '3.3.1', '3.3.3'],
        steps: Array.from({ length: 4 }, () => ({ press: 'Tab' })),
        expected: [
          { phrase: 'Skip to main content', step: 1 },
          { phrase: 'Drag a recording here, or click to choose one', step: 2 },
          { phrase: 'Open the video with the title card', step: 3 },
          { phrase: 'Type a title for the card', step: 4 },
        ],
      },
    ],
    // The test recording the page plays in step 2, for the media method's inventory: the pack's browser makes it at
    // run time (FIXTURE_FILE), and the owner's session copies it into the git-ignored a11y-media/ folder before the
    // run and removes it after, as the media check refuses a media file anywhere else in the tool's folder. It carries
    // no captions, description or alternative, so the media method fails 1.2.2, 1.2.3, 1.2.5 and 1.2.8 on it, read as
    // the report gives them: the owner ruled that captions on a finished video are its maker's to add afterwards
    // (UVT-13, 2026-12-23), and what the page's own player owes is the owner's to settle at the sitting.
    media: [
      {
        name: 'recording-player',
        state: 'read-light',
        file: 'a11y-media/recording.mp4',
        player: 'video.player',
      },
    ],
  },
  // The records the report cannot compute; each grounded in a note.
  records: {
    date: '2026-12-08',
    rows: {
      P09: {
        state: 'pass',
        note: "this was the page's first run, so every declared state ran in the light and the dark scheme, and every keyboard function and journey in the light (UVT-13 step 2)",
      },
      P10: {
        state: 'pass',
        note: 'each failure the first runs found was fixed in the page and run again (UVT-13 step 2); the extended run is step 3, with the owner attending',
      },
    },
  },
  // The sampler holds every declared state whole (twenty, ten trees, as light and dark differ in no role or name) and
  // walks the one page from its address, two clicks deep, for states nobody declared; a recording is chosen through a
  // file chooser, which the walk does not operate, so the states after a recording are the declared ones. The cap fits
  // the declared states, a state of each new kind and the top-up, each rendered seven times. The clean walk, on
  // 2026-12-08, found three states undeclared, left so: the opening's preview, the ending's or both playing, each a
  // few seconds with its Play button become Stop, which play-the-opening-by-enter and pointer-abandon check; the sampler
  // drew one of the three by its seed and judged it under its adaptations (UVT-13 step 3).
  sample: {
    entries: [base],
    depth: 2,
    maxStates: 40,
    maxActions: 25,
    topUp: 0.1,
    cap: 280,
    engines: ['chromium'],
  },
}
