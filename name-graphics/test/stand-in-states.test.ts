/**
 * A state in `tests/a11y/project.mjs` whose file is made by a stand-in worker
 * can be opened again on the same page, as the contrast check does, and every
 * request the page makes meanwhile is still answered (VNG-25). The stand-in
 * is a route of Playwright's, and Chromium now and then never answers a
 * request made just as a page's last route is taken off. The University
 * page's typeface was one, so the screenshot after it waited for the page's
 * faces until the test's minute ran out. A small page that never stops asking
 * stands for the real one here, so the chance is all but a certainty.
 */

import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

import { describe, expect, it } from 'vitest'

/** Chromium, as far as this test drives it. */
interface Browser {
  newPage: () => Promise<Page>
  close: () => Promise<void>
}

/** A page, as far as this test drives it. */
interface Page {
  goto: (address: string) => Promise<unknown>
  evaluate: <T>(look: string) => Promise<T>
}

/** A declared state, as far as this test calls it. */
interface State {
  name: string
  setup: (arg: { page: Page }) => Promise<void>
}

const root = join(import.meta.dirname, '..')
/** How often the state is opened again: each time is another chance to lose a request. */
const OPENINGS = 10

/**
 * What the state's steps need, in the light scheme, and a page that asks the
 * server for something every few milliseconds from its first moment. `lost`
 * stops the asking and says which requests are never answered. No clock says
 * so, since a busy machine would run one out: while any is unanswered it asks
 * again, one request after another, and one that a thousand later ones have
 * overtaken is taken as lost.
 */
const PAGE = `<!doctype html><html lang="en-GB"><title>Asking</title>
<style>body { color: rgb(22, 22, 22); background-color: rgb(244, 244, 244); }</style>
<h1>Asking</h1>
<input id="graphic-name"><input id="graphic-line-1">
<div class="make"><button type="button" onclick="this.insertAdjacentHTML('afterend', '<a download href=&quot;#&quot;>Save</a>')">Make my graphic</button></div>
<script>
  const waiting = new Set();
  let asked = 0;
  const ask = async () => { const n = asked++; waiting.add(n); await (await fetch('asked/' + n)).text(); waiting.delete(n); };
  const asking = setInterval(() => { ask(); ask(); }, 0);
  window.lost = async () => {
    clearInterval(asking);
    const first = asked;
    for (let i = 0; i < 1000 && waiting.size > 0; i += 1) await ask();
    return { asked: first, lost: [...waiting] };
  };
</script></html>`

describe('the states with a stand-in worker', () => {
  it('leave no request of the page unanswered when they are opened again, in Chromium', async () => {
    const { loadProject, playwrightLib } = (await import(
      pathToFileURL(join(root, 'tools', 'a11y-extended.mjs')).href
    )) as {
      loadProject: (root: string) => Promise<{ states: State[] }>
      playwrightLib: (root: string) => Promise<{ chromium: { launch: () => Promise<Browser> } }>
    }
    const ready = (await loadProject(root)).states.find((state) => state.name === 'ready-light')
    if (!ready) throw new Error('the ready-light state is not declared')
    const server = createServer((request, response) => {
      const isPage = request.url === '/'
      response.writeHead(200, { 'content-type': isPage ? 'text/html; charset=utf-8' : 'text/plain' })
      response.end(isPage ? PAGE : 'answered')
    })
    await new Promise<void>((listening) => server.listen(0, '127.0.0.1', listening))
    const address = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`
    const browser = await (await playwrightLib(root)).chromium.launch()
    try {
      const page = await browser.newPage()
      for (let opening = 0; opening <= OPENINGS; opening += 1) {
        await page.goto(address)
        await ready.setup({ page })
        const seen = await page.evaluate<{ asked: number; lost: number[] }>('window.lost()')
        expect(seen.asked).toBeGreaterThan(0)
        expect(seen.lost, `never answered, at opening ${opening} after the first`).toEqual([])
      }
    } finally {
      await browser.close()
      server.closeAllConnections()
      server.close()
    }
  }, 60_000)
})
