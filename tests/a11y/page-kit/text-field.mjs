// Two-line field's declarations (UVT-40), which page-kit.mjs joins to its own: shared/gallery/parts/text-field.tsx, the
// one-line field where it keeps its help in view and where it is locked, in each scheme; the field as it was built is
// among the first page's. The gate measures its live words, targets and focus like any state's; what the gate lets
// pass, a locked field's faint words among it, the state's setup proves first.
/* global document, getComputedStyle, matchMedia -- in the callbacks page.evaluate runs in the browser */
const EMPTY = '#field-empty';
const HELPED = '#field-helped';
const BOTH = '#field-both';
const LOCKED = '#field-locked';
const LOCKED_BOTH = '#field-locked-both';
const FIELDS = [EMPTY, HELPED, BOTH, LOCKED, LOCKED_BOTH];
const NOTE = 'Nothing typed here is kept.';
const PLACE_HELP = 'Where it was filmed.';
const HELP = 'It stands at the top of the video.';
const PROBLEM = 'This title is too long. Shorten it to 20 characters.';
const REASON = 'Locked while the video is made.';
const FOLDER_REASON = 'Locked while IntroductionToEnvironmentalScienceWeekOneMasterRecording.mp4 is read.';
const FOLDER_HELP = 'Where the video is saved.';
const TOO_LONG = 'A title well past its twenty characters';

// What a field says of itself: its label, what it holds, whether it is refused or locked, the words that describe it, in
// their order, and whether every one is there and drawn, each beneath the one before it.
const read = (page, selector) => page.locator(selector).evaluate((e) => {
  const ids = (e.getAttribute('aria-describedby') ?? '').split(' ').filter(Boolean);
  const words = ids.map((id) => document.getElementById(id));
  // The page's shared note, above the fields, is not one of a field's own lines.
  const own = words.filter((w) => w?.id.startsWith(`${e.id}-`)).map((w) => w.getBoundingClientRect());
  return {
    label: e.labels[0].textContent, value: e.value, refused: e.getAttribute('aria-invalid') === 'true', locked: e.disabled,
    words: words.map((w) => w?.textContent ?? null), drawn: words.every((w) => w !== null && w.getBoundingClientRect().height > 0),
    inOrder: own.every((box, i) => box.top >= (i === 0 ? e.getBoundingClientRect() : own[i - 1]).bottom), purpose: e.autocomplete,
  };
});

