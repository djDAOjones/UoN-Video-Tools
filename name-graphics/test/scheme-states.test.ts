/**
 * The light and dark states in `tests/a11y/project.mjs` prove the page is
 * drawn in their scheme before anything is measured (VNG-15). The invariant:
 * the page's own colours must be the scheme's, its ground lighter than its
 * text in light and darker in dark; with colours forced, the browser's own
 * system colours, CanvasText on Canvas, also stand, whichever is lighter, as
 * Firefox keeps its light ones in the dark scheme (the owner's first
 * extended run, 2026-11-30); unreadable colours never pass. A stand-in page
 * answers the state's calls with the colours each case gives; in Chromium, the
 * page's own important rules cannot draw the system-colour probe. The page is
 * looked at once, with no clock but the test's own (VNG-22): a page not in
 * the scheme asked for fails at once, and one kept busy past the limit the
 * look once had still passes.
 */

import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

import { describe, expect, it } from 'vitest'

/** What the state's evaluate reads from the page. */
interface Drawn {
  matches: boolean
  color: string
  ground: string
  forced: boolean
  system: { text: string; canvas: string } | null
}

/** Chromium, as far as this test drives it. */
interface Browser {
  newPage: () => Promise<{
    emulateMedia: (options: object) => Promise<void>
    setContent: (html: string) => Promise<void>
    evaluate: <T>(look: (held: number) => T, held: number) => Promise<T>
  }>
  close: () => Promise<void>
}

/** A declared state, as far as this test calls it. */
interface State {
  name: string
  setup: (arg: { page: unknown }) => Promise<void>
}

const root = join(import.meta.dirname, '..')
const BLACK = 'rgb(0, 0, 0)'
const WHITE = 'rgb(255, 255, 255)'
const INK = 'rgb(22, 22, 22)'
const PAPER = 'rgb(244, 244, 244)'
/** How long the busy page is held: past the 5 s limit the look had before VNG-22. */
const HELD_MILLISECONDS = 6_000

/** The declared states, read by the extended command's own loader. */
async function states(): Promise<Record<string, State>> {
  const extended = (await import(pathToFileURL(join(root, 'tools', 'a11y-extended.mjs')).href)) as {
    loadProject: (root: string) => Promise<{ states: State[] }>
  }
  const project = await extended.loadProject(root)
  return Object.fromEntries(project.states.map((s) => [s.name, s]))
}

/** A page that reads as `drawn`. */
const page = (drawn: Drawn) => ({
  emulateMedia: () => Promise.resolve(),
  evaluate: () => Promise.resolve(drawn),
})

const own = (color: string, ground: string): Drawn => ({
  matches: true,
  color,
  ground,
  forced: false,
  system: null,
})
const forced = (color: string, ground: string, text: string, canvas: string): Drawn => ({
  matches: true,
  color,
  ground,
  forced: true,
  system: { text, canvas },
})

