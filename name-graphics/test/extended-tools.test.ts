/**
 * Two of the accessibility pack's extended tools as Name Graphics departs
 * from canon v5.0.3 after the owner's first extended run (VNG-15,
 * 2026-11-30). The invariants: the touch probe (`tools/a11y-touch.mjs`)
 * takes an address that differs only in its fragment, as the skip link's
 * `#main` makes, for the same page, and any other change for a navigation,
 * a slow document the last click requested and that is still pending
 * included, and a failure to read the journey's counters with no navigation
 * requested is the journey's error, run in Chromium under Playwright's Pixel
 * 7 descriptor as the tool runs it; and the VoiceOver tool (`tools/a11y-vo.mjs`) keeps the last line of an
 * error's cause, osascript's own, in a journey's reason, and steps out once when its entry
 * went inside an item of the page by VoiceOver's own hint, as Chromium's did into the skip link, or errs. Nothing here starts
 * VoiceOver.
 */

import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

import { describe, expect, it } from 'vitest'

const root = join(import.meta.dirname, '..')

/** One of the pack's tools, by the path the command runs it from. */
const tool = async <T>(file: string) =>
  (await import(pathToFileURL(join(root, 'tools', file)).href)) as T

describe('the touch probe', () => {
  it('takes a move to a fragment for the same page, and anything else for a navigation', async () => {
    const { samePage } = await tool<{ samePage: (a: string, b: string) => boolean }>('a11y-touch.mjs')
    const page = 'http://127.0.0.1:4181/UoN-Video-Tools/name-graphics/'
    expect(samePage(`${page}#main`, page)).toBe(true)
    expect(samePage(`${page}#main`, `${page}#top`)).toBe(true)
    expect(samePage(page, page)).toBe(true)
    expect(samePage(`${page}other/`, page)).toBe(false)
    expect(samePage(`${page}?q=1#main`, page)).toBe(false)
    expect(samePage('http://127.0.0.1:4180/UoN-Video-Tools/name-graphics/#main', page)).toBe(false)
  })
})

/** The touch probe's journey on one open page, as the tool runs it per state. */
type MixedInput = (page: unknown) => Promise<{ lost?: string[]; note?: string }>

/** Playwright's library, as the pack's tools load it, as far as these tests use it. */
interface Library {
  chromium: { launch: () => Promise<Browser> }
  devices: Record<string, object>
}
interface Browser {
  newContext: (options: object) => Promise<{ newPage: () => Promise<Page> }>
  close: () => Promise<void>
}
interface Page {
  goto: (url: string) => Promise<unknown>
  evaluate: (fn: () => unknown) => Promise<unknown>
}

/** Small pages to probe: one whose control moves to a fragment, and two whose last control leaves. */
const PAGES: Record<string, string> = {
  '/fragment': '<a href="#main">Skip to main content</a><main id="main" tabindex="-1"><h1>Title</h1></main>',
  '/slow-last': '<button type="button">One</button> <a href="/slow">Two</a>',
  '/fast-last': '<button type="button">One</button> <a href="/other">Two</a>',
  '/other': '<p>Another page</p>',
}
const STYLE = '<style>a, button { display: inline-block; min-width: 48px; min-height: 48px; margin: 8px; }</style>'

