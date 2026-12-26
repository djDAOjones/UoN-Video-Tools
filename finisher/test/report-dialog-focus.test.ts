/**
 * Report a problem in a very short window, in Chromium (VH-269): whichever
 * control has focus stands whole in what the dialog shows, its ring with it,
 * and stays so as the window shrinks or the message box is enlarged.
 *
 * The dialog is the page's own markup, stylesheets and script, on a page
 * without the rest of the tool, which reads nothing here. The words are
 * filled in English by the markup. The whole page, in Chromium, Firefox and
 * WebKit, with the pixels of each ring, is the journey `report-outline-whole`
 * in tests/a11y/project.mjs, run by hand.
 */

import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { type Browser, chromium, type Page } from '@playwright/test'
import { build } from 'vite'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

const ROOT = resolve(import.meta.dirname, '..')
const read = (path: string): string => readFileSync(resolve(ROOT, path), 'utf8')

const MESSAGE = '#feedback-message'
const SHEETS = ['../shared/styles/tokens.carbon.css', '../shared/brand/uon/tokens.css', 'src/styles/app.css']

/** The room a box has inside what the dialog shows, in px: below nought where it is cut. */
interface Room {
  on: string
  height: number
  ring: number
  label: number
  error: number
}

let browser: Browser
let page: Page
let markup = ''

beforeAll(async () => {
  const built = await build({
    root: ROOT,
    configFile: false,
    logLevel: 'silent',
    build: { write: false, minify: false, lib: { entry: 'src/ui/keep-focus-whole.ts', formats: ['iife'], name: 'kept' } },
  })
  const [output] = [built].flat()
  if (!output || !('output' in output)) throw new Error('the script was not built')
  const styles = SHEETS.map((path) => read(path).replace(/@import [^;]+;/g, '')).join('\n')
  const dialog = /<dialog class="dialog"[\s\S]*?<\/dialog>/.exec(read('index.html'))?.[0] ?? ''
  markup = `<!doctype html><html lang="en-GB"><title>Report</title><style>${styles}</style><body><p>Page</p>${dialog}<script>${output.output[0].code}</script></body></html>`
  browser = await chromium.launch()
  page = await browser.newPage()
}, 60_000)

afterAll(() => browser?.close())

/** The report opened in a window of this size, its details filled as a report's are, and as after a failed send or not. */
async function open(width: number, height: number, { failed = false, script = true } = {}): Promise<void> {
  await page.setViewportSize({ width, height })
  await page.setContent(markup)
  await page.evaluate(
    ({ failed, script }) => {
      const dialog = document.querySelector('dialog')!
      const { kept } = window as unknown as { kept: { keepFocusWhole(dialog: HTMLDialogElement): void } }
      document.querySelector('#feedback-details')!.textContent = 'A line of the details\n'.repeat(30)
      if (script) kept.keepFocusWhole(dialog)
      dialog.showModal()
      if (!failed) return
      // As main.ts answers a send with no message: from the button, back to the box.
      document.querySelector<HTMLElement>('button[type=submit]')!.focus()
      document.querySelector('#feedback-message-error')!.removeAttribute('hidden')
      const message = document.querySelector<HTMLElement>('#feedback-message')!
      message.setAttribute('aria-invalid', 'true')
      message.focus()
    },
    { failed, script },
  )
}

/** Where focus is and the room round it, once the page is still. */
const room = (): Promise<Room> =>
  page.evaluate(async () => {
    for (let i = 0; i < 3; i += 1) await new Promise((next) => requestAnimationFrame(next))
    const dialog = document.querySelector('dialog')!
    const control = document.activeElement!
    const style = getComputedStyle(control)
    const top = dialog.getBoundingClientRect().top + dialog.clientTop
    const left = dialog.getBoundingClientRect().left + dialog.clientLeft
    const inside = (element: Element, by = 0): number => {
      const box = element.getBoundingClientRect()
      return Math.min(box.top - by - top, top + dialog.clientHeight - box.bottom - by, box.left - by - left, left + dialog.clientWidth - box.right - by)
    }
    return {
      on: control.id || control.tagName.toLowerCase(),
      height: control.getBoundingClientRect().height,
      ring: style.outlineStyle === 'none' ? Number.NaN : inside(control, parseFloat(style.outlineWidth) + parseFloat(style.outlineOffset)),
      label: inside(document.querySelector('label[for=feedback-message]')!),
      error: inside(document.querySelector('#feedback-message-error')!),
    }
  })

