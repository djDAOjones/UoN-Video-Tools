// Text area's declarations (UVT-40), which page-kit.mjs joins to its own: shared/gallery/parts/text-area.tsx, every
// state of the part on one page, in each scheme. The gate measures its live words, targets and focus like any state's;
// what the gate lets pass, a locked field's faint words among it, the state's setup proves first.
/* global document, getComputedStyle, matchMedia -- in the callbacks page.evaluate runs in the browser */
const EMPTY = '#area-empty';
const HELPED = '#area-helped';
const REFUSED = '#area-refused';
const LOCKED = '#area-locked';
const NOTE = 'Nothing typed here is kept.';
const HELP = 'Press Enter to start a new line.';
const LIMIT = 'Up to 40 characters.';
const PROBLEM = 'This summary is too long. Shorten it to 40 characters.';
const REASON = 'Locked while the video is made.';
const TOO_LONG = 'A summary that runs on well past the forty characters it may have';
// As long, in a script that runs from right to left.
const TOO_LONG_RIGHT_TO_LEFT = 'תקציר ארוך מאוד שנכתב רק כדי לבדוק את השדה הזה עד הסוף';

// What a field says of itself: its label, what it holds, whether it is refused or locked, the words that describe it, in
// their order, and whether every one is there and drawn.
const read = (page, selector) => page.locator(selector).evaluate((e) => {
  const ids = (e.getAttribute('aria-describedby') ?? '').split(' ').filter(Boolean);
  const words = ids.map((id) => document.getElementById(id));
  return {
    label: e.labels[0].textContent, value: e.value, refused: e.getAttribute('aria-invalid') === 'true', locked: e.disabled,
    words: words.map((w) => w?.textContent ?? null), drawn: words.every((w) => w !== null && w.getBoundingClientRect().height > 0),
    purpose: e.autocomplete, runs: getComputedStyle(e).direction,
  };
});
// Whether the mark on the refused field stands inside it, clear of the room its words are drawn in.
const markIsClear = (page) => page.locator(REFUSED).evaluate((e) => {
  const mark = e.parentElement.querySelector('svg')?.getBoundingClientRect();
  if (!mark) return false;
  const box = e.getBoundingClientRect();
  const s = getComputedStyle(e);
  const from = box.left + parseFloat(s.borderLeftWidth) + parseFloat(s.paddingLeft);
  const to = box.right - parseFloat(s.borderRightWidth) - parseFloat(s.paddingRight);
  return mark.width > 0 && to > from && mark.left >= box.left && mark.right <= box.right && (mark.right <= from || mark.left >= to);
});

