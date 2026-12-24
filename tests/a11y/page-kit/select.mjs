// Select's declarations (UVT-40), which page-kit.mjs joins to its own: shared/gallery/parts/select.tsx, every state of
// the part on one page, in each scheme. The gate measures its live words, targets and focus like any state's; what the
// gate lets pass, a locked select's faint words among it, and how it is drawn under the pointer, the state's setup
// proves first.
/* global document, getComputedStyle, matchMedia -- in the callbacks page.evaluate runs in the browser */
const EMPTY = '#select-empty';
const HELPED = '#select-helped';
const REFUSED = '#select-refused';
const LOCKED = '#select-locked';
const RULE = 'The opening and the ending may differ.';
const RESULT = 'The video lasts ten seconds.';
const HELP = 'The language the words are shown in.';
const OPENING_HELP = 'How the video begins.';
const PROBLEM = 'Slide needs a picture. Choose another opening, or add a picture first.';
const REASON = 'Locked while the video is made.';
const UNCHOSEN = 'Choose an ending';

// What a select says of itself: its label, what it reads, whether it is refused or locked, whether it has a tooltip, the
// words that describe it, in their order, and whether every one is there and drawn.
const read = (page, selector) => page.locator(selector).evaluate((e) => {
  const ids = (e.getAttribute('aria-describedby') ?? '').split(' ').filter(Boolean);
  const words = ids.map((id) => document.getElementById(id));
  return {
    label: e.labels[0].textContent, reads: e.selectedOptions[0]?.textContent ?? null, refused: e.getAttribute('aria-invalid') === 'true', locked: e.disabled, tooltip: e.title,
    words: words.map((w) => w?.textContent ?? null), drawn: words.every((w) => w !== null && w.getBoundingClientRect().height > 0),
    purpose: e.autocomplete,
  };
});

