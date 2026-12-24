// The page kit's declarations for the accessibility gate (UVT-25), beside the lobbies' in project.mjs, which joins them
// to its own: the proof page, shared/gallery/, on which every part of shared/ui/ is drawn in every state it has. The
// gate's server builds it fresh and serves it at `page-kit/` under the lobbies' base path (scripts/serve-lobby.mjs);
// nothing publishes it (scripts/build-gallery.test.mjs). Its colours are plain greys and its bands' class its own, so
// what is judged here is the parts and not an organisation's tokens, which each tool's own gate judges.
/* global document, window, matchMedia, getComputedStyle -- in the callbacks page.evaluate runs in the browser */
const READY_MILLISECONDS = 5_000;
// The proof page's folder under the base path, and the query that shows the frame with nothing in its header band.
const FOLDER = 'page-kit/';
const PLAIN = '?plain';

const TITLE = 'Page kit';
const SKIP = 'Skip to main content';

// Tab as the pack's helpers send it (tests/a11y/helpers.ts, tabKey): Option+Tab in WebKit on macOS, which reaches every
// control there; Tab elsewhere. Declarations cannot import the helpers, which import this file.
const tabKey = (page) => `${page.context().browser()?.browserType().name() === 'webkit' && process.platform === 'darwin' ? 'Alt+' : ''}Tab`;
const focused = (page) => page.evaluate(() => (document.activeElement && document.activeElement !== document.body ? document.activeElement.textContent.trim() : null));
// Whether the skip link has done its work: the address holds its fragment and the content holds focus.
const skipped = (page) => page.evaluate(() => window.location.hash === '#main' && document.activeElement === document.querySelector('main#main'));

// Each state's setup: the guard, then the page in one colour scheme, proved drawn in it before anything is measured,
// its ground lighter than its text in light and darker in dark. With colours forced the system's own colours stand.
const setup = (guard, colorScheme) => async ({ page }) => {
  await guard(page);
  await page.emulateMedia({ colorScheme });
  await page.waitForFunction((s) => matchMedia(`(prefers-color-scheme: ${s})`).matches && document.querySelector('h1') !== null, colorScheme, { timeout: READY_MILLISECONDS });
  const drawn = await page.evaluate((s) => {
    if (matchMedia('(forced-colors: active)').matches) return true;
    const light = (c) => (/^rgb\(([^)]+)\)$/.exec(c)?.[1].split(',').map(Number) ?? [NaN]).reduce((a, v) => a + v, 0);
    const body = getComputedStyle(document.body);
    return s === 'light' ? light(body.backgroundColor) > light(body.color) : light(body.backgroundColor) < light(body.color);
  }, colorScheme);
  if (!drawn) throw new Error(`the proof page is not drawn in the ${colorScheme} scheme`);
};

const skip = {
  name: 'skip to the content',
  run: async ({ page }) => {
    await page.keyboard.press(tabKey(page));
    if ((await focused(page)) !== SKIP) return false;
    await page.keyboard.press('Enter');
    return skipped(page);
  },
};

// Captured with Playwright's ariaSnapshot from the gate's own build at 1280 × 800, 2026-12-24, and reviewed against
// shared/gallery/gallery.tsx and shared/ui/: the skip link first, the banner with the stand-in logo, or empty, the
// content under its one heading, and the footer's line.
const snapshot = ({ logo }) => `- link "${SKIP}":
  - /url: "#main"
- banner${logo ? ':\n  - img "Example logo"' : ''}
- main:
  - heading "${TITLE}" [level=1]
  - paragraph: The parts the video tools share, each in every state it has. This page is opened by the accessibility checks alone.
  - paragraph: "The frame is around it: the skip link, the two bands and this column."
- contentinfo:
  - paragraph: Page kit, for testing only`;