// What is not as the part has it, in words; none where all is well.
const faults = (page) => page.evaluate(([both, locked]) => {
  const wrong = [];
  for (const e of document.querySelectorAll('main input')) if (e.getBoundingClientRect().height < 44) wrong.push(`#${e.id} is under 44 px high`);
  const size = (selector) => getComputedStyle(document.querySelector(selector)).fontSize;
  if (size(`${both}-help`) !== size(`${both}-error-msg`)) wrong.push('the help that stays is not the size of the problem over it');
  const fields = locked.map((selector) => document.querySelector(selector));
  for (const field of fields) if (getComputedStyle(field).borderTopStyle !== 'dashed') wrong.push(`#${field.id}'s edge is not dashed`);
  // With colours forced the system's own colours stand.
  if (matchMedia('(forced-colors: active)').matches) return wrong;
  const channels = (colour) => { const [r, g, b, a = 1] = colour.match(/[\d.]+/g).map(Number); return { rgb: [r, g, b], a }; };
  const light = ({ rgb }) => rgb.map((v) => v / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
  const ground = (e) => { for (let p = e; p; p = p.parentElement) { const c = channels(getComputedStyle(p).backgroundColor); if (c.a === 1) return c; } return channels('rgb(255, 255, 255)'); };
  const ratio = (a, b) => { const [hi, lo] = [light(a), light(b)].sort((x, y) => y - x); return a.a === 1 ? (hi + 0.05) / (lo + 0.05) : 0; };
  const faded = (e) => { for (let p = e; p; p = p.parentElement) if (getComputedStyle(p).opacity !== '1') return true; return false; };
  for (const field of fields) {
    for (const e of [field, field.labels[0], ...field.getAttribute('aria-describedby').split(' ').map((id) => document.getElementById(id))]) {
      const s = getComputedStyle(e);
      const words = Math.min(ratio(channels(s.color), ground(e)), ratio(channels(s.webkitTextFillColor), ground(e)));
      if (faded(e) || words < 7) wrong.push(`#${field.id}'s ${e.id || e.localName} is ${words.toFixed(2)}:1`);
    }
    const edge = ratio(channels(getComputedStyle(field).borderTopColor), ground(field.parentElement));
    if (edge < 3) wrong.push(`#${field.id}'s edge is ${edge.toFixed(2)}:1`);
  }
  return wrong;
}, [BOTH, [LOCKED, LOCKED_BOTH]]);
const prove = async (page) => {
  await page.locator(LOCKED_BOTH).waitFor();
  const wrong = await faults(page);
  if (wrong.length) throw new Error(`the two-line fields are not drawn as they should be: ${wrong.join('; ')}`);
};

// Written from shared/gallery/parts/text-field.tsx: the section's heading; the step, a region named by its heading; the note two of them share;
// each field named by its label, Carbon's empty slot for a count beside it, then the problem or the lock's reason, and
// the help that stays, a paragraph of its own.
const snapshot = (title, problem) => `- main:
  - heading "Two-line field" [level=1]
  - heading "Fields on a step" [level=2]
  - region "1. Type the words":
    - heading "1. Type the words" [level=3]
    - paragraph: ${NOTE}
    - text: Speaker
    - textbox "Speaker"
    - alert
    - text: Place
    - textbox "Place": Nottingham
    - alert
    - paragraph: ${PLACE_HELP}
    - text: Title
    - textbox "Title": ${title}
    - alert${problem ? `\n    - text: ${problem}` : ''}
    - paragraph: ${HELP}
    - text: File name
    - textbox "File name" [disabled]: week-1
    - alert
    - text: ${REASON} Folder
    - textbox "Folder" [disabled]: Videos
    - alert
    - text: ${FOLDER_REASON}
    - paragraph: ${FOLDER_HELP}`;

const putRight = {
  name: 'be told a title is too long with its help still in view, then put it right',
  run: async ({ page }) => {
    const wrong = await read(page, BOTH);
    await page.locator(BOTH).fill('A title');
    const right = await read(page, BOTH);
    return wrong.refused && wrong.words[0] === PROBLEM && wrong.words[1] === HELP && wrong.drawn && !right.refused && right.words[0] === HELP && right.drawn;
  },
};
const KEEPS = {
  content: [
    'h1', '.gallery-heading', '#field-step', '#text-field-note', ...FIELDS.flatMap((field) => [`label[for="${field.slice(1)}"]`, field]),
    `${HELPED}-help`, `${BOTH}-error-msg`, `${BOTH}-help`, `${LOCKED}-helper-text`, `${LOCKED_BOTH}-helper-text`, `${LOCKED_BOTH}-help`,
  ],
  cues: [`${BOTH}-error-msg`],
  functions: [putRight],
};

export const textField = ({ path, setup, tabKey, focused, same }) => ({
  states: ['light', 'dark'].map((scheme) => ({
    name: scheme === 'light' ? 'page-kit-text-field' : 'page-kit-text-field-dark',
    path: path('text-field'),
    setup: setup(scheme, prove),
    snapshot: snapshot(TOO_LONG, PROBLEM),
    keeps: KEEPS,
    interactions: [{ name: 'put the title right', run: ({ page }) => page.locator(BOTH).fill('A title'), snapshot: snapshot('A title', '') }],
  })),
  keyboardFunctions: [
    {
      name: 'page-kit-text-field-type',
      state: 'page-kit-text-field',
      // Its help comes with the first letter, and the rest still go into the field.
      steps: [{ focus: EMPTY }, { type: 'Ada' }, { press: 'Tab' }],
      check: async ({ page }) => { const { value, words } = await read(page, EMPTY); return value === 'Ada' && same(words, ['Check the spelling.']) && (await focused(page)) === 'Place'; },
    },
  ],
  journeys: [
    {
      // The refused field says what is wrong and what to do (3.3.1, 3.3.3) with its help still in view beneath (3.3.5),
      // described by both and then by the line elsewhere it is given; put right, the problem goes, the help stays, and
      // focus is still in the field. The locked ones say why, one with its help kept, and Tab passes them.
      name: 'page-kit-text-field-words',
      method: 'j-forms',
      rows: ['1.3.5', '3.3.1', '3.3.2', '3.3.3', '3.3.5'],
      run: async ({ page, open, record }) => {
        await open('page-kit-text-field');
        const fields = [];
        for (const selector of FIELDS) fields.push(await read(page, selector));
        const walked = [];
        for (let i = 0; i < 4; i += 1) {
          await page.keyboard.press(tabKey(page));
          walked.push(await focused(page));
        }
        // The caret at the end: Tab has selected the whole title, and End moves no caret on a Mac.
        await page.locator(BOTH).focus();
        await page.locator(BOTH).evaluate((e) => e.setSelectionRange(e.value.length, e.value.length));
        for (let i = TOO_LONG.length; i > 20; i -= 1) await page.keyboard.press('Backspace');
        const right = { ...(await read(page, BOTH)), on: await focused(page) };
        const evidence = JSON.stringify({ fields, walked, right });
        const told = fields[2].refused && fields[2].words[0] === PROBLEM && fields[2].drawn;
        record('1.3.5', fields.every((f) => f.purpose === 'off'), `no field asks about the person using the page: ${evidence}`);
        record('3.3.1', told && !right.refused && right.value === TOO_LONG.slice(0, 20) && right.on === 'Title' && same(right.words, [HELP, NOTE]), `the error is beside its refused field, described by it, and gone when put right, focus and the help staying: ${evidence}`);
        record('3.3.2', same(fields.map((f) => f.label), ['Speaker', 'Place', 'Title', 'File name', 'Folder']), `each field has its visible label: ${evidence}`);
        record('3.3.3', told, `the error says what to do: ${evidence}`);
        record('3.3.5', same(fields.map((f) => f.words), [[], [PLACE_HELP, NOTE], [PROBLEM, HELP, NOTE], [REASON], [FOLDER_REASON, FOLDER_HELP]]) && fields.every((f) => f.drawn && f.inOrder) && fields[3].locked && fields[4].locked && !walked.includes('File name') && !walked.includes('Folder'), `each field is described by its problem or lock, its help and the line it is given, all in view in that order: ${evidence}`);
      },
    },
  ],
});
