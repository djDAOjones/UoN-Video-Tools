// Checkbox's declarations (UVT-38), which page-kit.mjs joins to its own: shared/gallery/parts/checkbox.tsx, in each
// scheme. The gate measures its live boxes; what it lets pass, a locked box's words, the state's setup measures first.
import { measure } from './mends.mjs';
/* global document, getComputedStyle, matchMedia -- in the callbacks page.evaluate runs in the browser */
const ADD = '#example-add';
const LONG = '#example-long';
const LIVE = { 'example-add': 'Add an ending', 'example-music': 'Play music under it', 'example-tell': 'Tell me when it is ready', 'example-long': 'Close with the name of everyone who took part, in the order they first speak' };
const LOCKED = ['example-kept', 'example-shared'];
const HELP = 'A short sound, if this page is not in view.';
const WHY = 'Always so for work handed in.';
const REASON = 'There is no picture to change.';
const label = (id) => `label[for="${id}"]`;

const prove = async (page) => {
  // A locked box's edge is dashed, and its tick, which the system would draw too faint to see, is the kit's.
  const boxes = await page.evaluate((ids) => ids.map((id) => {
    const e = document.getElementById(id);
    return [getComputedStyle(e).borderTopStyle, parseFloat(getComputedStyle(e, '::before').borderRightWidth) >= 2 && getComputedStyle(e, '::before').content !== 'none'];
  }), LOCKED);
  if (JSON.stringify(boxes) !== JSON.stringify([['dashed', true], ['dashed', false]])) throw new Error(`the locked boxes are drawn as ${JSON.stringify(boxes)}`);
  if (await page.evaluate(() => matchMedia('(forced-colors: active)').matches)) return;
  const faint = (await measure(page, [...LOCKED.map((id) => `${label(id)} .cds--checkbox-label-text`), '#example-kept-help', '#example-reason'])).filter(({ words }) => words < 7);
  faint.push(...(await measure(page, LOCKED.map((id) => `#${id}`))).filter(({ words, edge }) => words < 7 || edge < 3));
  if (faint.length) throw new Error(`a locked box, or its words, is faint: ${JSON.stringify(faint)}`);
};

const box = (id, ticked, more = '') => `
    - checkbox "${LIVE[id]}"${ticked ? ' [checked]' : ''}
    - text: ${LIVE[id]}${more}`;
const snapshot = (ticked) => `
- main:
  - heading "Checkbox" [level=1]
  - group "Ending":
    - text: Ending${Object.keys(LIVE).map((id) => box(id, ticked.includes(id), id === 'example-tell' ? `\n    - paragraph: ${HELP}` : '')).join('')}
  - group "Locked":
    - text: Locked
    - paragraph: ${REASON}
    - checkbox "Internal use only" [checked] [disabled]
    - text: Internal use only
    - paragraph: ${WHY}
    - checkbox "Fade the picture out" [disabled]
    - text: Fade the picture out`;

// Pressed on its words' own box, which stands beside the box and not beneath it, however many lines it takes.
const byLabel = {
  name: 'tick a box by its label, which stays beside it, and untick it again',
  run: async ({ page }) => {
    const seen = [];
    for (let i = 0; i < 2; i += 1) {
      await page.locator(label('example-long')).click();
      seen.push(await page.locator(LONG).isChecked());
    }
    const [square, words] = [await page.locator(LONG).boundingBox(), await page.locator(`${label('example-long')} .cds--checkbox-label-text`).boundingBox()];
    const beside = words.x >= square.x + square.width && words.y < square.y + square.height && square.y < words.y + words.height;
    return seen[0] && !seen[1] && beside && square.width >= 44 && square.height >= 44;
  },
};

export const checkbox = ({ path, setup, focused, same }) => ({
  states: ['light', 'dark'].map((scheme) => ({
    name: scheme === 'light' ? 'page-kit-checkbox' : 'page-kit-checkbox-dark',
    path: path('checkbox'),
    setup: setup(scheme, prove),
    snapshot: snapshot(['example-music']),
    keeps: {
      content: ['h1', '.field-group:nth-of-type(1) legend', '.field-group:nth-of-type(2) legend', ...[...Object.keys(LIVE), ...LOCKED].flatMap((id) => [`#${id}`, label(id)]), '#example-tell-help', '#example-kept-help', '#example-reason'],
      cues: LOCKED.map((id) => `#${id}`),
      functions: [byLabel],
    },
    interactions: [
      { name: 'tick a box', run: ({ page }) => page.locator(ADD).click(), snapshot: snapshot(['example-add', 'example-music']) },
      { name: 'untick a box', run: ({ page }) => page.locator('#example-music').click(), snapshot: snapshot([]) },
    ],
  })),
  keyboardFunctions: [
    {
      name: 'page-kit-checkbox-tick',
      state: 'page-kit-checkbox',
      steps: [{ focus: ADD }, { press: 'Space' }],
      check: async ({ page }) => (await page.locator(ADD).isChecked()) && (await focused(page)) === LIVE['example-add'],
    },
  ],
  journeys: [
    {
      // The words tied to each box are the ones drawn for it: its own help, a reason that stands elsewhere, or none.
      name: 'page-kit-checkbox-order',
      method: 'j-order',
      rows: ['2.4.3'],
      run: async ({ page, open, record, tab }) => {
        await open('page-kit-checkbox');
        const reached = [];
        // One Tab more than there are open controls leaves them all: for the page itself, or round to the first again.
        for (let i = 0; i <= Object.keys(LIVE).length; i += 1) {
          await tab();
          reached.push(await page.evaluate(() => [...document.querySelectorAll('input')].indexOf(document.activeElement)));
        }
        const last = reached.pop();
        const described = await page.evaluate(() => [...document.querySelectorAll('input')].map((e) => document.getElementById(e.getAttribute('aria-describedby'))?.textContent ?? null));
        record('2.4.3', same(reached, [0, 1, 2, 3]) && last <= 0 && same(described, [null, null, HELP, null, WHY, REASON]), `Tab reaches each live box in order and passes over the locked ones, whose reasons describe them: ${JSON.stringify({ reached, last, described })}`);
      },
    },
  ],
});
