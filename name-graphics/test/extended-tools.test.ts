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
 * went inside an item of the page by VoiceOver's own hint, as Chromium's did into the skip link, or errs; its entry takes
 * the cursor on an item the page has, by its name and role, and a journey whose entry missed the page runs once more in a
 * new browser. Nothing here starts VoiceOver.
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
  setContent: (html: string) => Promise<unknown>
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

/** Where the stand-in VoiceOver's cursor is: on the web area, on the page's first item, inside it, on the next item, or elsewhere. */
type Depth = 'area' | 'item' | 'inside' | 'next' | 'toolbar'

/** How a stand-in's entry and step out behave, where a case departs from what the owner's second run heard. */
interface Script {
  /** What interacting with the web area says; WebKit's, as heard, by default. */
  entry?: string
  /** What stepping out of the item says, and where it leaves the cursor; Chromium's, as the owner's third run heard it, by default. */
  out?: { said: readonly string[]; to: Depth }
  /** What interacting with the page's first item says; Chromium's, as heard, by default. */
  inside?: string
  /** Another page: its title, its text, and the cursor's text at each depth it changes. */
  page?: { title: string; text: string; items: Partial<Record<Depth, string>>; elements?: number }
  /** Where each move from the browser's toolbar takes the cursor; without it, a move stays in the toolbar. */
  way?: readonly Depth[]
}

/** What VoiceOver says on reaching each place by a move, the page's as the owner's runs heard them. */
const REACHED: Record<Depth, string> = {
  area: 'Video Name Graphics web content',
  item: 'link Skip to main content',
  inside: 'Skip to main content',
  next: 'Make a name graphic for your video',
  toolbar: 'Location edit text',
}

const WEBKIT_ENTRY = [
  'In Video Name Graphics web content link Skip to main content',
  'link Skip to main content. You are currently on a link, inside web content.',
]
const CHROMIUM_ENTRY =
  'In link Skip to main content Skip to main content. You are currently on a selectable text, inside a link.'
/** Chromium's step out of the skip link, as the owner's third run heard it (2026-11-30, every Chromium journey). */
const CHROMIUM_OUT = 'Out of link Skip to main content'

/**
 * A stand-in VoiceOver over the page's first item, the skip link, as the owner's second and third runs heard it
 * (2026-11-30): WebKit's entry interacts with the web content from its edge, Chromium's from the link, which it enters.
 * The cursor's text on an item is its name and then its role, as the third run's error recorded it; inside the link it
 * is the name alone.
 */