// What is not as the part has it, in words; none where all is well.
const faults = async (page) => {
  // The words of each selector on the ground behind them, whole and not faded; no reading with colours forced, when the
  // system's own colours stand.
  const contrast = (selectors) => page.evaluate((all) => {
    if (matchMedia('(forced-colors: active)').matches) return [];
    const channels = (colour) => { const [r, g, b, a = 1] = colour.match(/[\d.]+/g).map(Number); return { rgb: [r, g, b], a }; };
    const light = ({ rgb }) => rgb.map((v) => v / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
    const ground = (e) => { for (let p = e; p; p = p.parentElement) { const c = channels(getComputedStyle(p).backgroundColor); if (c.a === 1) return c; } return channels('rgb(255, 255, 255)'); };
    const ratio = (a, b) => { const [hi, lo] = [light(a), light(b)].sort((x, y) => y - x); return a.a === 1 ? (hi + 0.05) / (lo + 0.05) : 0; };
    const faded = (e) => { for (let p = e; p; p = p.parentElement) if (getComputedStyle(p).opacity !== '1') return true; return false; };
    return all.map((selector) => {
      const e = document.querySelector(selector);
      const s = getComputedStyle(e);
      const words = Math.min(ratio(channels(s.color), ground(e)), ratio(channels(s.webkitTextFillColor), ground(e)));
      return { selector, words: faded(e) ? 0 : words, edge: ratio(channels(s.borderTopColor), ground(e.parentElement)) };
    });
  }, selectors);
  const out = await page.evaluate(([refused, locked]) => {
    const wrong = [];
    for (const e of document.querySelectorAll('main select')) if (e.getBoundingClientRect().height < 44) wrong.push(`#${e.id} is under 44 px high`);
    if (getComputedStyle(document.querySelector(locked)).borderTopStyle !== 'dashed') wrong.push("the locked select's edge is not dashed");
    // The locked select's words, too long for a phone's line, are drawn whole: as tall as they are when laid out in the
    // room it gives them.
    const list = document.querySelector(locked);
    const s = getComputedStyle(list);
    const words = document.createElement('div');
    Object.assign(words.style, { position: 'absolute', visibility: 'hidden', font: s.font, letterSpacing: s.letterSpacing, wordSpacing: s.wordSpacing, inlineSize: `${list.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight)}px` });
    words.textContent = list.selectedOptions[0].textContent;
    document.body.append(words);
    const [needs, has] = [words.getBoundingClientRect().height, list.clientHeight - parseFloat(s.paddingTop) - parseFloat(s.paddingBottom)];
    words.remove();
    if (s.whiteSpace !== 'normal' || has + 1 < needs) wrong.push(`the locked select shows ${has} px of its ${needs} px of words`);
    // The mark and the arrow stand side by side inside the refused select, clear of the room its words are drawn in.
    const field = document.querySelector(refused);
    const [arrow, mark] = [...field.parentElement.querySelectorAll('svg')].map((e) => e.getBoundingClientRect());
    const box = field.getBoundingClientRect();
    const to = box.right - parseFloat(getComputedStyle(field).paddingRight);
    if (!mark || !(mark.width > 0 && mark.left >= to && mark.right <= arrow.left && arrow.right <= box.right)) wrong.push("the refused select's mark is not clear of its words and its arrow");
    return wrong;
  }, [REFUSED, LOCKED]);
  for (const { selector, words, edge } of await contrast([LOCKED, `label[for="${LOCKED.slice(1)}"]`, `${LOCKED}-helper-text`])) {
    if (words < 7) out.push(`${selector} is ${words.toFixed(2)}:1`);
    if (selector === LOCKED && edge < 3) out.push(`${selector}'s edge is ${edge.toFixed(2)}:1`);
  }
  for (const selector of [HELPED, LOCKED]) {
    await page.locator(selector).hover();
    for (const { words } of await contrast([selector])) if (words < 7) out.push(`${selector} under the pointer is ${words.toFixed(2)}:1`);
  }
  await page.mouse.move(0, 0);
  return out;
};
const prove = (toTop) => async (page) => {
  await page.locator(LOCKED).waitFor();
  const wrong = await faults(page);
  if (wrong.length) throw new Error(`the selects are not drawn as they should be: ${wrong.join('; ')}`);
  await toTop(page);
};

const options = (names, chosen) => names.map((name) => `      - option "${name}"${name === UNCHOSEN ? ' [disabled]' : ''}${name === chosen ? ' [selected]' : ''}`).join('\n');
const ENDINGS = ['Cut', 'Fade', 'Slide'];
const ONSETS = ['The last second of the video you chose', 'A held last frame'];
// Written from shared/gallery/parts/select.tsx: the section's heading; the step, a region named by its heading; the first line that describes
// one of them from elsewhere; each select named by its label, with its options and its words beneath; the other line.
const snapshot = (opening, words) => `- main:
  - heading "Select" [level=1]
  - heading "Lists on a step" [level=2]
  - region "1. Choose how it looks":
    - heading "1. Choose how it looks" [level=3]
    - paragraph: ${RULE}
    - text: Ending
    - combobox "Ending":
${options([UNCHOSEN, ...ENDINGS], UNCHOSEN)}
    - text: Language
    - combobox "Language":
${options(['English', '中文'], 'English')}
    - text: ${HELP} Opening
    - combobox "Opening":
${options(ENDINGS, opening)}
    - text: ${words} Plays over
    - combobox "Plays over" [disabled]:
${options(ONSETS, ONSETS[0])}
    - text: ${REASON}
    - paragraph: ${RESULT}`;

const chooseEnding = {
  name: 'choose an ending where none was chosen, and no way back to none',
  run: async ({ page }) => {
    const before = (await read(page, EMPTY)).reads;
    await page.locator(EMPTY).selectOption('fade');
    return before === UNCHOSEN && (await read(page, EMPTY)).reads === 'Fade' && (await page.locator(`${EMPTY} option`).allTextContents()).join() === ENDINGS.join();
  },
};
const putRight = {
  name: 'be told an opening will not do, then choose another',
  run: async ({ page }) => {
    const wrong = await read(page, REFUSED);
    await page.locator(REFUSED).selectOption('cut');
    const right = await read(page, REFUSED);
    return wrong.refused && wrong.words[0] === PROBLEM && wrong.drawn && !right.refused && right.words[0] === OPENING_HELP && right.drawn;
  },
};
const KEEPS = {
  content: [
    'h1', '.gallery-heading', '#select-step', '#select-rule', '#select-result', ...[EMPTY, HELPED, REFUSED, LOCKED].flatMap((field) => [`label[for="${field.slice(1)}"]`, field]),
    `${HELPED}-helper-text`, `${REFUSED}-error-msg`, `${LOCKED}-helper-text`,
  ],
  cues: [`${REFUSED}-error-msg`],
  functions: [chooseEnding, putRight],
};

export const select = ({ path, setup, toTop, tabKey, focused, same }) => ({
  states: ['light', 'dark'].map((scheme) => ({
    name: scheme === 'light' ? 'page-kit-select' : 'page-kit-select-dark',
    path: path('select'),
    setup: setup(scheme, prove(toTop)),
    snapshot: snapshot('Slide', PROBLEM),
    keeps: KEEPS,
    interactions: [{ name: 'choose another opening', run: ({ page }) => page.locator(REFUSED).selectOption('cut'), snapshot: snapshot('Cut', OPENING_HELP) }],
  })),
  keyboardFunctions: [
    // By its first letter, which every system's closed list takes, where an arrow opens it on some.
    {
      name: 'page-kit-select-choose',
      state: 'page-kit-select',
      steps: [{ focus: EMPTY }, { type: 'F' }, { press: 'Tab' }],
      check: async ({ page }) => (await read(page, EMPTY)).reads === 'Fade' && (await focused(page)) === 'Language',
    },
  ],
  journeys: [
    {
      // Each select with its label, described by the words that show and by every line elsewhere it is given, after them,
      // all in view (3.3.2, 3.3.5), and with no tooltip; the refused one's say what is wrong and what to do (3.3.1, 3.3.3),
      // and go when another is chosen; the locked one's say why, and Tab passes it. Reaching one changes nothing.
      name: 'page-kit-select-words',
      method: 'j-forms',
      rows: ['1.3.5', '3.3.1', '3.3.2', '3.3.3', '3.3.5'],
      run: async ({ page, open, record }) => {
        await open('page-kit-select');
        const all = async () => { const out = []; for (const selector of [EMPTY, HELPED, REFUSED, LOCKED]) out.push(await read(page, selector)); return out; };
        const fields = await all();
        const walked = [];
        for (let i = 0; i < 4; i += 1) {
          await page.keyboard.press(tabKey(page));
          walked.push(await focused(page));
        }
        const untouched = same(await all(), fields);
        await page.locator(REFUSED).selectOption('fade');
        const right = await read(page, REFUSED);
        const evidence = JSON.stringify({ fields, walked, untouched, right });
        const told = fields[2].refused && fields[2].words[0] === PROBLEM && fields[2].drawn;
        record('1.3.5', fields.every((f) => f.purpose === 'off'), `no select asks about the person using the page: ${evidence}`);
        record('3.3.1', told && !right.refused && right.reads === 'Fade' && same(right.words, [OPENING_HELP]), `the error is beside its refused select, described by it, and gone when another is chosen: ${evidence}`);
        record('3.3.2', same(fields.map((f) => f.label), ['Ending', 'Language', 'Opening', 'Plays over']), `each select has its visible label: ${evidence}`);
        record('3.3.3', told, `the error says what to do: ${evidence}`);
        record('3.3.5', untouched && same(fields.map((f) => f.words), [[RULE, RESULT], [HELP], [PROBLEM], [REASON, RESULT]]) && fields.every((f) => f.drawn && f.tooltip === '') && fields[3].locked && !walked.includes('Plays over'), `each select is described by its words and every line it is given, in view, the locked one by why it is locked: ${evidence}`);
      },
    },
  ],
});
