/**
 * How the page kit's states are set up for the accessibility tests on a busy machine (UVT-52), in
 * `tests/a11y/page-kit.mjs` and `tests/a11y/page-kit/disclosure.mjs`.
 *
 * Each state's setup proves the page is drawn in the scheme it was given before anything is measured, and an open
 * panel's that its address opened it. Both waited against a short clock that began before the page had answered, which a
 * busy machine can run out over a page that was right all along; the root's tests now run four at once, so the page is
 * let answer first, within the test's own time. From then the heading has its 5 s, the panel its 2 s, and the scheme one
 * look, so a page that is wrong, or answers but is late, still fails.
 */

/* global performance */

import assert from 'node:assert/strict'
import { join } from 'node:path'
import { after, afterEach, before, beforeEach, describe, it } from 'node:test'
import { fileURLToPath, pathToFileURL } from 'node:url'

import { chromium } from 'playwright-core'

import { DEFAULT_BASE, serveLobby } from './serve-lobby.mjs'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
/** How long a busy page is held: past the heading's 5 s and the panel's 2 s. */
const HELD_MILLISECONDS = 6_000
/** Run in the page: its one thread taken for that long. */
const HOLD = `{ const end = performance.now() + ${HELD_MILLISECONDS}; while (performance.now() < end); }`
/** When a page that answers all along shows its heading too late: past the 5 s a heading is given. */
const LATE_MILLISECONDS = 6_000
/** When a panel taken off the page is put back: past the 2 s it has to open. */
const PUT_BACK_MILLISECONDS = 3_000
const SCHEMES = `<!doctype html><html lang="en"><title>Page kit</title><style>
  :root { color-scheme: light dark; }
  body { background: rgb(255, 255, 255); color: rgb(22, 22, 22); }
  @media (prefers-color-scheme: dark) { body { background: rgb(22, 22, 22); color: rgb(255, 255, 255); } }
</style>`
const HEADING = '<h1>Page kit</h1>'

/** @type {import('playwright-core').Browser} */
let browser
/** @type {import('playwright-core').Page} */
let page
/** @type {Record<string, { path: string, setup: (at: { page: import('playwright-core').Page }) => Promise<void> }>} */
let states

before(async () => {
  const { pageKit } = await import(pathToFileURL(join(ROOT, 'tests/a11y/page-kit.mjs')).href)
  /** @type {{ states: { name: string, path: string, setup: (at: { page: import('playwright-core').Page }) => Promise<void> }[] }} */
  const kit = pageKit({ base: DEFAULT_BASE, guard: () => Promise.resolve() })
  states = Object.fromEntries(kit.states.map((state) => [state.name, state]))
  browser = await chromium.launch()
})
after(() => browser?.close())
beforeEach(async () => {
  page = await browser.newPage()
})
afterEach(() => page.close())

/**
 * A state the page kit declares.
 * @param {string} name
 */
function stateOf(name) {
  const state = states[name]
  assert.ok(state, `the page kit declares no state ${name}`)
  return state
}

/**
 * A state's setup on the page as it stands.
 * @param {'light' | 'dark'} scheme
 */
function setUp(scheme) {
  // Two states whose setup does no more than this: neither asks the page anything once it is drawn.
  return stateOf(scheme === 'light' ? 'page-kit' : 'page-kit-ms-my').setup({ page })
}

/**
 * The heading put on the page this long after its scheme is set, so counted from inside the setup and not before it.
 * @param {number} milliseconds
 */
function showHeadingAfter(milliseconds) {
  const emulate = page.emulateMedia.bind(page)
  page.emulateMedia = async (options) => {
    await emulate(options)
    await page.evaluate(`setTimeout(() => document.body.insertAdjacentHTML('beforeend', '${HEADING}'), ${milliseconds}) && true`)
  }
}