function standIn(start: Depth, script: Script = {}) {
  let at = start
  let moved = 0
  const log: string[] = []
  const calls: string[] = []
  const say = (...p: string[]) => {
    log.push(...p)
    return Promise.resolve()
  }
  const items: Record<Depth, string> = {
    area: 'Video Name Graphics',
    item: 'Skip to main content link',
    inside: 'Skip to main content',
    next: 'Make a name graphic for your video text',
    toolbar: 'Back',
    ...script.page?.items,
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
    next: () => {
      calls.push('next')
      const to = script.way?.[moved++]
      if (!to) return at === 'toolbar' ? say(REACHED.toolbar) : Promise.resolve()
      at = to
      return say(REACHED[to])
    },
    interact: () => {
      calls.push('interact')
      if (at === 'toolbar') return say('In toolbar')
      if (at === 'area') {
        at = 'item'
        return script.entry ? say(script.entry) : say(...WEBKIT_ENTRY)
      }
      at = 'inside'
      return say(script.inside ?? CHROMIUM_ENTRY)
    },
    stopInteracting: () => {
      calls.push('stopInteracting')
      if (at === 'toolbar') return say('Out of toolbar')
      const out = script.out ?? { said: [CHROMIUM_OUT], to: 'item' }
      at = out.to
      return say(...out.said)
    },
  }
  const body = {
    innerText: () =>
      Promise.resolve(script.page?.text ?? 'Skip to main content Video Name Graphics Make a name graphic for your video'),
    waitFor: () => Promise.resolve(),
    focus: () => Promise.resolve(),
  }
  const page = {
    title: () => Promise.resolve(script.page?.title ?? 'Video Name Graphics'),
    getByRole: () => ({ count: () => Promise.resolve(script.page?.elements ?? 1) }),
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
    const s = standIn('area', { entry: 'In Video Name Graphics web content link Skip to main content' })
    await expect((await entering())(activate, s.vo, s.page, 'webkit')).resolves.toMatchObject({ entry: null })
    expect(s.calls).not.toContain('stopInteracting')
  })

  it('steps out of the link Chromium entered, as the third run heard it, the entry kept for step 0 and the step out apart', async () => {
    const s = standIn('item')
    await expect((await entering())(activate, s.vo, s.page, 'chromium')).resolves.toEqual({
      tries: 1,
      entry: [CHROMIUM_ENTRY],
      recovery: [CHROMIUM_OUT],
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
      { said: ['Out of link Skip to main content. You are currently on a link, inside a group.'], to: 'item' as const },
      { said: [CHROMIUM_OUT], to: 'next' as const },
      { said: [CHROMIUM_OUT], to: 'area' as const },
    ]) {
      const s = standIn('item', { out })
      await expect((await entering())(activate, s.vo, s.page, 'chromium')).rejects.toThrow(
        /stepping out did not land on that item/,
      )
    }
  })

  it('lands only on the item it was inside, whatever else the page says or is titled', async () => {
    const download = {
      title: 'Downloads',
      text: 'Use the Download button. Download',
      items: { item: 'Download button', inside: 'Download' },
    }
    const s = standIn('item', { page: download, out: { said: ['Out of button Download'], to: 'item' } })
    await expect((await entering())(activate, s.vo, s.page, 'chromium')).resolves.toMatchObject({
      recovery: ['Out of button Download'],
    })
    const on = { title: 'Settings', text: 'On', items: { item: 'On button', inside: 'On' } }
    const titled = { title: 'Help', text: 'Help', items: { item: 'Help link', inside: 'Help', area: 'Help' } }
    const doctor = { title: 'Staff', text: 'Dr. Smith', items: { item: 'Dr. Smith link', inside: 'Dr. Smith' } }
    for (const [page, said] of [
      [on, 'Out of button On'],
      [titled, 'Out of link Help'],
      [doctor, 'Out of link Dr. Smith'],
      [
        { title: 'Standards', text: 'Web Content Accessibility Guidelines', items: { item: 'Web Content Accessibility Guidelines link', inside: 'Web Content Accessibility Guidelines' } },
        'Out of link Web Content Accessibility Guidelines',
      ],
      [
        { title: 'Reports', text: 'Download the annual report', items: { item: 'Download the annual report (PDF) link', inside: 'Download the annual report' } },
        'Out of link Download the annual report (PDF)',
      ],
    ] as const) {
      const t = standIn('item', { page, out: { said: [said], to: 'item' } })
      await expect((await entering())(activate, t.vo, t.page, 'chromium')).resolves.toMatchObject({ recovery: [said] })
    }
    const save = { title: 'Files', text: 'Save', items: { item: 'Save link', inside: 'Save', next: 'Save as PDF button' } }
    const help = { title: 'Help | Support', text: 'Help', items: { item: 'Help link', inside: 'Help', area: 'Help | Support' } }
    const preview = { title: 'Files', text: 'Preview', items: { item: 'Preview link', inside: 'Preview', next: 'Preview button' } }
    for (const [page, to, said] of [
      [save, 'next', 'Out of link Save'],
      [help, 'area', 'Out of link Help'],
      [titled, 'area', 'Out of link Help'],
      [{ ...titled, title: 'Help link', items: { ...titled.items, area: 'Help link' } }, 'area', 'Out of link Help'],
      [preview, 'next', 'Out of link button Preview'],
      [{ title: 'Files', text: 'Save Open', items: { item: 'Open link', inside: 'Save' } }, 'item', 'Out of link Open'],
      [{ title: 'Contacts', text: 'Edit Edit', items: { item: 'Edit button', inside: 'Edit' }, elements: 2 }, 'item', 'Out of button Edit'],
    ] as const) {
      const t = standIn('item', { page, out: { said: [said], to } })
      await expect((await entering())(activate, t.vo, t.page, 'chromium')).rejects.toThrow(/stepping out did not land on that item/)
    }
  })

  it("counts the item by its role and name in a real page: a wrapped name and a heading of the same name land, two links of one name are refused", async () => {
    const { playwrightLib } = await tool<{ playwrightLib: (root: string) => Promise<Library> }>('a11y-extended.mjs')
    const browser = await (await playwrightLib(root)).chromium.launch()
    try {
      const page = await (await browser.newContext({})).newPage()
      const main = '<main id="main" tabindex="-1"><h1>Video Name Graphics</h1></main>'
      const wrapped = `<title>Video Name Graphics</title><a href="#main">Skip to main\n      content</a>${main}`
      const twice = `<title>Video Name Graphics</title><a href="#main">Skip to main content</a><a href="#main">Skip to main content</a>${main}`
      const help = { title: 'Docs', text: 'Help', items: { item: 'Help link', inside: 'Help' } }
      const heading = '<title>Docs</title><a href="#h">Help</a><h2 id="h">Help</h2>'
      const pdf = '<title>Reports</title><a href="#r" aria-label="Download the annual report (PDF)">Download the annual report</a><h2 id="r">Report</h2>'
      const report = { title: 'Reports', text: 'Download the annual report', items: { item: 'Download the annual report (PDF) link', inside: 'Download the annual report' } }
      const both = '<title>Reports</title><a href="#r" aria-label="Download the annual report (PDF)">Download the annual report</a><a href="#r" aria-label="Download the annual report (Word)">Download the annual report</a><h2 id="r">Report</h2>'
      const word = { ...report, items: { ...report.items, item: 'Download the annual report (Word) link' } }
      const inPdf = 'In link Download the annual report (PDF) Download the annual report. You are currently on a selectable text, inside a link.'
      const icon = '<title>Docs</title><a href="#a">Help</a><a href="#b" aria-label="Help"><svg aria-hidden="true" width="44" height="44"></svg></a>'
      for (const [html, lands, script] of [
        [wrapped, true, {}],
        [twice, false, {}],
        [heading, true, { page: help, out: { said: ['Out of link Help'], to: 'item' as const } }],
        [icon, false, { page: help, out: { said: ['Out of link Help'], to: 'item' as const } }],
        [pdf, true, { page: report, out: { said: ['Out of link Download the annual report (PDF)'], to: 'item' as const } }],
        [pdf, true, { page: report, out: { said: ['Out of link', 'link Download the annual report (PDF)'], to: 'item' as const } }],
        [pdf, true, { page: report, out: { said: ['Out of link. link Download the annual report (PDF)'], to: 'item' as const } }],
        [both, true, { page: report, inside: inPdf, out: { said: ['Out of link', 'link Download the annual report (PDF)'], to: 'item' as const } }],
        [both, false, { page: word, inside: inPdf, out: { said: ['Out of link', 'link Download the annual report (Word)'], to: 'item' as const } }],
        [both, false, { page: word, out: { said: ['Out of link', 'link Download the annual report (Word)'], to: 'item' as const } }],
      ] as const) {
        await page.setContent(html)
        const s = standIn('item', script)
        const entry = (await entering())(activate, s.vo, page, 'chromium')
        if (lands) await expect(entry).resolves.toMatchObject({ recovery: script.out?.said ?? [CHROMIUM_OUT] })
        else await expect(entry).rejects.toThrow(/not one item alone of that role and name/)
      }
    } finally {
      await browser.close()
    }
  }, 60_000)

  it('says where the cursor was, inside and after, when the step out did not land', async () => {
    const s = standIn('item', { out: { said: [CHROMIUM_OUT], to: 'next' } })
    await expect((await entering())(activate, s.vo, s.page, 'chromium')).rejects.toThrow(
      'its cursor was on "make a name graphic for your video text", inside on "skip to main content", the step out spoke "Out of link Skip to main content"',
    )
  })

  it("reaches the page from the toolbar on the skip link by its name and role, as Chromium's first journey did in the fourth run", async () => {
    // The fourth run (2026-11-30, speech/06): two tries, the cursor on "Skip to main content link", the last phrase
    // "link Skip to main content", refused because the page's text does not end the link's name with its role.
    const s = standIn('toolbar', { way: ['area'], entry: 'link Skip to main content' })
    await expect((await entering())(activate, s.vo, s.page, 'chromium')).resolves.toEqual({ tries: 2, entry: null, recovery: [] })
    expect(s.at()).toBe('item')
  })

  it("takes the cursor's name and role only for an item the page has, once the web content was heard, in a real page", async () => {
    const { playwrightLib } = await tool<{ playwrightLib: (root: string) => Promise<Library> }>('a11y-extended.mjs')
    const browser = await (await playwrightLib(root)).chromium.launch()
    try {
      const page = await (await browser.newContext({})).newPage()
      await page.setContent('<title>Video Name Graphics</title><a href="#main">Skip to main content</a><main id="main" tabindex="-1"><h1>Video Name Graphics</h1></main>')
      const text = 'Skip to main content Video Name Graphics'
      const fourth = { way: ['area'] as const, entry: 'link Skip to main content' }
      const reached = standIn('toolbar', fourth)
      await expect((await entering())(activate, reached.vo, page, 'chromium')).resolves.toEqual({ tries: 2, entry: null, recovery: [] })
      for (const item of ['Skip to main content button', 'Skip to main link', 'heading level 1']) {
        const s = standIn('toolbar', { ...fourth, page: { title: 'Video Name Graphics', text, items: { item } } })
        await expect((await entering())(activate, s.vo, page, 'chromium')).rejects.toThrow(
          `in 2 tries; its cursor at each try "Back / Video Name Graphics", after entering ${JSON.stringify(item.length > 24 ? `…${item.slice(-23)}` : item)}`,
        )
      }
      // A browser control of the page's link's role and name, with no web content heard, is not the page.
      for (const toolbar of ['Skip to main content link', 'Back button']) {
        const s = standIn('toolbar', { page: { title: 'Video Name Graphics', text, items: { toolbar } } })
        await expect((await entering())(activate, s.vo, page, 'chromium')).rejects.toThrow(/did not reach the page's content in 5 tries/)
      }
    } finally {
      await browser.close()
    }
  }, 30_000)

  it("names the cursor each try judged, by its end, when the entry never reached the page, as an error a journey may try again", async () => {
    const field = 'http://127.0.0.1:4181/UoN-Video-Tools/name-graphics/ Location edit text'
    const elsewhere = { title: 'Elsewhere', text: 'Skip to main content', items: { toolbar: field, next: 'Reload button', inside: 'Tab group' } }
    const s = standIn('toolbar', { page: elsewhere, way: ['next', 'inside', 'toolbar', 'toolbar'] })
    const tried = (await entering())(activate, s.vo, s.page, 'webkit')
    await expect(tried).rejects.toThrow(
      `VoiceOver did not reach the page's content in 5 tries; its cursor at each try "…ics/ Location edit text / Reload button / Tab group / …ics/ Location edit text ×2", its last phrase "Location edit text"`,
    )
    const { NotReached } = await tool<{ NotReached: new () => Error }>('a11y-vo.mjs')
    await expect(tried).rejects.toBeInstanceOf(NotReached)
    expect(s.calls.filter((c) => c === 'next')).toHaveLength(4)
    // Five long places and where entering left it fill the reason; the last phrase takes only the room left in 300.
    const items = { toolbar: field, next: 'A'.repeat(80), inside: 'B'.repeat(80), area: 'C'.repeat(80), item: 'D'.repeat(80) }
    const page = { title: 'Video Name Graphics', text: 'Skip to main content', items }
    const long = standIn('toolbar', { page, way: ['next', 'inside', 'next', 'area'], entry: 'E'.repeat(200) })
    const error = (await (await entering())(activate, long.vo, long.page, 'webkit').then(
      () => new Error('resolved'),
      (e: unknown) => e,
    )) as Error
    expect(error.message).toContain(`after entering "…${'D'.repeat(23)}", its last phrase "EEEE`)
    expect(error.message.length).toBe(300)
    // A phrase that JSON quotes with escapes still fits, and closes its quote.
    const quoted = standIn('toolbar', { page, way: ['next', 'inside', 'next', 'area'], entry: 'Say "Next" '.repeat(20) })
    const cut = (await (await entering())(activate, quoted.vo, quoted.page, 'webkit').then(() => new Error('resolved'), (e: unknown) => e)) as Error
    expect(cut.message.length).toBeLessThanOrEqual(300)
    expect(JSON.parse(/its last phrase (".*")$/.exec(cut.message)?.[1] ?? 'null')).toMatch(/^Say "Next"/)
  })

  it('shortens the places rather than cut the reason, and keeps a short last phrase whole', async () => {
    const items = { toolbar: '"'.repeat(80), next: `${'"'.repeat(79)}a`, inside: `${'"'.repeat(79)}b`, area: '"'.repeat(80), item: `${'"'.repeat(79)}c` }
    const page = { title: 'Video Name Graphics', text: 'Skip to main content', items }
    const s = standIn('toolbar', { page, way: ['next', 'inside', 'next', 'area'], entry: 'E'.repeat(200) })
    const error = (await (await entering())(activate, s.vo, s.page, 'webkit').then(() => new Error('resolved'), (e: unknown) => e)) as Error
    expect(error.message.length).toBeLessThanOrEqual(300)
    const [, way, after] = /its cursor at each try (".*?(?<!\\)"), after entering (".*?(?<!\\)")/.exec(error.message) ?? []
    expect(JSON.parse(way ?? 'null')).toMatch(/a \/ .*b \/ .*a \/ /)
    expect(JSON.parse(after ?? 'null')).toMatch(/c$/)
    for (const phrase of ['Reload', `Reload this page ${'and more '.repeat(6)}until it is seventy-three long`]) {
      const short = standIn('toolbar')
      short.vo.lastSpokenPhrase = () => Promise.resolve(phrase)
      await expect((await entering())(activate, short.vo, short.page, 'webkit')).rejects.toThrow(`, its last phrase ${JSON.stringify(phrase)}`)
    }
    // A control character quotes as six; five such places and where entering left it still fit, each place whole JSON.
    const ctl = '\u0001'.repeat(79)
    const control = { toolbar: `t${ctl}`, next: `a${ctl}`, inside: `b${ctl}`, area: `r${ctl}`, item: `c${ctl}` }
    const c = standIn('toolbar', { page: { ...page, items: control }, way: ['next', 'inside', 'next', 'area'], entry: 'E'.repeat(200) })
    const tight = (await (await entering())(activate, c.vo, c.page, 'webkit').then(() => new Error('resolved'), (e: unknown) => e)) as Error
    expect(tight.message.length).toBeLessThanOrEqual(300)
    const [, path, left] = /its cursor at each try (".*?(?<!\\)"), after entering (".*?(?<!\\)")/.exec(tight.message) ?? []
    expect(String(JSON.parse(path ?? 'null')).split(' / ')).toHaveLength(5)
    expect(JSON.parse(left ?? 'null')).toMatch(/^…/)
    // The places shrink before the phrase is given up: some of it is still there.
    expect(tight.message).toMatch(/, its last phrase "E{8,}"$/)
    // A short phrase is kept whole by narrowing the places a little, not dropped.
    const qq = `${'x'.repeat(76)}${'"'.repeat(3)}`
    const quotes = { toolbar: `t${qq}`, next: `a${qq}`, inside: `b${qq}`, area: `r${qq}`, item: `c${qq}` }
    const q = standIn('toolbar', { page: { ...page, items: quotes }, way: ['next', 'inside', 'next', 'area'], entry: 'E' })
    q.vo.lastSpokenPhrase = () => Promise.resolve('Reload button')
    const kept = (await (await entering())(activate, q.vo, q.page, 'webkit').then(() => new Error('resolved'), (e: unknown) => e)) as Error
    expect(kept.message.length).toBeLessThanOrEqual(300)
    expect(kept.message).toMatch(/, its last phrase "Reload button"$/)
  })

  it('tells two places apart by their whole text, and says where entering left it even when it read nothing', async () => {
    const tail = 'X'.repeat(23)
    const items = { toolbar: 'Location edit text', next: `${'A'.repeat(57)}${tail}`, inside: `${'B'.repeat(57)}${tail}`, item: '' }
    const page = { title: 'Video Name Graphics', text: 'Skip to main content', items }
    const s = standIn('toolbar', { page, way: ['next', 'inside', 'area'], entry: 'link' })
    await expect((await entering())(activate, s.vo, s.page, 'webkit')).rejects.toThrow(
      `in 4 tries; its cursor at each try "Location edit text / …${tail} / …${tail} / Video Name Graphics", after entering ""`,
    )
  })

  it("lets an error reading VoiceOver's cursor through, so a journey does not take it for a miss", async () => {
    const s = standIn('toolbar')
    s.vo.itemText = () => Promise.reject(new Error('AppleEvent timed out. (-1712)'))
    const tried = (await entering())(activate, s.vo, s.page, 'webkit')
    await expect(tried).rejects.toThrow('AppleEvent timed out. (-1712)')
    const { NotReached } = await tool<{ NotReached: new () => Error }>('a11y-vo.mjs')
    await expect(tried).rejects.not.toBeInstanceOf(NotReached)
  })
})