describe('the touch probe in a browser', () => {
  it('passes a move to a fragment and fails a click that leaves, slow or fast', async () => {
    const { mixedInput } = await tool<{ mixedInput: MixedInput }>('a11y-touch.mjs')
    const { playwrightLib } = await tool<{ playwrightLib: (root: string) => Promise<Library> }>(
      'a11y-extended.mjs',
    )
    const pw = await playwrightLib(root)
    const server = createServer((req, res) => {
      const body = PAGES[req.url ?? '']
      if (req.url === '/slow') {
        setTimeout(() => res.end('<p>Late</p>'), 5_000)
        return
      }
      res.writeHead(body ? 200 : 404, { 'content-type': 'text/html' })
      res.end(`<!doctype html><title>Probe</title>${STYLE}${body ?? ''}`)
    })
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
    const origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
    const browser = await pw.chromium.launch()
    try {
      const context = await browser.newContext({ ...pw.devices['Pixel 7'] })
      const probe = async (path: string) => {
        const page = await context.newPage()
        await page.goto(origin + path)
        return mixedInput(page)
      }
      expect(await probe('/fragment')).toEqual({ lost: [] })
      expect((await probe('/slow-last')).lost).toEqual(['the page navigated during the journey'])
      expect((await probe('/fast-last')).lost).toContain('the page navigated during the journey')
      // A failed read of the counters with no navigation requested is the journey's error, not a navigation.
      const page = await context.newPage()
      await page.goto(`${origin}/fragment`)
      const closing = new Proxy(page, {
        get(target, key) {
          const value: unknown = Reflect.get(target, key)
          if (key === 'evaluate')
            return (fn: () => unknown) =>
              String(fn).includes('?? null')
                ? Promise.reject(new Error('page.evaluate: Target page, context or browser has been closed'))
                : target.evaluate(fn)
          return typeof value === 'function' ? (value as (...a: unknown[]) => unknown).bind(target) : value
        },
      })
      await expect(mixedInput(closing)).rejects.toThrow(/has been closed/)
    } finally {
      await browser.close()
      server.closeAllConnections()
      server.close()
    }
  }, 60_000)
})

describe("the VoiceOver tool's reasons", () => {
  it("keep what macOS answered, from the error's cause", async () => {
    const { msg } = await tool<{ msg: (e: unknown) => string }>('a11y-vo.mjs')
    const refused = new Error('Command failed: /usr/bin/osascript\n117:125: execution error: Not authorized to send Apple events to Chromium. (-1743)\n')
    expect(msg(new Error('Unable to activate application: Chromium', { cause: refused }))).toBe(
      'Unable to activate application: Chromium — 117:125: execution error: Not authorized to send Apple events to Chromium. (-1743)',
    )
    const late = new Error('osascript did not exit within its timeout: AppleEvent timed out. (-1712)')
    expect(msg(new Error('Unable to activate application: Playwright', { cause: late }))).toMatch(/\(-1712\)$/)
    expect(msg(new Error('VoiceOver did not start\nat line two'))).toBe('VoiceOver did not start')
  })
})

/** Where the stand-in VoiceOver's cursor is: on the web area, on the page's first item, inside it, or elsewhere. */
type Depth = 'area' | 'item' | 'inside' | 'toolbar'

/** How a stand-in's entry and step out behave, where a case departs from what the owner's second run heard. */
interface Script {
  /** What interacting with the web area says; WebKit's, as heard, by default. */
  entry?: string
  /** What stepping out of the item says, and where it leaves the cursor; Chromium's, as expected, by default. */
  out?: { said: string[]; to: Depth }
}

const WEBKIT_ENTRY = [
  'In Video Name Graphics web content link Skip to main content',
  'link Skip to main content. You are currently on a link, inside web content.',
]
const CHROMIUM_ENTRY =
  'In link Skip to main content Skip to main content. You are currently on a selectable text, inside a link.'

/**
 * A stand-in VoiceOver over the page's first item, the skip link, as the owner's second run heard it (2026-11-30):
 * WebKit's entry interacts with the web content from its edge, Chromium's from the link, which it enters.
 */
function standIn(start: Depth, script: Script = {}) {
  let at = start
  const log: string[] = []
  const calls: string[] = []
  const say = (...p: string[]) => {
    log.push(...p)
    return Promise.resolve()
  }
  const items: Record<Depth, string> = {
    area: 'Video Name Graphics',
    item: 'Skip to main content',
    inside: 'Skip to main content',
    toolbar: 'Back',
  }
  const vo = {
    keyboardCommands: { jumpToLeftEdge: 'jumpToLeftEdge' },
    itemText: () => Promise.resolve(items[at]),
    spokenPhraseLog: () => Promise.resolve([...log]),
    lastSpokenPhrase: () => Promise.resolve(log.at(-1) ?? ''),
    clearSpokenPhraseLog: () => {
      log.length = 0
      return Promise.resolve()
    },
    perform: () => {
      calls.push('perform')
      return Promise.resolve()
    },
    next: () => Promise.resolve(),
    interact: () => {
      calls.push('interact')
      if (at === 'area') {
        at = 'item'
        return script.entry ? say(script.entry) : say(...WEBKIT_ENTRY)
      }
      at = 'inside'
      return say(CHROMIUM_ENTRY)
    },
    stopInteracting: () => {
      calls.push('stopInteracting')
      const out = script.out ?? { said: ['Out of link link Skip to main content'], to: 'item' }
      at = out.to
      return say(...out.said)
    },
  }
  const body = {
    innerText: () =>
      Promise.resolve('Skip to main content Video Name Graphics Make a name graphic for your video'),
    waitFor: () => Promise.resolve(),
    focus: () => Promise.resolve(),
  }
  const page = {
    title: () => Promise.resolve('Video Name Graphics'),
    bringToFront: () => Promise.resolve(),
    locator: () => body,
  }
  return { vo, page, calls, log, at: () => at }
}