const scrolled = (): Promise<number> => page.locator('dialog').evaluate((dialog) => dialog.scrollTop)
const scrollTo = (top: number): Promise<number> =>
  page.locator('dialog').evaluate((dialog, to) => (dialog.scrollTop = to), top)
const resize = async (width: number, height: number): Promise<Room> => {
  await page.setViewportSize({ width, height })
  return room()
}

const SMALLEST = [[320, 162], [401, 162], [1280, 162]] as const
const SHORT = [...SMALLEST, [320, 200], [320, 244], [320, 254], [320, 256], [320, 300], [401, 300], [401, 400], [1280, 400]] as const

describe('Report a problem in a short window (VH-269)', () => {
  beforeEach(async () => page.mouse.move(0, 0))

  it.each(SHORT)('opens at %i by %i with the message, its ring and its label whole in view', async (width, height) => {
    await open(width, height)
    const now = await room()
    expect(now.on).toBe('feedback-message')
    expect(now.ring).toBeGreaterThanOrEqual(0)
    expect(now.label).toBeGreaterThanOrEqual(0)
    // Nothing to scroll sideways for (WCAG 1.4.10).
    expect(await page.locator('dialog').evaluate((dialog) => dialog.scrollWidth - dialog.clientWidth)).toBe(0)
  })

  it.each(SHORT)('shows the error with the message after a send with none, at %i by %i', async (width, height) => {
    await open(width, height, { failed: true })
    const now = await room()
    expect(now.on).toBe('feedback-message')
    expect(Math.min(now.ring, now.label, now.error)).toBeGreaterThanOrEqual(0)
  })

  it.each(SMALLEST)('shows every control the keyboard reaches whole at %i by %i, both ways', async (width, height) => {
    await open(width, height)
    await page.locator('details').evaluate((details: HTMLDetailsElement) => (details.open = true))
    const reached: Room[] = []
    for (const key of ['Tab', 'Shift+Tab'])
      for (let i = 0; i < 5; i += 1) {
        await page.keyboard.press(key)
        reached.push(await room())
      }
    const controls = ['summary', 'feedback-details', 'button', 'feedback-copy', 'feedback-close']
    expect(reached.map(({ on }) => on)).toEqual([...controls, ...controls.slice(0, -1).reverse(), 'feedback-message'])
    expect(reached.filter(({ ring }) => !(ring >= 0))).toEqual([])
  })

  it.each([
    [320, 254, 244],
    [320, 400, 300],
    [320, 568, 162],
    [401, 500, 162],
    [1280, 800, 300],
  ])('keeps the ring whole as a window %i wide shrinks from %i to %i', async (width, from, to) => {
    await open(width, from)
    expect((await room()).ring).toBeGreaterThanOrEqual(0)
    expect((await resize(width, to)).ring).toBeGreaterThanOrEqual(0)
  })

  // Each size as soon as the last is drawn, so the browser tells of the script's own scroll only after the next change.
  it.each([
    [320, [300, 162]],
    [320, [300, 290, 280, 270, 260, 250, 240, 230, 220, 210, 200]],
    [401, [350, 300, 340, 250, 162]],
  ] as const)('keeps the ring whole through a run of sizes %i wide: %j', async (width, heights) => {
    await open(width, 400)
    await room()
    await page.evaluate((sizes) => {
      // The dialog's own height stands for the window's, which no page can set in one frame and again in the next.
      const dialog = document.querySelector('dialog')!
      return new Promise<void>((done) => {
        const next = (i: number): void => {
          const height = sizes[i]
          if (height === undefined) return done()
          dialog.style.setProperty('--dialog-shown', `${height - 34}px`)
          dialog.style.maxHeight = `${height - 32}px`
          again(i + 1)
        }
        const again = (i: number): void => void requestAnimationFrame(() => setTimeout(() => next(i)))
        again(0)
      })
    }, heights)
    expect((await room()).ring).toBeGreaterThanOrEqual(0)
  })

  it('keeps a ring whole that a key showed on a control the pointer chose', async () => {
    await open(320, 568)
    await room()
    await page.locator('summary').click()
    expect((await room()).ring).toBeNaN()
    await page.keyboard.press('Space')
    await room()
    await scrollTo((await scrolled()) + 20)
    const before = await room()
    expect(before.on).toBe('summary')
    expect(before.ring).toBeGreaterThanOrEqual(0)
    expect((await resize(320, 300)).ring).toBeGreaterThanOrEqual(0)
  })

  it.each([['the end', 10_000, 0], ['the end, a wheel turned there', 10_000, 200], ['the button’s own place', 0, 0]])(
    'keeps a button whole as both boxes above it shrink with the window, scrolled to %s',
    async (_where, by, turn) => {
      await open(320, 274)
      await page.locator(MESSAGE).evaluate((message: HTMLElement) => (message.style.height = '400px'))
      await page.locator('details').evaluate((details: HTMLDetailsElement) => (details.open = true))
      for (let i = 0; i < 4; i += 1) await page.keyboard.press('Tab')
      await room()
      if (by > 0) await scrollTo(by)
      // It scrolls nothing at the end, so the browser never says that it is over.
      await page.mouse.move(160, 137)
      if (turn > 0) await page.mouse.wheel(0, turn)
      const before = await room()
      expect(before.on).toBe('feedback-copy')
      expect(before.ring).toBeGreaterThanOrEqual(0)
      for (const height of [162, 274, 200]) {
        const now = await resize(320, height)
        expect(now.on, `${height}`).toBe('feedback-copy')
        expect(now.ring, `${height}`).toBeGreaterThanOrEqual(0)
      }
    },
  )

  it('keeps the ring whole, to a pixel of the screen, where the display is scaled', async () => {
    for (const deviceScaleFactor of [1.1, 1.25, 1.5]) {
      const zoomed = await browser.newPage({ deviceScaleFactor })
      const whole = page
      page = zoomed
      try {
        await open(320, 301)
        expect((await room()).ring, `opened at ${deviceScaleFactor}`).toBeGreaterThanOrEqual(0)
        for (const height of [293, 280, 262, 251, 240]) expect((await resize(320, height)).ring, `${height} at ${deviceScaleFactor}`).toBeGreaterThanOrEqual(0)
      } finally {
        page = whole
        await zoomed.close()
      }
    }
  })

  it.each([[320, 200], [320, 300], [401, 300], [1280, 800]])(
    'moves nothing as the message box is dragged larger at %i by %i, and shows it whole when let go',
    async (width, height) => {
      await open(width, height)
      const { height: before } = await room()
      const at = await scrolled()
      const box = (await page.locator(MESSAGE).boundingBox())!
      const [x, y] = [box.x + box.width - 4, box.y + box.height - 4]
      await page.mouse.move(x, y)
      await page.mouse.down()
      await page.mouse.move(x, y + 600, { steps: 6 })
      await room()
      expect(await scrolled()).toBe(at)
      await page.mouse.up()
      const after = await room()
      // At 200 px the box is at its most already: its label and its error are left their lines.
      if (height > 200) expect(after.height).toBeGreaterThan(before)
      expect(after.ring).toBeGreaterThanOrEqual(0)
    },
  )

  it('leaves the person’s own scroll alone, as the window then changes size and as it takes focus back', async () => {
    await open(320, 300)
    await room()
    expect(await scrolled()).toBeGreaterThan(0)
    await scrollTo(0)
    expect((await room()).ring).toBeLessThan(0)
    for (const height of [299, 260, 320]) await resize(320, height)
    expect(await scrolled()).toBe(0)
    // The window taking focus back gives it to the control that had it.
    await page.locator(MESSAGE).evaluate((message) => message.dispatchEvent(new FocusEvent('focusin', { bubbles: true })))
    await room()
    expect(await scrolled()).toBe(0)
    // Focus that leaves and comes back is new.
    await page.keyboard.press('Tab')
    await page.keyboard.press('Shift+Tab')
    expect((await room()).ring).toBeGreaterThanOrEqual(0)
  })

  it('moves nothing while the pointer is pressed on a message box partly out of view', async () => {
    await open(320, 300)
    await room()
    await page.keyboard.press('Tab')
    // The new focus is answered in its own frame, so the scroll comes after it.
    await room()
    await scrollTo(0)
    const box = (await page.locator(MESSAGE).boundingBox())!
    await page.mouse.move(box.x + 20, box.y + 20)
    await page.mouse.down()
    expect((await room()).ring).toBeLessThan(0)
    expect(await scrolled()).toBe(0)
    await page.mouse.up()
    const now = await room()
    expect(now.on).toBe('feedback-message')
    expect(now.ring).toBeGreaterThanOrEqual(0)
  })

  it('leaves the person’s scroll alone when they make it with the pointer pressed', async () => {
    // As they drag the message box a little larger, its ring still whole, and look on to the buttons.
    await open(320, 500)
    await page.locator('details').evaluate((details: HTMLDetailsElement) => (details.open = true))
    await scrollTo(0)
    const before = await room()
    expect(before.ring).toBeGreaterThanOrEqual(0)
    const box = (await page.locator(MESSAGE).boundingBox())!
    const [x, y] = [box.x + box.width - 4, box.y + box.height - 4]
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x, y + 16, { steps: 4 })
    expect((await room()).height).toBeGreaterThan(before.height)
    await scrollTo(10_000)
    expect((await room()).ring).toBeLessThan(0)
    const at = await scrolled()
    await page.mouse.up()
    await room()
    expect(await scrolled()).toBe(at)

    // As they press on a message box partly out of view.
    await open(320, 300)
    await page.keyboard.press('Tab')
    await room()
    await scrollTo(0)
    const cut = (await page.locator(MESSAGE).boundingBox())!
    await page.mouse.move(cut.x + 20, cut.y + 20)
    await page.mouse.down()
    await room()
    await scrollTo(5)
    await room()
    await page.mouse.up()
    expect((await room()).on).toBe('feedback-message')
    expect(await scrolled()).toBe(5)
  })

  it.each([
    ['the pointer pressed', true, 0],
    ['no pointer pressed', false, 0],
    ['the pointer pressed, by a little', true, 60],
  ])('leaves the person’s scroll alone when the box changes size in the same frame, with %s', async (_how, isPressed, to) => {
    await open(320, 300)
    const message = page.locator(MESSAGE)
    await message.evaluate((box: HTMLElement) => (box.style.height = '144px'))
    expect((await room()).ring).toBeGreaterThanOrEqual(0)
    const box = (await message.boundingBox())!
    await page.mouse.move(box.x + 20, box.y + 40)
    if (isPressed) await page.mouse.down()
    await room()
    await message.evaluate((box: HTMLElement, top) => {
      box.style.height = '128px'
      box.closest('dialog')!.scrollTop = top
    }, to)
    await room()
    if (isPressed) await page.mouse.up()
    await room()
    expect(await scrolled()).toBe(to)
  })

  it('keeps a button whole as the window is resized twice before the page is told', async () => {
    await open(700, 241)
    await page.locator('details').evaluate((details: HTMLDetailsElement) => (details.open = true))
    for (let i = 0; i < 5; i += 1) await page.keyboard.press('Tab')
    const before = await room()
    expect(before.on).toBe('feedback-close')
    expect(before.ring).toBeGreaterThanOrEqual(0)
    for (let i = 0; i < 12; i += 1) {
      const height = 200 + 7 * i
      await Promise.all([page.setViewportSize({ width: 700, height: 520 }), page.setViewportSize({ width: 700, height })])
      const now = await room()
      expect(now.on, `${height}`).toBe('feedback-close')
      expect(now.ring, `${height}`).toBeGreaterThanOrEqual(0)
      // And put back to the size it had, so that nothing in the page has changed size.
      await Promise.all([page.setViewportSize({ width: 700, height: 520 }), page.setViewportSize({ width: 700, height })])
      const again = await room()
      expect(again.on, `${height} again`).toBe('feedback-close')
      expect(again.ring, `${height} again`).toBeGreaterThanOrEqual(0)
    }
  })

  it.each([
    ['at the dialog’s end', '#feedback-close', 0],
    ['over the details, which scroll instead of the dialog', '#feedback-details', 10],
  ])('keeps a button whole as the window is resized twice, after a wheel turned %s', async (_where, over, short) => {
    await open(700, 241)
    await page.locator('details').evaluate((details: HTMLDetailsElement) => (details.open = true))
    for (let i = 0; i < 5; i += 1) await page.keyboard.press('Tab')
    await room()
    for (let i = 0; i < 12; i += 1) {
      const height = 200 + 7 * i
      const at = await page.locator('dialog').evaluate((dialog, by) => {
        document.querySelector('#feedback-details')!.scrollTop = 0
        return (dialog.scrollTop = dialog.scrollHeight - dialog.clientHeight - by)
      }, short)
      const before = await room()
      expect(before.on).toBe('feedback-close')
      expect(before.ring).toBeGreaterThanOrEqual(0)
      const box = (await page.locator(over).boundingBox())!
      await page.mouse.move(box.x + 20, box.y + box.height - 10)
      await page.mouse.wheel(0, 200)
      if (short > 0) await page.waitForFunction(() => document.querySelector('#feedback-details')!.scrollTop > 0)
      await room()
      expect(await scrolled()).toBe(at)
      await Promise.all([page.setViewportSize({ width: 700, height: 520 }), page.setViewportSize({ width: 700, height })])
      const now = await room()
      expect(now.on, `${height}`).toBe('feedback-close')
      expect(now.ring, `${height}`).toBeGreaterThanOrEqual(0)
    }
  })

  it('keeps a button whole that came back into view as the message box was dragged smaller', async () => {
    await open(700, 518)
    await page.locator(MESSAGE).evaluate((message: HTMLElement) => (message.style.height = '300px'))
    for (let i = 0; i < 3; i += 1) await page.keyboard.press('Tab')
    await room()
    await scrollTo(0)
    expect((await room()).ring).toBeLessThan(0)
    const box = (await page.locator(MESSAGE).boundingBox())!
    const [x, y] = [box.x + box.width - 4, box.y + box.height - 4]
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x, y - 200, { steps: 6 })
    await page.mouse.up()
    // The handle takes no focus, and nothing has scrolled.
    const now = await room()
    expect(now.on).toBe('feedback-copy')
    expect(now.ring).toBeGreaterThanOrEqual(0)
    expect(await scrolled()).toBe(0)
    const after = await resize(700, 300)
    expect(after.on).toBe('feedback-copy')
    expect(after.ring).toBeGreaterThanOrEqual(0)
  })

  it('leaves the person’s turn of the wheel alone as the window changes size', async () => {
    for (const height of [299, 280, 260, 240, 220, 200]) {
      await open(320, 300)
      expect((await room()).ring).toBeGreaterThanOrEqual(0)
      const box = (await page.locator(MESSAGE).boundingBox())!
      await page.mouse.move(box.x + 20, box.y - 20)
      await Promise.all([page.mouse.wheel(0, -200), page.setViewportSize({ width: 320, height })])
      await page.waitForFunction(() => document.querySelector('dialog')!.scrollTop === 0)
      await room()
      expect(await scrolled(), `${height}`).toBe(0)
    }
  })

  it('heeds a scroll the person makes a pixel at a time', async () => {
    await open(320, 300)
    await room()
    const start = await scrolled()
    const walk = async (from: number, to: number): Promise<void> => {
      for (let top = from; top !== to; top += Math.sign(to - from)) {
        await scrollTo(top + Math.sign(to - from))
        await page.evaluate(() => new Promise((next) => requestAnimationFrame(next)))
      }
    }
    await walk(start, 0)
    for (const height of [299, 260, 320, 300]) await resize(320, height)
    expect(await scrolled()).toBe(0)
    // Back to where the ring is just whole, by the last pixel of all.
    await walk(0, start)
    expect((await room()).ring).toBeGreaterThanOrEqual(0)
    expect((await resize(320, 162)).ring).toBeGreaterThanOrEqual(0)
  })

  it('is the dialog it was without the script, but for its two boxes', async () => {
    await open(320, 300, { script: false })
    expect((await room()).ring).toBeLessThan(0)
    expect(await scrolled()).toBe(0)
  })

  it('leaves both boxes their size where the window has room', async () => {
    for (const [width, height, tall] of [[320, 256, 128], [401, 300, 170], [1280, 800, 170]] as const) {
      await open(width, height)
      expect((await room()).height).toBe(tall)
      await page.locator('details').evaluate((details: HTMLDetailsElement) => (details.open = true))
      expect(await page.locator('#feedback-details').evaluate((box) => box.getBoundingClientRect().height)).toBe(Math.min(224, height - 50))
    }
  })

  it('is what the page starts with', () => {
    expect(read('src/main.ts')).toContain('\nkeepFocusWhole(feedbackDialog)\n')
  })
})
