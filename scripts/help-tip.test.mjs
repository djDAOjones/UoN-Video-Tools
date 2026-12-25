/**
 * The page kit's help tip in a real page (UVT-54): how it shares Escape with the dialog it is in, and what its
 * accessibility checks in `tests/a11y/page-kit/help-tip.mjs` ask of focus in each browser.
 *
 * A tip open in a dialog left Escape to the dialog as well, so one press closed both. And the checks asked for focus on a
 * button that is pressed, which Safari and Firefox on a Mac need not give; it is let go there alone, so Chromium, the
 * browser the gate runs, is held to it here as before.
 */

import assert from 'node:assert/strict'
import { join } from 'node:path'
import { after, afterEach, before, beforeEach, describe, it } from 'node:test'
import { fileURLToPath, pathToFileURL } from 'node:url'

import { chromium } from 'playwright-core'
import { build } from 'vite'

import { DEFAULT_BASE, serveLobby } from './serve-lobby.mjs'

const ROOT = fileURLToPath(new URL('..', import.meta.url))

/** @type {import('playwright-core').Browser} */
let browser
/** @type {import('playwright-core').Page} */
let page
before(async () => {
  browser = await chromium.launch()
})
after(() => browser?.close())
beforeEach(async () => {
  page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
})
afterEach(() => page.close())

/** A page with the kit's dialog, and in it the kit's help tip and a field. */
const PAGE = `
import { createElement as h, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Dialog } from '/shared/ui/dialog.tsx'
import { HelpTip } from '/shared/ui/help-tip.tsx'
function Page() {
  const [isOpen, setIsOpen] = useState(false)
  const opener = useRef(null)
  return h('main', null,
    h('button', { id: 'opener', ref: opener, onClick: () => setIsOpen(true) }, 'Open'),
    h(Dialog, { isOpen, title: 'Kept', closeLabel: 'Close', opener, onClose: () => setIsOpen(false) },
      h(HelpTip, { id: 'words', label: 'About it', beside: h('p', null, 'It') }, h('p', null, 'Its words, and ', h('a', { id: 'link', href: '#x' }, 'a link'), '.')),
      h('input', { id: 'field', 'aria-label': 'Field' })))
}
createRoot(document.querySelector('#root')).render(h(Page))
`

describe('a help tip open in a dialog', () => {
  const MARK = '[aria-controls="words"]'
  /** @type {string} */
  let script
  before(async () => {
    const id = 'virtual:page.js'
    const built = await build({
      configFile: false,
      root: ROOT,
      logLevel: 'warn',
      plugins: [{ name: 'page', resolveId: (name) => (name === id ? id : null), load: (name) => (name === id ? PAGE : null) }],
      build: { write: false, target: 'esnext', rolldownOptions: { input: id, checks: { pluginTimings: false } } },
    })
    if (Array.isArray(built) || !('output' in built)) throw new Error('the page did not build as one bundle')
    const [entry] = built.output
    script = entry.code
  })

  /** What is open, and the id or the name of what has focus. */
  const look = () =>
    page.evaluate(`({
      dialog: document.querySelector('dialog').matches(':modal'),
      tip: document.querySelector('#words')?.checkVisibility() ?? false,
      on: document.activeElement.id || document.activeElement.getAttribute('aria-label') || document.activeElement.tagName,
    })`)
  const open = async () => {
    await page.setContent('<!doctype html><html lang="en"><title>Tip</title><body><div id="root"></div></body></html>')
    await page.addScriptTag({ type: 'module', content: script })
    await page.locator('#opener').press('Enter')
    await page.locator(MARK).press('Enter')
    assert.deepEqual(await look(), { dialog: true, tip: true, on: 'About it' })
  }

  /** @type {[string, () => Promise<unknown>, string][]} */
  const PLACES = [
    ['on its button', () => Promise.resolve(), 'About it'],
    ['on a link in it', () => page.locator('#link').focus(), 'About it'],
    ['nowhere', () => page.evaluate('document.activeElement.blur()'), 'About it'],
    [
      'on another control, by a press not yet let go',
      async () => {
        await page.locator('#field').hover()
        await page.mouse.down()
      },
      'field',
    ],
  ]
  for (const [where, put, then] of PLACES) {
    it(`takes Escape for itself with focus ${where}, and the next closes the dialog`, async () => {
      await open()
      await put()
      assert.equal((await look()).tip, true)
      await page.keyboard.press('Escape')
      assert.deepEqual(await look(), { dialog: true, tip: false, on: then })
      await page.keyboard.press('Escape')
      assert.deepEqual(await look(), { dialog: false, tip: false, on: 'opener' })
    })
  }

  it('closes after a press beside it that keeps its click and sends focus to its button', async () => {
    await open()
    await page.locator('#link').focus()
    await page.evaluate(`{
      const field = document.querySelector('#field')
      field.addEventListener('mousedown', (e) => { e.preventDefault(); document.querySelector('${MARK}').focus() })
      field.addEventListener('click', (e) => e.stopPropagation())
    }`)
    await page.locator('#field').click()
    await page.waitForFunction("document.querySelector('#words').hidden", undefined, { timeout: 2_000 })
    assert.deepEqual(await look(), { dialog: true, tip: false, on: 'About it' })
  })

  it('leaves Escape to the dialog once it is closed', async () => {
    await open()
    await page.locator(MARK).press('Enter')
    assert.equal((await look()).tip, false)
    await page.keyboard.press('Escape')
    assert.deepEqual(await look(), { dialog: false, tip: false, on: 'opener' })
  })
})