describe("the VoiceOver tool's entry into the page", () => {
  type Entry = (
    activate: (app: string) => Promise<void>,
    vo: unknown,
    page: unknown,
    engine: string,
  ) => Promise<{ tries: number; entry: string[] | null; recovery: string[] }>
  const activate = () => Promise.resolve()
  const entering = async () => (await tool<{ toWebContent: Entry }>('a11y-vo.mjs')).toWebContent

  it('leaves an entry inside the web content where it is, as WebKit enters', async () => {
    const s = standIn('area')
    await expect((await entering())(activate, s.vo, s.page, 'webkit')).resolves.toEqual({
      tries: 1,
      entry: null,
      recovery: [],
    })
    expect(s.at()).toBe('item')
    expect(s.calls).not.toContain('stopInteracting')
  })

  it('leaves an entry with no hint where it is, its journey judging it', async () => {
    const s = standIn('area', { entry: 'In Video Name Graphics link Skip to main content' })
    await expect((await entering())(activate, s.vo, s.page, 'webkit')).resolves.toMatchObject({ entry: null })
    expect(s.calls).not.toContain('stopInteracting')
  })

  it('steps out of the link Chromium entered, the entry kept for step 0 and the step out apart', async () => {
    const s = standIn('item')
    await expect((await entering())(activate, s.vo, s.page, 'chromium')).resolves.toEqual({
      tries: 1,
      entry: [CHROMIUM_ENTRY],
      recovery: ['Out of link link Skip to main content'],
    })
    expect(s.at()).toBe('item')
    expect(s.calls).toEqual(['interact', 'perform', 'stopInteracting'])
    expect(s.log).toEqual([])
  })

  it("takes a step out that says where it landed, inside the web content, as one entry or as two", async () => {
    for (const said of [
      ['Out of link', 'link Skip to main content. You are currently on a link, inside web content.'],
      ['Out of link. link Skip to main content. You are currently on a link, inside web content.'],
      ['Out of link link Skip to main content You are currently on a link, inside web content.'],
    ]) {
      const s = standIn('item', { out: { said, to: 'item' } })
      await expect((await entering())(activate, s.vo, s.page, 'chromium')).resolves.toEqual({
        tries: 1,
        entry: [CHROMIUM_ENTRY],
        recovery: said,
      })
    }
  })

  it('fails an entry when the step out left the web content, stayed inside, or was not heard leaving', async () => {
    for (const out of [
      { said: ['Out of web content'], to: 'area' as const },
      { said: ['Out of link'], to: 'area' as const },
      { said: ['Out of link'], to: 'toolbar' as const },
      { said: [], to: 'inside' as const },
      { said: ['Out of link', 'You are currently on a selectable text, inside a link.'], to: 'inside' as const },
      { said: ['Skip to main content'], to: 'item' as const },
      { said: ['Out of Video Name Graphics web content. You are currently on a web content.'], to: 'area' as const },
      { said: ['Out of link. Skip to main content. You are currently on a selectable text, inside a link.'], to: 'inside' as const },
    ]) {
      const s = standIn('item', { out })
      await expect((await entering())(activate, s.vo, s.page, 'chromium')).rejects.toThrow(
        /stepping out did not land on that item/,
      )
    }
  })
})