// The proof page's forms: the whole page in each scheme, and the frame without a logo.
const FORMS = {
  'page-kit': { query: '', scheme: 'light', logo: true },
  'page-kit-dark': { query: '', scheme: 'dark', logo: true },
  'page-kit-plain': { query: PLAIN, scheme: 'light', logo: false },
};

/**
 * The page kit's states, keyboard functions and journeys, for project.mjs to join to the lobbies'.
 *
 * @param {{ base: string, guard: (page: any) => Promise<void> }} site the base path the gate serves, and the guard that keeps every request on the page's server
 */
export function pageKit({ base, guard }) {
  return {
    route: `${base}${FOLDER}`,
    states: Object.entries(FORMS).map(([name, form]) => ({
      name,
      path: `${base}${FOLDER}${form.query}`,
      setup: setup(guard, form.scheme),
      snapshot: snapshot(form),
      keeps: {
        content: [...(form.logo ? ['.brand-logo'] : []), 'h1', '.lede p:nth-child(1)', '.lede p:nth-child(2)', 'footer .version'],
        functions: [skip],
      },
      // Nothing on the page changes state yet but the skip link's focus, which moves nothing by itself.
      interactions: [],
    })),
    keyboardFunctions: [
      { name: 'page-kit-skip-to-main', state: 'page-kit', steps: [{ focus: 'a[href="#main"]' }, { press: 'Enter' }], check: async ({ page }) => skipped(page) },
    ],
    journeys: [
      {
        // The frame's order, read and focused: the band, the content under its heading, the footer, each below the one
        // before; Tab reaches the skip link first, drawn whole inside the window, and it leads past the band to the
        // content, whose outline shows at any width.
        name: 'page-kit-order',
        method: 'j-order',
        rows: ['1.3.2', '2.4.3'],
        run: async ({ page, open, record, tab }) => {
          await open('page-kit');
          const blocks = await page.locator('header .brand-logo, main h1, main .lede p, footer .version').evaluateAll((els) => els.map((e) => ({ what: e.getAttribute('aria-label') ?? e.textContent.trim(), top: e.getBoundingClientRect().top })));
          const inOrder = blocks.length === 5 && blocks.every((b, i) => i === 0 || b.top > blocks[i - 1].top);
          record('1.3.2', inOrder, `the frame reads top to bottom: ${JSON.stringify(blocks)}`);
          await tab();
          const first = await focused(page);
          const whole = await page.evaluate(() => {
            const r = document.activeElement.getBoundingClientRect();
            const s = getComputedStyle(document.activeElement);
            const room = parseFloat(s.outlineWidth) + parseFloat(s.outlineOffset);
            return r.left - room >= 0 && r.top - room >= 0 && r.right + room <= window.innerWidth && r.bottom + room <= window.innerHeight && r.height >= 44;
          });
          await page.keyboard.press('Enter');
          const led = await skipped(page);
          // The content is as wide as a narrow window, between two bands of the outline's own colour: only an outline
          // inside it is sure to show.
          const ring = await page.evaluate(() => {
            const s = getComputedStyle(document.activeElement);
            return { style: s.outlineStyle, width: parseFloat(s.outlineWidth), offset: parseFloat(s.outlineOffset) };
          });
          const inside = ring.style === 'solid' && ring.width >= 2 && ring.offset + ring.width <= 0;
          record('2.4.3', first === SKIP && whole && led && inside, `Tab reached "${first}" first, whole with its outline (${whole}); Enter put focus on the content (${led}), its outline drawn inside it (${inside}: ${JSON.stringify(ring)})`);
        },
      },
      {
        name: 'page-kit-title',
        method: 'j-routes',
        rows: ['2.4.2'],
        run: async ({ page, open, record }) => {
          await open('page-kit');
          const [title, heading] = [await page.title(), (await page.locator('h1').textContent())?.trim()];
          record('2.4.2', title === TITLE && heading === TITLE, `the proof page's title "${title}" is its heading "${heading}"`);
        },
      },
    ],
  };
}