describe('the help tip’s accessibility checks', () => {
  /** @type {Awaited<ReturnType<typeof serveLobby>>} */
  let served
  /** @type {any} */
  let kit
  before(async () => {
    const { pageKit } = await import(pathToFileURL(join(ROOT, 'tests/a11y/page-kit.mjs')).href)
    kit = pageKit({ base: DEFAULT_BASE, guard: () => Promise.resolve() })
    served = await serveLobby({ port: 0 })
  })
  after(() => served?.close())

  /** The page's own script keeps focus from a button that is pressed, and takes it from what had it. */
  const KEPT_OFF = `addEventListener('mousedown', (e) => {
    if (e.defaultPrevented || !e.target.closest('button')) return
    e.preventDefault()
    document.activeElement.blur()
  })`
  /** The browser gives it none, as Safari: the same, but no script is seen to have done it. */
  const NO_FOCUS = KEPT_OFF.replace('e.preventDefault()', "e.preventDefault(); Object.defineProperty(e, 'defaultPrevented', { value: false })")
  /** A button takes focus as it is pressed, and its page throws it away at the click. */
  const THROWN = `addEventListener('click', (e) => { if (e.detail) e.target.closest('button')?.blur() }, true)`
  /** The same, and no listener after it hears of the focus. */
  const THROWN_UNHEARD = `addEventListener('focus', (e) => e.stopImmediatePropagation(), true); ${THROWN}`
  /** The page keeps focus from a button, and no listener after it hears of the press. */
  const KEPT_OFF_UNHEARD = `addEventListener('mousedown', (e) => {
    if (!e.target.closest('button')) return
    e.preventDefault()
    e.stopImmediatePropagation()
    document.activeElement.blur()
  }, true)`
  /** Pages in a browser that gives a pressed button no focus, whose script meddles with a press or with focus, unheard. */
  const UNHEARD = [
    [
      'gives it focus and throws it away',
      `addEventListener('focus', (e) => e.stopImmediatePropagation(), true)
      addEventListener('click', (e) => {
        const button = e.target.closest('.help-tip-button')
        if (button && e.detail) { button.focus(); button.blur() }
      }, true)`,
    ],
    [
      'prevents the second press alone',
      `for (const type of ['pointerdown', 'mousedown']) addEventListener(type, (e) => {
        if (!e.target.closest('.help-tip-button[aria-expanded=true]')) return
        e.stopImmediatePropagation()
        if (type === 'mousedown') e.preventDefault()
      }, true)`,
    ],
    [
      'prevents each press and makes one up in its place',
      `addEventListener('mousedown', (e) => {
        if (!e.isTrusted || !e.target.closest('.help-tip-button')) return
        e.preventDefault()
        e.stopImmediatePropagation()
        e.target.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))
      }, true)`,
    ],
  ]
  /** Focus goes to the page's field, whichever button is pressed. */
  const ELSEWHERE = `addEventListener('mousedown', (e) => {
    if (!e.target.closest('button')) return
    e.preventDefault()
    document.querySelector('#example-title').focus()
  }, true)`
  /** The page never hears a press let go on the button beneath the tip, so the tip stays open. */
  const STAYS = `addEventListener('mouseup', (e) => { if (e.target.closest('#example-save')) e.stopImmediatePropagation() }, true)`

  /**
   * What the checks answer: the two that open each tip and shut it by the pointer, and the steps of the journey that fail.
   * @param {string} [script] run in the page before its own
   * @param {{ engine: string, platform: string, gives?: boolean }} [as] the browser and the computer the checks are told
   *   of, and whether that browser gives focus to a button that is pressed, as Safari does not
   */
  const ask = async (script, as) => {
    if (script) await page.addInitScript({ content: script })
    const platform = Object.getOwnPropertyDescriptor(process, 'platform')
    assert.ok(platform)
    if (as) {
      const newPage = async () => {
        const blank = await browser.newPage()
        if (!as.gives) await blank.addInitScript({ content: NO_FOCUS })
        return blank
      }
      const told = { browserType: () => ({ name: () => as.engine }), newPage }
      Object.assign(page, { context: () => ({ browser: () => told }) })
      Object.defineProperty(process, 'platform', { ...platform, value: as.platform })
    }
    try {
      /** @param {string} name */
      const open = async (name) => {
        const state = kit.states.find((/** @type {{ name: string }} */ s) => s.name === name)
        await page.goto(new URL(state.path, served.url).href)
        await state.setup({ page })
        return state
      }
      const { keeps } = await open('page-kit-help-tip')
      const byPointer = []
      for (const { name, run } of keeps.functions) if (name.startsWith('open ')) byPointer.push(await run({ page }))
      const journey = kit.journeys.find((/** @type {{ name: string }} */ j) => j.name === 'page-kit-help-tip-order')
      /** @type {string[]} */
      let failed = []
      let passed = false
      await journey.run({
        page,
        open,
        tab: (back = false) => page.keyboard.press(back ? 'Shift+Tab' : 'Tab'),
        record: (/** @type {string} */ _row, /** @type {boolean} */ ok, /** @type {string} */ evidence) => {
          passed = ok
          const steps = JSON.parse(evidence.slice(evidence.indexOf('{')))
          failed = Object.keys(steps).filter((step) => !steps[step].ok)
        },
      })
      assert.equal(passed, failed.length === 0)
      return { byPointer, failed }
    } finally {
      Object.defineProperty(process, 'platform', platform)
    }
  }
  const SAFARI = { engine: 'webkit', platform: 'darwin' }
  const HELD = 'a press held on another control'
  const ESCAPED = 'Escape on another control'
  const KEPT = 'a press kept from the page'

  it('refuse a tip that stays open after a press kept from the page', async () => {
    const { failed } = await ask(STAYS)
    assert.ok(failed.includes(KEPT), failed.join(', '))
  })

  it('refuse an Escape that takes focus from another control', async () => {
    const { byPointer, failed } = await ask(`addEventListener('keydown', (e) => {
      if (e.key === 'Escape') document.querySelector('[aria-controls="example-format"]').focus()
    })`)
    assert.deepEqual({ byPointer, failed }, { byPointer: [true, true], failed: [ESCAPED] })
  })

  it('pass the kit’s tip', async () => {
    assert.deepEqual(await ask(), { byPointer: [true, true], failed: [] })
  })

  for (const as of [undefined, { engine: 'chromium', platform: 'darwin' }, { engine: 'webkit', platform: 'linux' }, { engine: 'firefox', platform: 'linux' }]) {
    it(`refuse a button that is pressed and takes no focus in ${as ? `${as.engine} on ${as.platform}` : 'the gate’s browser'}`, async () => {
      const { byPointer, failed } = await ask(NO_FOCUS, as)
      assert.deepEqual(byPointer, [false, false])
      assert.ok([HELD, KEPT].every((step) => failed.includes(step)), failed.join(', '))
    })
  }

  for (const as of [SAFARI, { engine: 'firefox', platform: 'darwin' }]) {
    it(`pass one in ${as.engine} on a Mac, where it need not`, async () => {
      assert.deepEqual(await ask(NO_FOCUS, as), { byPointer: [true, true], failed: [] })
    })
    for (const [what, script, gives] of /** @type {[string, string, boolean][]} */ ([
      ['that takes focus and has it thrown away', THROWN, true],
      ['that takes focus and has it thrown away, unheard', THROWN_UNHEARD, true],
      ['whose page keeps focus from it', KEPT_OFF, true],
      ['whose page keeps focus from it, unheard', KEPT_OFF_UNHEARD, true],
      ['whose page keeps focus from it, though the browser gives none', KEPT_OFF, false],
      ['whose page keeps focus from it, unheard, though the browser gives none', KEPT_OFF_UNHEARD, false],
      ['whose page gives it focus and throws it away, though the browser gives none', `${THROWN}; addEventListener('click', (e) => e.detail && e.target.closest('button')?.focus(), true); ${THROWN}`, false],
    ])) {
      it(`refuse one in ${as.engine} on a Mac ${what}`, async () => {
        const { byPointer, failed } = await ask(script, { ...as, gives })
        assert.deepEqual(byPointer, [false, false])
        assert.ok(failed.includes(KEPT), failed.join(', '))
      })
    }
    for (const [what, script] of UNHEARD) {
      it(`refuse one in ${as.engine} on a Mac whose page ${what}, unheard`, async () => {
        const { byPointer } = await ask(`${script}\n${NO_FOCUS}`, as)
        assert.deepEqual(byPointer, [false, false])
      })
    }
    it(`refuse one in ${as.engine} on a Mac that sends focus to another control`, async () => {
      const { byPointer, failed } = await ask(ELSEWHERE, as)
      assert.deepEqual(byPointer, [false, false])
      assert.ok(failed.includes(HELD) && failed.includes(ESCAPED), failed.join(', '))
    })
    it(`refuse a tip that stays open in ${as.engine} on a Mac after a press kept from the page`, async () => {
      const { failed } = await ask(`${NO_FOCUS}\n${STAYS}`, as)
      assert.ok(failed.includes(KEPT), failed.join(', '))
    })
  }
})