// What is not as the part has it, in words; none where all is well.
const faults = async (page) => {
  const out = [];
  if (!(await markIsClear(page))) out.push("the refused field's mark is over its words");
  const found = await page.evaluate(([refused, locked]) => {
    const wrong = [];
    for (const e of document.querySelectorAll('main textarea')) if (e.getBoundingClientRect().height < 44) wrong.push(`#${e.id} is under 44 px high`);
    if (document.querySelectorAll('main [role="alert"], main [aria-live]').length) wrong.push('a live region of its own');
    const field = document.querySelector(locked);
    if (getComputedStyle(field).borderTopStyle !== 'dashed') wrong.push("the locked field's edge is not dashed");
    if (getComputedStyle(document.querySelector(refused)).borderTopStyle === 'dashed') wrong.push("the refused field's edge is dashed");
    // With colours forced the system's own colours stand.
    if (matchMedia('(forced-colors: active)').matches) return wrong;
    const channels = (colour) => { const [r, g, b, a = 1] = colour.match(/[\d.]+/g).map(Number); return { rgb: [r, g, b], a }; };
    const light = ({ rgb }) => rgb.map((v) => v / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
    const ground = (e) => { for (let p = e; p; p = p.parentElement) { const c = channels(getComputedStyle(p).backgroundColor); if (c.a === 1) return c; } return channels('rgb(255, 255, 255)'); };
    const ratio = (a, b) => { const [hi, lo] = [light(a), light(b)].sort((x, y) => y - x); return a.a === 1 ? (hi + 0.05) / (lo + 0.05) : 0; };
    const faded = (e) => { for (let p = e; p; p = p.parentElement) if (getComputedStyle(p).opacity !== '1') return true; return false; };
    for (const e of [field, field.labels[0], document.querySelector(`${locked}-helper-text`)]) {
      const s = getComputedStyle(e);
      const words = Math.min(ratio(channels(s.color), ground(e)), ratio(channels(s.webkitTextFillColor), ground(e)));
      if (faded(e) || words < 7) wrong.push(`the locked field's ${e.localName} is ${words.toFixed(2)}:1`);
    }
    const edge = ratio(channels(getComputedStyle(field).borderTopColor), ground(field.parentElement));
    if (edge < 3) wrong.push(`the locked field's edge is ${edge.toFixed(2)}:1`);
    return wrong;
  }, [REFUSED, LOCKED]);
  return [...out, ...found];
};
const prove = async (page) => {
  await page.locator(LOCKED).waitFor();
  const wrong = await faults(page);
  if (wrong.length) throw new Error(`the text areas are not drawn as they should be: ${wrong.join('; ')}`);
};

// Written from shared/gallery/parts/text-area.tsx: the section's heading; the step, a region named by its heading; the note the first two
// share; each field named by its label with what it holds, and its words beneath.
const snapshot = (summary, words) => `- main:
  - heading "Text area" [level=1]
  - heading "Fields on a step" [level=2]
  - region "1. Type the words":
    - heading "1. Type the words" [level=3]
    - paragraph: ${NOTE}
    - text: Notes
    - textbox "Notes"
    - text: Subtitle
    - textbox "Subtitle": Week 1 How the course works
    - text: ${HELP} Summary
    - textbox "Summary": ${summary}
    - text: ${words} Credits
    - textbox "Credits" [disabled]: Ada Example Ben Example
    - text: ${REASON}`;

const putRight = {
  name: 'be told a summary is too long, then put it right',
  run: async ({ page }) => {
    const wrong = await read(page, REFUSED);
    await page.locator(REFUSED).fill('A summary');
    const right = await read(page, REFUSED);
    return wrong.refused && wrong.words[0] === PROBLEM && wrong.drawn && !right.refused && right.words[0] === LIMIT && right.drawn;
  },
};
const typeNotes = {
  name: 'type notes of two lines',
  run: async ({ page }) => {
    await page.locator(EMPTY).focus();
    await page.keyboard.type('One');
    await page.keyboard.press('Enter');
    await page.keyboard.type('Two');
    return (await read(page, EMPTY)).value === 'One\nTwo';
  },
};
const KEEPS = {
  content: [
    'h1', '.gallery-heading', '#area-step', '#text-area-note', ...[EMPTY, HELPED, REFUSED, LOCKED].flatMap((field) => [`label[for="${field.slice(1)}"]`, field]),
    `${HELPED}-helper-text`, `${REFUSED}-error-msg`, `${LOCKED}-helper-text`,
  ],
  cues: [`${REFUSED}-error-msg`],
  functions: [typeNotes, putRight],
};

export const textArea = ({ path, setup, tabKey, focused, same }) => ({
  states: ['light', 'dark'].map((scheme) => ({
    name: scheme === 'light' ? 'page-kit-text-area' : 'page-kit-text-area-dark',
    path: path('text-area'),
    setup: setup(scheme, prove),
    snapshot: snapshot(TOO_LONG, PROBLEM),
    keeps: KEEPS,
    interactions: [{ name: 'put the summary right', run: ({ page }) => page.locator(REFUSED).fill('A summary'), snapshot: snapshot('A summary', LIMIT) }],
  })),
  keyboardFunctions: [
    // Enter starts a line and Tab leaves, so nothing typed traps the keys (2.1.2).
    {
      name: 'page-kit-text-area-type',
      state: 'page-kit-text-area',
      steps: [{ focus: EMPTY }, { type: 'One' }, { press: 'Enter' }, { type: 'Two' }, { press: 'Tab' }],
      check: async ({ page }) => (await read(page, EMPTY)).value === 'One\nTwo' && (await focused(page)) === 'Subtitle',
    },
  ],
  journeys: [
    {
      // Each field with its label, described by the words that show and by those elsewhere it is given, after them, every
      // one in view (3.3.2, 3.3.5); the refused one's say what is wrong and what to do (3.3.1, 3.3.3), its mark clear of
      // what is typed whichever way that runs, and go when it is put right; the locked one's say why, and Tab passes it.
      name: 'page-kit-text-area-words',
      method: 'j-forms',
      rows: ['1.3.5', '3.3.1', '3.3.2', '3.3.3', '3.3.5'],
      run: async ({ page, open, record }) => {
        await open('page-kit-text-area');
        const fields = [];
        for (const selector of [EMPTY, HELPED, REFUSED, LOCKED]) fields.push(await read(page, selector));
        await page.locator(REFUSED).focus();
        await page.keyboard.press(tabKey(page));
        const after = await focused(page);
        const marks = [];
        for (const words of [TOO_LONG, TOO_LONG_RIGHT_TO_LEFT]) {
          await page.locator(REFUSED).fill(words);
          const { refused, runs } = await read(page, REFUSED);
          marks.push({ refused, runs, clear: await markIsClear(page) });
        }
        await page.locator(REFUSED).fill('A summary');
        const right = await read(page, REFUSED);
        const evidence = JSON.stringify({ fields, after, marks, right });
        const told = fields[2].refused && fields[2].words[0] === PROBLEM && fields[2].drawn;
        const legible = same(marks, [{ refused: true, runs: 'ltr', clear: true }, { refused: true, runs: 'rtl', clear: true }]);
        record('1.3.5', fields.every((f) => f.purpose === 'off'), `no field asks about the person using the page: ${evidence}`);
        record('3.3.1', told && legible && !right.refused && same(right.words, [LIMIT]), `the error is beside its refused field, described by it, its mark clear of the words whichever way they run, and gone when put right: ${evidence}`);
        record('3.3.2', same(fields.map((f) => f.label), ['Notes', 'Subtitle', 'Summary', 'Credits']), `each field has its visible label: ${evidence}`);
        record('3.3.3', told, `the error says what to do: ${evidence}`);
        record('3.3.5', same(fields.map((f) => f.words), [[NOTE], [HELP, NOTE], [PROBLEM], [REASON]]) && fields.every((f) => f.drawn) && fields[3].locked && after !== 'Credits', `each field is described by its words and those it is given, in view, the locked one by why it is locked: ${evidence}`);
      },
    },
  ],
});