describe('the scheme states', () => {
  it("pass the page's own colours only in their own scheme", async () => {
    const { light, dark } = await states()
    if (!light || !dark) throw new Error('the light and dark states are not declared')
    await expect(light.setup({ page: page(own(INK, PAPER)) })).resolves.toBeUndefined()
    await expect(dark.setup({ page: page(own(WHITE, INK)) })).resolves.toBeUndefined()
    await expect(dark.setup({ page: page(own(INK, PAPER)) })).rejects.toThrow(/not drawn in the dark scheme/)
    await expect(light.setup({ page: page(own(WHITE, INK)) })).rejects.toThrow(/not drawn in the light scheme/)
  })

  it("pass the browser's forced system colours in either scheme, as Firefox draws them", async () => {
    const { light, dark } = await states()
    if (!light || !dark) throw new Error('the light and dark states are not declared')
    await expect(dark.setup({ page: page(forced(BLACK, WHITE, BLACK, WHITE)) })).resolves.toBeUndefined()
    await expect(light.setup({ page: page(forced(WHITE, BLACK, WHITE, BLACK)) })).resolves.toBeUndefined()
    // WebKit's emulation leaves the page's own colours: they must still be the scheme's.
    await expect(dark.setup({ page: page(forced(WHITE, INK, WHITE, 'rgb(30, 30, 30)')) })).resolves.toBeUndefined()
    await expect(dark.setup({ page: page(forced(INK, PAPER, WHITE, 'rgb(30, 30, 30)')) })).rejects.toThrow(
      /nor in the forced system colours/,
    )
  })

  it('never pass colours that are not the system pair, or that cannot be read', async () => {
    const { dark } = await states()
    if (!dark) throw new Error('the dark state is not declared')
    await expect(dark.setup({ page: page(forced(BLACK, WHITE, WHITE, BLACK)) })).rejects.toThrow()
    await expect(dark.setup({ page: page(own(WHITE, 'rgba(0, 0, 0, 0)')) })).rejects.toThrow()
    await expect(
      dark.setup({ page: page(forced('rgba(0, 0, 0, 0.5)', WHITE, 'rgba(0, 0, 0, 0.5)', WHITE)) }),
    ).rejects.toThrow()
  })

  it('never pass a page that does not match the scheme it was given, whatever it draws', async () => {
    const { light, dark } = await states()
    if (!light || !dark) throw new Error('the light and dark states are not declared')
    await expect(
      light.setup({ page: page({ ...own(INK, PAPER), matches: false }) }),
    ).rejects.toThrow(/does not match the light scheme/)
    await expect(
      dark.setup({ page: page({ ...forced(BLACK, WHITE, BLACK, WHITE), matches: false }) }),
    ).rejects.toThrow(/does not match the dark scheme/)
  })

  it('wait for a page a busy machine holds up, in Chromium', async () => {
    const { light } = await states()
    if (!light) throw new Error('the light state is not declared')
    const extended = (await import(
      pathToFileURL(join(root, 'tools', 'a11y-extended.mjs')).href
    )) as {
      playwrightLib: (root: string) => Promise<{ chromium: { launch: () => Promise<Browser> } }>
    }
    const browser = await (await extended.playwrightLib(root)).chromium.launch()
    try {
      const held = await browser.newPage()
      await held.setContent(
        `<!doctype html><style>body { color: ${INK}; background-color: ${PAPER}; }</style><p>Text</p>`,
      )
      // The page's one thread is taken as soon as the scheme is set, for longer than the 5 s the look once had. The
      // hold is sent and not awaited, so whatever the state asks next stands behind it.
      const emulate = held.emulateMedia.bind(held)
      let holding: Promise<void> | undefined
      held.emulateMedia = async (options) => {
        await emulate(options)
        holding = held.evaluate((milliseconds) => {
          const end = performance.now() + milliseconds
          while (performance.now() < end);
        }, HELD_MILLISECONDS)
      }
      const from = performance.now()
      const [outcome] = await Promise.allSettled([light.setup({ page: held })])
      await holding
      expect(outcome).toEqual({ status: 'fulfilled', value: undefined })
      expect(performance.now() - from).toBeGreaterThan(HELD_MILLISECONDS - 500)
    } finally {
      await browser.close()
    }
  }, 60_000)

  it("never take the page's own important colours for the system's, in Chromium", async () => {
    const { dark } = await states()
    if (!dark) throw new Error('the dark state is not declared')
    const extended = (await import(pathToFileURL(join(root, 'tools', 'a11y-extended.mjs')).href)) as {
      playwrightLib: (root: string) => Promise<{ chromium: { launch: () => Promise<Browser> } }>
    }
    const browser = await (await extended.playwrightLib(root)).chromium.launch()
    try {
      const open = async (style: string) => {
        const page = await browser.newPage()
        await page.emulateMedia({ forcedColors: 'active' })
        await page.setContent(`<!doctype html><style>${style}</style><p>Text</p>`)
        return page
      }
      // Forced colours drawn by the browser: the system pair stands.
      await expect(dark.setup({ page: await open(`body { color: ${INK}; background-color: ${PAPER}; }`) })).resolves.toBeUndefined()
      // The page's light colours, important on everything and kept from forcing: not the dark scheme, nor the system's.
      const light = `* { forced-color-adjust: none; color: ${INK} !important; background-color: ${PAPER} !important; }`
      await expect(dark.setup({ page: await open(light) })).rejects.toThrow(/nor in the forced system colours/)
    } finally {
      await browser.close()
    }
  }, 60_000)
})
