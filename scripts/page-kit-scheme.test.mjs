/**
 * How the page kit's states take their colour scheme (UVT-52), in `tests/a11y/page-kit.mjs`.
 *
 * Each state's setup proves the page is drawn in the scheme it was given before anything is measured. It waited for that
 * against a 5 s clock of its own, which a busy machine can run out over a page that was right all along, as Name
 * Graphics' did (VNG-22); the root's tests now run four at once, so it is one look, within the test's own time. A page
 * in the wrong scheme, or not drawn in it, still fails.
 */

/* global document, performance, setTimeout -- in the callbacks page.evaluate runs in the browser; Node has the last two */

import assert from 'node:assert/strict'
import { join } from 'node:path'
import { after, afterEach, before, beforeEach, describe, it } from 'node:test'
import { fileURLToPath, pathToFileURL } from 'node:url'

import { chromium } from 'playwright-core'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
/** How long the busy page is held: past the 5 s the wait had. */
const HELD_MILLISECONDS = 6_000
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
/** @type {Record<string, (at: { page: import('playwright-core').Page }) => Promise<void>>} */
let setups

before(async () => {
  const { pageKit } = await import(pathToFileURL(join(ROOT, 'tests/a11y/page-kit.mjs')).href)
  /** @type {{ states: { name: string, setup: (at: { page: import('playwright-core').Page }) => Promise<void> }[] }} */
  const kit = pageKit({ base: '/', guard: () => Promise.resolve() })
  setups = Object.fromEntries(kit.states.map(({ name, setup }) => [name, setup]))
  browser = await chromium.launch()
})
after(() => browser?.close())
beforeEach(async () => {
  page = await browser.newPage()
})
afterEach(() => page.close())

/**
 * A state's setup on the page as it stands.
 * @param {'light' | 'dark'} scheme
 */
function setUp(scheme) {
  // Two states whose setup does no more than this: neither asks the page anything once it is drawn.
  const setup = setups[scheme === 'light' ? 'page-kit' : 'page-kit-ms-my']
  assert.ok(setup, `the page kit declares no ${scheme} state of that name`)
  return setup({ page })
}

describe("the page kit's states", () => {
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
      holding = page.evaluate((milliseconds) => {
        const end = performance.now() + milliseconds
        while (performance.now() < end);
      }, HELD_MILLISECONDS)
    }
    const from = performance.now()
    const [outcome] = await Promise.allSettled([setUp('dark')])
    await holding
    assert.deepEqual(outcome, { status: 'fulfilled', value: undefined })
    assert.ok(performance.now() - from > HELD_MILLISECONDS - 500, 'the page was not held')
  })

  it('wait for a page that is not drawn yet', async () => {
    await page.setContent(SCHEMES)
    await page.evaluate((heading) => {
      setTimeout(() => document.body.insertAdjacentHTML('beforeend', heading), 300)
    }, HEADING)
    await setUp('light')
    assert.equal(await page.locator('h1').count(), 1)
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