describe("the page kit's states, in a colour scheme", () => {
  it('take the scheme they are given', async () => {
    await page.setContent(`${SCHEMES}${HEADING}`)
    await setUp('light')
    await setUp('dark')
  })

  it('wait for a page a busy machine holds up', async () => {
    await page.setContent(`${SCHEMES}${HEADING}`)
    // The page's one thread is taken as soon as the scheme is set. The hold is sent and not awaited, so whatever the
    // state asks next stands behind it.
    const emulate = page.emulateMedia.bind(page)
    /** @type {Promise<void> | undefined} */
    let holding
    page.emulateMedia = async (options) => {
      await emulate(options)
      holding = page.evaluate(HOLD)
    }
    const from = performance.now()
    const [outcome] = await Promise.allSettled([setUp('dark')])
    const took = performance.now() - from
    await holding
    assert.deepEqual(outcome, { status: 'fulfilled', value: undefined })
    assert.ok(took > HELD_MILLISECONDS - 500, `the setup did not wait for the page: ${Math.round(took)} ms`)
  })

  it('wait for a page that is not drawn yet', async () => {
    await page.setContent(SCHEMES)
    showHeadingAfter(300)
    await setUp('light')
    assert.equal(await page.locator('h1').count(), 1)
  })

  it('never pass a page that answers but shows its heading only after its five seconds', async () => {
    await page.setContent(SCHEMES)
    showHeadingAfter(LATE_MILLISECONDS)
    await assert.rejects(setUp('light'), /Timeout 5000ms exceeded/)
  })

  it('never pass a page that is not in the scheme', async () => {
    await page.setContent(`${SCHEMES}${HEADING}`)
    page.emulateMedia = () => Promise.resolve()
    await assert.rejects(setUp('dark'), /does not match the dark scheme/)
  })

  it('never pass a page drawn in the other scheme', async () => {
    await page.setContent(`${SCHEMES}<style>body { background: rgb(255, 255, 255); color: rgb(22, 22, 22); }</style>${HEADING}`)
    await assert.rejects(setUp('dark'), /not drawn in the dark scheme/)
  })
})

describe("the page kit's states, a panel opened by its address", () => {
  /** @type {Awaited<ReturnType<typeof serveLobby>>} */
  let served
  before(async () => {
    served = await serveLobby({ port: 0 })
  })
  after(() => served?.close())

  const openPanel = async () => {
    const { path, setup } = stateOf('page-kit-disclosure-open')
    await page.goto(new URL(path, served.url).href)
    await setup({ page })
  }

  it('wait for a page a busy machine holds up', async () => {
    // Heard before the panel hears it: the page's one thread is taken as its address changes.
    await page.addInitScript({ content: `addEventListener('hashchange', () => { ${HOLD} }, { once: true })` })
    const from = performance.now()
    await openPanel()
    const took = performance.now() - from
    assert.ok(took > HELD_MILLISECONDS - 500, `the setup did not wait for the page: ${Math.round(took)} ms`)
  })

  it('never pass a panel its address does not open', async () => {
    await page.addInitScript({
      content: `Object.defineProperty(HTMLDetailsElement.prototype, 'open', { get() { return this.hasAttribute('open') }, set() {} })`,
    })
    await assert.rejects(openPanel(), /the address did not open the panel/)
  })

  /**
   * The panel taken off the page as its address changes, and put back, open.
   * @param {string} when a statement that calls `back` when it is to be put back
   */
  const takeOff = (when) =>
    page.addInitScript({
      content: `addEventListener('hashchange', () => {
        const panel = document.querySelector(location.hash)
        const loading = document.createElement('p')
        panel.replaceWith(loading)
        const back = () => { loading.replaceWith(panel); panel.open = true }
        ${when}
      }, { once: true })`,
    })

  it('never pass a panel taken off the page as its address changes and put back, open, too late', async () => {
    await takeOff(`setTimeout(back, ${PUT_BACK_MILLISECONDS})`)
    await assert.rejects(openPanel(), /the address did not open the panel/)
  })

  it('never pass a panel taken off the page as its address changes and put back, open, frames later', async () => {
    // Ten frames a second, so the page is asked long before the panel is back.
    await page.addInitScript({ content: `window.requestAnimationFrame = (then) => setTimeout(() => then(performance.now()), 100)` })
    await takeOff(`let frames = 6; const next = () => { frames -= 1; if (frames) requestAnimationFrame(next); else back() }; requestAnimationFrame(next)`)
    await assert.rejects(openPanel(), /the address did not open the panel/)
  })
})
