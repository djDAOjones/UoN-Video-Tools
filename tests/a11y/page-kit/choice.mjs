// The declarations of what UVT-38 added to the kit's choice, which page-kit.mjs joins to its own:
// shared/gallery/parts/choice.tsx, in each scheme. What the gate lets pass, a locked option's words and edge, the
// state's setup measures first.
import { measure } from './mends.mjs';
/* global document, getComputedStyle, matchMedia -- in the callbacks page.evaluate runs in the browser */
const button = (choice, n) => `.example-${choice} button:nth-child(${n})`;
const OPEN = ['size', 'colour'];
const LOCKED = ['locked-colour', 'locked-size'];
const BEST = ['High quality, to publish', 'For a video site.'];
const SMALLER = ['Smaller file, to send', 'For email, messages and work handed in where there is a limit on size.'];
const WHY = 'Not used, since there is no ending.';
const REASON = 'The video is being made. Its size cannot change now.';

const prove = async (page) => {
  const locked = LOCKED.flatMap((choice) => [button(choice, 1), button(choice, 2)]);
  const shut = await page.evaluate(() => [...document.querySelectorAll('fieldset')].map((e) => e.disabled));
  const edges = await page.evaluate((all) => all.map((selector) => getComputedStyle(document.querySelector(selector)).borderTopStyle), locked);
  const wrong = JSON.stringify(edges) === JSON.stringify(['solid', 'dashed', 'dashed', 'solid']) ? [] : [`the locked options' edges are ${edges.join(', ')}`];
  if (JSON.stringify(shut) !== JSON.stringify([false, false, true, true])) wrong.push(`the groups locked are ${shut.join(', ')}`);
  if (!(await page.evaluate(() => matchMedia('(forced-colors: active)').matches))) {
    for (const { selector, words, edge } of await measure(page, locked)) if (words < 7 || edge < 3) wrong.push(`${selector} has words at ${words.toFixed(2)}:1 and an edge at ${edge.toFixed(2)}:1`);
    for (const { selector, words } of await measure(page, ['.example-locked-colour .help', '#example-reason', ...[1, 2].flatMap((n) => ['name', 'detail'].map((part) => `${button('locked-size', n)} .segment-${part}`))])) if (words < 7) wrong.push(`${selector} is ${words.toFixed(2)}:1`);
  }
  if (wrong.length) throw new Error(`the locked choices are not drawn: ${wrong.join('; ')}`);
};

const SNAPSHOT = `
- main:
  - heading "Choice" [level=1]
  - heading "Options with more than a name" [level=2]
  - region "1. Open choices":
    - heading "1. Open choices" [level=3]
    - group "File size":
      - text: File size
      - button "${BEST.join(' ')}"
      - button "${SMALLER.join(' ')}"
    - group "Colour":
      - text: Colour
      - button "Blue"
      - button "White"
  - region "2. Locked choices":
    - heading "2. Locked choices" [level=3]
    - group "Colour of the ending":
      - text: Colour of the ending
      - button "Blue" [disabled]
      - button "White" [disabled]
      - paragraph: ${WHY}
    - paragraph: ${REASON}
    - group "Size being made":
      - text: Size being made
      - button "${BEST.join(' ')}" [disabled]
      - button "${SMALLER.join(' ')}" [disabled]`;

// Which options of a choice are marked, for a reader and, by more than a fill, for the eye.
const marked = (page, choice) => page.locator(`.example-${choice} button`).evaluateAll((all) => all.map((e) => [e.getAttribute('aria-current'), getComputedStyle(e).textDecorationLine.includes('underline')]));
const FIRST = [['true', true], [null, false]];
const SECOND = [...FIRST].reverse();

// Each swatch in its own colour, with the colours forced as without.
const sampled = {
  name: 'see each colour, open or locked, as a sample of itself',
  run: async ({ page }) => {
    const drawn = await page.locator('.segment-swatch').evaluateAll((all) => all.map((e) => getComputedStyle(e).backgroundColor));
    return drawn.join() === ['rgb(0, 0, 128)', 'rgb(255, 255, 255)', 'rgb(0, 0, 128)', 'rgb(255, 255, 255)'].join();
  },
};

const choose = (choice, same) => ({
  name: `choose the other ${choice} and then the first again, the one chosen marked by more than its fill`,
  run: async ({ page }) => {
    const seen = [await marked(page, choice)];
    for (const n of [2, 1]) {
      await page.locator(button(choice, n)).click();
      seen.push(await marked(page, choice));
    }
    return same(seen, [FIRST, SECOND, FIRST]);
  },
});

export const choice = ({ path, setup, focused, same }) => ({
  states: ['light', 'dark'].map((scheme) => ({
    name: scheme === 'light' ? 'page-kit-choice' : 'page-kit-choice-dark',
    path: path('choice'),
    setup: setup(scheme, prove),
    snapshot: SNAPSHOT,
    keeps: {
      content: [
        'h1', 'h2', '#step-open', '#step-locked', '.example-locked-colour .help', '#example-reason',
        ...[...OPEN, ...LOCKED].flatMap((name) => [`.example-${name} legend`, button(name, 1), button(name, 2)]),
        ...['size', 'locked-size'].flatMap((name) => [1, 2].flatMap((n) => [`${button(name, n)} .segment-name`, `${button(name, n)} .segment-detail`])),
        ...['colour', 'locked-colour'].flatMap((name) => [1, 2].map((n) => `${button(name, n)} .segment-swatch`)),
      ],
      cues: [...OPEN, ...LOCKED].map((name) => `.example-${name} [aria-current="true"]`),
      functions: [...OPEN.map((name) => choose(name, same)), sampled],
    },
    // The tree does not show which option is current: the functions above read it.
    interactions: OPEN.map((name) => ({ name: `choose the other ${name}`, run: ({ page }) => page.locator(button(name, 2)).click(), snapshot: SNAPSHOT })),
  })),
  keyboardFunctions: [
    {
      name: 'page-kit-choice-choose',
      state: 'page-kit-choice',
      steps: [{ focus: button('size', 2) }, { press: 'Enter' }],
      check: async ({ page }) => same(await marked(page, 'size'), SECOND) && (await focused(page)) === SMALLER.join(' '),
    },
  ],
  journeys: [
    {
      name: 'page-kit-choice-order',
      method: 'j-order',
      rows: ['2.4.3'],
      run: async ({ page, open, record, tab }) => {
        await open('page-kit-choice');
        const reached = [];
        // One Tab more than there are open controls leaves them all: for the page itself, or round to the first again.
        for (let i = 0; i <= 4; i += 1) {
          await tab();
          reached.push(await page.evaluate(() => [...document.querySelectorAll('button')].indexOf(document.activeElement)));
        }
        const last = reached.pop();
        const described = await page.evaluate(() => [...document.querySelectorAll('fieldset')].map((e) => document.getElementById(e.getAttribute('aria-describedby'))?.textContent ?? null));
        record('2.4.3', same(reached, [0, 1, 2, 3]) && last <= 0 && same(described, [null, null, WHY, REASON]), `Tab reaches each open option in order and passes over the locked ones, whose groups say why: ${JSON.stringify({ reached, last, described })}`);
      },
    },
  ],
});