describe("the VoiceOver tool's browsers", () => {
  type Out = { state: string; value?: unknown; error?: unknown; first: string }
  type InBrowsers = (launch: () => Promise<{ close: () => Promise<void> }>, run: (b: unknown) => Promise<unknown>) => Promise<Out>
  const vo = async () => tool<{ inBrowsers: InBrowsers; NotReached: new (m: string) => Error }>('a11y-vo.mjs')
  const browsers = () => {
    const opened: string[] = []
    const launch = () => {
      opened.push('open')
      return Promise.resolve({ close: () => { opened.push('close'); return Promise.resolve() } })
    }
    return { opened, launch }
  }

  it('tries a journey once more in a new browser when its entry never reached the page, and keeps the first error', async () => {
    const { inBrowsers, NotReached } = await vo()
    const b = browsers()
    let n = 0
    const out = await inBrowsers(b.launch, () => (n++ === 0 ? Promise.reject(new NotReached('VoiceOver did not reach the page')) : Promise.resolve('heard')))
    expect(out).toEqual({ state: 'pass', value: 'heard', first: 'VoiceOver did not reach the page' })
    expect(b.opened).toEqual(['open', 'close', 'open', 'close'])
  })

  it('ends a journey on a second miss, on any other error, and when the browser does not launch', async () => {
    const { inBrowsers, NotReached } = await vo()
    const twice = browsers()
    const missed = await inBrowsers(twice.launch, () => Promise.reject(new NotReached('missed')))
    expect(missed).toMatchObject({ state: 'error', first: 'missed' })
    expect(twice.opened).toEqual(['open', 'close', 'open', 'close'])
    const once = browsers()
    const landed = await inBrowsers(once.launch, () => Promise.reject(new Error('stepping out did not land on that item')))
    expect(landed).toMatchObject({ state: 'error', first: '' })
    expect(once.opened).toEqual(['open', 'close'])
    const none = await inBrowsers(() => Promise.reject(new Error('no browser')), () => Promise.resolve('heard'))
    expect(none).toMatchObject({ state: 'blocked', first: '' })
  })
})
