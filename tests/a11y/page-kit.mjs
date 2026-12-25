// The page kit's declarations for the accessibility gate (UVT-25), beside the lobbies' in project.mjs, which joins them
// to its own: the proof page, shared/gallery/, on which every part of shared/ui/ is drawn in every state it has. The
// gate's server builds it fresh and serves it at `page-kit/` under the lobbies' base path (scripts/serve-lobby.mjs);
// nothing publishes it (scripts/build-gallery.test.mjs). Its colours are plain greys and its bands' class its own, so
// what is judged here is the parts and not an organisation's tokens, which each tool's own gate judges.
import { readdirSync, readFileSync } from 'node:fs';
import { checkbox } from './page-kit/checkbox.mjs';
import { choice } from './page-kit/choice.mjs';
import { dialog } from './page-kit/dialog.mjs';
import { disclosure } from './page-kit/disclosure.mjs';
import { filePicker } from './page-kit/file-picker.mjs';
import { helpTip } from './page-kit/help-tip.mjs';
import { mends } from './page-kit/mends.mjs';
import { progressBar } from './page-kit/progress-bar.mjs';
import { reportDialog } from './page-kit/report-dialog.mjs';
import { select } from './page-kit/select.mjs';
import { textArea } from './page-kit/text-area.mjs';
import { textField } from './page-kit/text-field.mjs';
import { trimRange } from './page-kit/trim-range.mjs';

/* global document, window, matchMedia, getComputedStyle, CustomEvent, MutationObserver -- in the callbacks page.evaluate runs in the browser */
const READY_MILLISECONDS = 5_000;
// The proof page's folder under the base path.
const FOLDER = 'page-kit/';

const TITLE = 'Page kit';
const START = 'Start again';
const KEEP = 'Keep it';
// As long a label as a tool has today, so a phone's column is held to it (1.4.10).
const DISCARD = 'Discard it and start again with a new one';
const KEPT = 'Kept. Nothing has changed.';
const DISCARDED = 'Discarded. You can start again.';
const QUESTION = 'Keep the example you made?';
// The form: a title too long for its field, what is wrong with it beside the field, and the same said with its label.
const TOO_LONG = 'A title well past its twenty characters';
// The same, in a script that runs from right to left.
const TOO_LONG_RIGHT_TO_LEFT = 'כותרת ארוכה מאוד לבדיקה';
const PROBLEM = 'This title is too long. Shorten it to 20 characters.';
const TITLE_HELP = 'Up to 20 characters.';
const LINES_HELP = 'Leave a line empty to leave it out.';
const SIZE_HELP = 'Large is sharper. Small is quicker to make.';

// The switcher's languages in its order, each by its own name; and the parts' words in each, as shared/gallery/words.ts
// has them, reviewed: the skip link, the switcher's legend, what its status says once the page is in that language, and
// the machine-translation note, which English has none of.
const LANGUAGES = ['en-GB', 'zh-Hans', 'ms-MY'];
const NAMES = { 'en-GB': 'English', 'zh-Hans': '中文', 'ms-MY': 'Bahasa Malaysia' };
const WORDS = {
  'en-GB': { skip: 'Skip to main content', label: 'Page language', switched: 'Page language: English.' },
  'zh-Hans': {
    skip: '跳至内容', label: '页面语言', switched: '页面语言：中文。',
    note: ['机器翻译', '本页面由机器从英文翻译而来，部分措辞可能有误。', '发送电子邮件至 wording@example.org，提出更好的措辞'],
  },
  'ms-MY': {
    skip: 'Langkau ke kandungan utama', label: 'Bahasa halaman', switched: 'Bahasa halaman: Bahasa Malaysia.',
    note: ['Terjemahan mesin', 'Halaman ini diterjemahkan daripada bahasa Inggeris oleh komputer, jadi beberapa perkataan mungkin tidak tepat.', 'Cadangkan perkataan yang lebih baik melalui e-mel ke wording@example.org'],
  },
};
// The note's email link: the stand-in address, and a subject naming the page in English and the language by its own name.
const feedback = (tag) => `mailto:wording@example.org?subject=${encodeURIComponent(`Page kit translation: ${NAMES[tag]}`)}`;

// The proof page's forms. Between them: the page in each scheme and each language, the question asked and a field
// refused in each scheme (`asked`),
// and the page as a tool with the least draws it (`plain`), with no logo, one language, so no switcher, and no address
// for better wording, so a note without its link.
const FORMS = {
  'page-kit': { query: '', scheme: 'light', language: 'en-GB', plain: false, asked: false },
  'page-kit-dark': { query: '', scheme: 'dark', language: 'en-GB', plain: false, asked: true },
  'page-kit-plain': { query: '?plain&lang=zh-Hans', scheme: 'light', language: 'zh-Hans', plain: true, asked: true },
  'page-kit-zh-hans': { query: '?lang=zh-Hans', scheme: 'light', language: 'zh-Hans', plain: false, asked: false },
  'page-kit-ms-my': { query: '?lang=ms-MY', scheme: 'dark', language: 'ms-MY', plain: false, asked: false },
};

// The parts shown one at a time, at `?part=` with the name each has here, as shared/gallery/gallery.tsx lists them. Each
// one's states, keys and journeys are its own file's, joined beside those of FORMS and never among them: the checks
// here assume the first page's order, its words and its buttons. A section is given `kit`, below, and returns
// { states, keyboardFunctions, journeys } as project.mjs has them, each name opening with `page-kit-` and its own.
const SECTIONS = {
  checkbox,
  'progress-bar': progressBar,
  'text-area': textArea,
  select,
  'text-field': textField,
  disclosure,
  'help-tip': helpTip,
  dialog,
  'report-dialog': reportDialog,
  'file-picker': filePicker,
  'trim-range': trimRange,
  choice,
  mends,
};
// The parts left out of one of the places that join them, by the files there are: here, and the page's styles, of which
// `mends` has none. An empty part shows nothing, so only this tells one that is not joined.
const unjoined = () => {
  const names = readdirSync('tests/a11y/page-kit').map((file) => file.replace(/\.mjs$/, ''));
  const styles = readFileSync('shared/gallery/gallery.scss', 'utf8').replace(/\/\*[^]*?\*\/|\/\/.*$/gm, '');
  return [
    ...names.filter((name) => !Object.hasOwn(SECTIONS, name)).map((name) => `${name} in page-kit.mjs`),
    ...names.filter((name) => name !== 'mends' && !(styles.includes(`@use '../styles/parts/${name}';`) && styles.includes(`@include ${name}.styles;`))).map((name) => `${name} in gallery.scss`),
  ];
};
const partPath = (base, name, query = '') => `${base}${FOLDER}?part=${name}${query}`;

const SWITCHER = '.language-switcher';
const LANGUAGE_STATUS = '.language-status';
const ANSWER_STATUS = '.gallery-status';
const SKIP_LINK = 'a[href="#main"]';
const START_BUTTON = 'main section > button';
const KEEP_BUTTON = '.question-actions button:nth-child(1)';
const DISCARD_BUTTON = '.question-actions button:nth-child(2)';
const TITLE_FIELD = '#example-title';
const LINE_1 = '#example-line-1';
const LINE_2 = '#example-line-2';
const ENDING = '#example-ending';
const FORM_STATUS = '#step-words ~ [role="status"]';
const sizeButton = (n) => `.step .segments button:nth-child(${n})`;
const languageButton = (tag) => `${SWITCHER} button[lang="${tag}"]`;

// Tab as the pack's helpers send it (tests/a11y/helpers.ts, tabKey): Option+Tab in WebKit on macOS, which reaches every
// control there; Tab elsewhere. Declarations cannot import the helpers, which import this file.
const tabKey = (page) => `${page.context().browser()?.browserType().name() === 'webkit' && process.platform === 'darwin' ? 'Alt+' : ''}Tab`;
// The name of the focused control: a field's its label, any other's its words; null on the page itself.
const focused = (page) => page.evaluate(() => {
  const e = document.activeElement;
  return !e || e === document.body ? null : (e.labels?.[0] ?? e).textContent.trim();
});
// Whether the skip link has done its work: the address holds its fragment and the content holds focus.
const skipped = (page) => page.evaluate(() => window.location.hash === '#main' && document.activeElement === document.querySelector('main#main'));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// What the page shows of its language: its own `lang`, the skip link, the legend, the buttons marked current and those
// underlined, the mark that is not a fill, and the note's title; and what a page wholly in one language shows.
const shows = (page) => page.evaluate(() => ({
  lang: document.documentElement.lang,
  skip: document.querySelector('a[href="#main"]').textContent,
  label: document.querySelector('.language-switcher legend')?.textContent,
  current: [...document.querySelectorAll('.language-switcher [aria-current="true"]')].map((e) => e.lang),
  underlined: [...document.querySelectorAll('.language-switcher button')].filter((e) => getComputedStyle(e).textDecorationLine.includes('underline')).map((e) => e.lang),
  note: document.querySelector('main > .notification .notification-title')?.textContent ?? null,
}));
const whole = (tag) => ({ lang: tag, skip: WORDS[tag].skip, label: WORDS[tag].label, current: [tag], underlined: [tag], note: WORDS[tag].note?.[0] ?? null });
// A status line's words, its role, and whether it is drawn: an empty one has no height.
const says = (page, selector) => page.locator(selector).evaluate((e) => ({ text: e.textContent, role: e.getAttribute('role'), drawn: e.getBoundingClientRect().height > 0 }));
const said = (status, text) => status.text === text && status.role === 'status' && status.drawn === (text !== '');

// What a field says of itself: whether it is refused, the words that describe it, whether they are drawn, and its label.
const field = (page, selector) => page.locator(selector).evaluate((e) => {
  const words = document.getElementById(e.getAttribute('aria-describedby') ?? '');
  return { label: e.labels[0].textContent, value: e.value, refused: e.getAttribute('aria-invalid') === 'true', words: words?.textContent ?? null, drawn: (words?.getBoundingClientRect().height ?? 0) > 0, purpose: e.autocomplete };
});
// Whether the mark on a refused field stands clear of the room its words are drawn in, and which way they run.
const markIsClear = (page, selector) => page.locator(selector).evaluate((e) => {
  const mark = e.closest('.text-field').querySelector('.cds--text-input__invalid-icon').getBoundingClientRect();
  const box = e.getBoundingClientRect();
  const s = getComputedStyle(e);
  const from = box.left + parseFloat(s.borderLeftWidth) + parseFloat(s.paddingLeft);
  const to = box.right - parseFloat(s.borderRightWidth) - parseFloat(s.paddingRight);
  return { runs: s.direction, clear: mark.width > 0 && to > from && (mark.right <= from || mark.left >= to) };
});
// A title typed over the one there, and the field left, by keys.
const typeTitle = async (page, words) => {
  await page.locator(TITLE_FIELD).fill(words);
  await page.keyboard.press(tabKey(page));
};

// The start of sequential focus put back at the top of the page, where the pack's Tab walk of the whole state begins.
const toTop = (page) => page.evaluate(() => {
  document.body.tabIndex = -1;
  document.body.focus();
  document.body.removeAttribute('tabindex');
});

// A title too long, typed and left; the question raised by its button's own key, as a person raises it; then focus back
// to the top. Where it goes is the journey's to find.
const ask = async (page) => {
  await typeTitle(page, TOO_LONG);
  await page.locator(START_BUTTON).focus();
  await page.keyboard.press('Enter');
  await page.locator(KEEP_BUTTON).waitFor({ timeout: READY_MILLISECONDS });
  await toTop(page);
};

// Each state's setup: the guard, then the page in one colour scheme, proved drawn in it before anything is measured,
// its ground lighter than its text in light and darker in dark. With colours forced the system's own colours stand. Then
// whatever brings the page to the state, where something must. A page a busy machine holds up is let answer first,
// within the test's own time, so what it is held for until then is not taken from the clock on its heading (UVT-52);
// from its answer it has that clock to show the heading; and the scheme is then one look, a page not in it failing at
// once (scripts/page-kit-setup.test.mjs).
const setup = (guard, scheme, then) => async ({ page }) => {
  await guard(page);
  await page.emulateMedia({ colorScheme: scheme });
  await page.evaluate(() => null);
  await page.waitForFunction(() => document.querySelector('h1') !== null, null, { timeout: READY_MILLISECONDS });
  const { matches, drawn } = await page.evaluate((s) => {
    const matches = matchMedia(`(prefers-color-scheme: ${s})`).matches;
    if (matchMedia('(forced-colors: active)').matches) return { matches, drawn: true };
    const light = (c) => (/^rgb\(([^)]+)\)$/.exec(c)?.[1].split(',').map(Number) ?? [NaN]).reduce((a, v) => a + v, 0);
    const body = getComputedStyle(document.body);
    return { matches, drawn: s === 'light' ? light(body.backgroundColor) > light(body.color) : light(body.backgroundColor) < light(body.color) };
  }, scheme);
  if (!matches) throw new Error(`the proof page does not match the ${scheme} scheme it was given`);
  if (!drawn) throw new Error(`the proof page is not drawn in the ${scheme} scheme`);
  await then?.(page);
};

// What a person can do in each form, as the adaptations must keep it.
const skip = ({ language }) => ({
  name: 'skip to the content',
  run: async ({ page }) => {
    await page.keyboard.press(tabKey(page));
    if ((await focused(page)) !== WORDS[language].skip) return false;
    await page.keyboard.press('Enter');
    return skipped(page);
  },
});
const choose = (tag) => ({
  name: `choose ${NAMES[tag]} on the switcher, the whole page then in it, said in its status`,
  run: async ({ page }) => {
    await page.locator(languageButton(tag)).click();
    return same(await shows(page), whole(tag)) && said(await says(page, LANGUAGE_STATUS), WORDS[tag].switched);
  },
});
// Where the question is not asked yet, its button is pressed first.
const answer = (asked, button, words) => ({
  name: `${button === KEEP_BUTTON ? 'keep' : 'discard'} the example when asked, said in its status`,
  run: async ({ page }) => {
    if (!asked) await page.locator(START_BUTTON).click();
    await page.locator(button).click();
    return (await page.locator('.question').count()) === 0 && (await focused(page)) === START && said(await says(page, ANSWER_STATUS), words);
  },
});

// The title's problem beside its field, which is refused, and gone once put right.
const correct = {
  name: 'be told a title is too long, then put it right',
  run: async ({ page }) => {
    await typeTitle(page, TOO_LONG);
    const wrong = await field(page, TITLE_FIELD);
    await typeTitle(page, 'A title');
    const right = await field(page, TITLE_FIELD);
    return wrong.refused && wrong.words === PROBLEM && wrong.drawn && !right.refused && right.words === TITLE_HELP && right.drawn;
  },
};
const chooseSize = {
  name: 'choose the other size and then the first again, the one chosen marked by more than its fill',
  run: async ({ page }) => {
    const marked = () => page.locator('.step .segments button').evaluateAll((els) => els.map((e) => [e.getAttribute('aria-current'), getComputedStyle(e).textDecorationLine.includes('underline')]));
    const seen = [await marked()];
    for (const n of [2, 1]) {
      await page.locator(sizeButton(n)).click();
      seen.push(await marked());
    }
    const large = [['true', true], [null, false]];
    return same(seen, [large, [...large].reverse(), large]);
  },
};

// Captured with Playwright's ariaSnapshot from the gate's own build at 1280 × 800, 2026-12-24, and reviewed against
// shared/gallery/ and shared/ui/: the skip link first; the banner with the stand-in logo and the switcher, a group
// named by its legend, its three buttons, each in its own language, and its status, or empty; on a translated page the
// note, a region named by its title, with its email link where there is an address; the content under its one h1, the
// notices, each a region named by its title, then the button that asks the question, or the question, a group named by
// its title, the safe answer first, and its status; two steps, each a region named by its numbered heading, with their
// fields, each named by its label, Carbon's empty slot for a count beside it, the title's help or its problem, the
// lines' group, the ending's, which has no help, and the choice's; and the footer's line. The tree does not show which
// language is current, which `shows` reads.
const status = (indent, words) => `${indent}- status${words ? `: ${words}` : ''}`;
const snapshot = ({ language, plain, asked, refused = asked, switched = '', answered = '' }) => {
  const words = WORDS[language];
  const banner = plain ? '- banner' : `- banner:
  - img "Example logo"
  - group "${words.label}":
    - text: ${words.label}
${LANGUAGES.map((tag) => `    - button "${NAMES[tag]}"`).join('\n')}
${status('    ', switched && `"${switched}"`)}`;
  const note = !words.note ? '' : `
  - region "${words.note[0]}":
    - paragraph: ${words.note[0]}
    - paragraph: ${words.note[1]}${plain ? '' : `
    - paragraph:
      - link "${words.note[2]}":
        - /url: ${feedback(language)}`}`;
  const question = asked ? `
  - group "${QUESTION}":
    - paragraph: ${QUESTION}
    - paragraph: Starting again lets go of the example you made. It has not been saved.
    - button "${KEEP}"
    - button "${DISCARD}"` : `
  - button "${START}"`;
  return `- link "${words.skip}":
  - /url: "#main"
${banner}
- main:${note}
  - heading "${TITLE}" [level=1]
  - paragraph: The parts the video tools share, each in every state it has. This page is opened by the accessibility checks alone.
  - paragraph: "The frame is around it: the skip link, the two bands and this column."
  - heading "Notices" [level=2]
  - region "This is worth knowing.":
    - paragraph: This is worth knowing.
    - paragraph: A fact about the page, with nothing to do.
  - region "The example is ready.":
    - paragraph: The example is ready.
  - region "Check the example before you use it.":
    - paragraph: Check the example before you use it.
    - paragraph: It was made before your latest changes.
    - paragraph: Make it again to bring them in.
  - region "The example could not be made.":
    - paragraph: The example could not be made.
    - paragraph: Try again. Nothing you typed was lost.
  - heading "A question before something is let go" [level=2]${question}
${status('  ', answered)}
  - heading "Steps and fields" [level=2]
  - region "1. Type the words":
    - heading "1. Type the words" [level=3]
    - text: Title
    - textbox "Title"${refused ? `: ${TOO_LONG}` : ''}
    - alert
    - text: ${refused ? PROBLEM : TITLE_HELP}
    - group "Lines beneath it":
      - text: Lines beneath it
      - paragraph: ${LINES_HELP}
      - text: Line 1
      - textbox "Line 1"
      - alert
      - text: Line 2
      - textbox "Line 2"
      - alert
    - group "Ending":
      - text: Ending Last line
      - textbox "Last line"
      - alert
${status('    ', refused && `"Title: ${PROBLEM}"`)}
  - region "2. Choose the size":
    - heading "2. Choose the size" [level=3]
    - group "Size":
      - text: Size
      - button "Large"
      - button "Small"
      - paragraph: ${SIZE_HELP}
- contentinfo:
  - paragraph: Page kit, for testing only`;
};

// Everything that changes the page in a form, and the page after it (4.1.2); nothing among it moves (2.3.3).
const interactions = (form) => [
  ...(form.asked
    ? [
        { name: 'keep the example', run: ({ page }) => page.locator(KEEP_BUTTON).click(), snapshot: snapshot({ ...form, asked: false, refused: true, answered: KEPT }) },
        { name: 'discard the example', run: ({ page }) => page.locator(DISCARD_BUTTON).click(), snapshot: snapshot({ ...form, asked: false, refused: true, answered: DISCARDED }) },
      ]
    : [{ name: 'start again', run: ({ page }) => page.locator(START_BUTTON).click(), snapshot: snapshot({ ...form, asked: true, refused: false }) },
       { name: 'leave a title too long', run: ({ page }) => typeTitle(page, TOO_LONG), snapshot: snapshot({ ...form, refused: true }) }]),
  ...(form.plain
    ? []
    : LANGUAGES.filter((tag) => tag !== form.language).map((tag) => ({
        name: `choose ${NAMES[tag]}`,
        run: ({ page }) => page.locator(languageButton(tag)).click(),
        snapshot: snapshot({ ...form, language: tag, switched: WORDS[tag].switched }),
      }))),
];

const keeps = (form) => ({
  content: [
    ...(form.plain ? [] : ['.brand-logo', `${SWITCHER} legend`, ...LANGUAGES.map(languageButton)]),
    ...(WORDS[form.language].note ? ['main > .notification .notification-title', 'main > .notification p:nth-child(2)', ...(form.plain ? [] : ['main > .notification a'])] : []),
    'h1', '.lede p:nth-child(1)', '.lede p:nth-child(2)',
    ...['info', 'success', 'warning', 'error'].map((kind) => `section > [data-kind="${kind}"] .notification-title`),
    ...['info', 'warning', 'error'].map((kind) => `section > [data-kind="${kind}"] p:nth-child(2)`), '[data-kind="warning"] p:nth-child(3)',
    ...(form.asked ? ['.question-title', '.question > p:nth-child(2)', KEEP_BUTTON, DISCARD_BUTTON] : [START_BUTTON]),
    '#step-words', `label[for="${TITLE_FIELD.slice(1)}"]`, TITLE_FIELD, form.asked ? '#example-title-error-msg' : '#example-title-helper-text',
    '.field-group:nth-of-type(1) legend', '#gallery-lines-help', `label[for="${LINE_1.slice(1)}"]`, LINE_1, `label[for="${LINE_2.slice(1)}"]`, LINE_2,
    '.field-group:nth-of-type(2) legend', `label[for="${ENDING.slice(1)}"]`, ENDING,
    '#step-size', '.step .segmented legend', sizeButton(1), sizeButton(2), '.step .segmented .help',
    'footer .version',
  ],
  cues: [...(form.plain ? [] : [`${SWITCHER} [aria-current="true"]`]), '.step [aria-current="true"]', ...(form.asked ? ['#example-title-error-msg'] : [])],
  functions: [
    skip(form),
    ...(form.plain ? [] : [choose(form.language === 'en-GB' ? 'ms-MY' : 'en-GB')]),
    answer(form.asked, KEEP_BUTTON, KEPT),
    answer(form.asked, DISCARD_BUTTON, DISCARDED),
    correct,
    chooseSize,
  ],
});

// Everything Tab reaches in a form, in the order it must (2.4.3).
const focusOrder = ({ language, plain, asked }) => [
  WORDS[language].skip,
  ...(plain ? [] : LANGUAGES.map((tag) => NAMES[tag])),
  ...(WORDS[language].note && !plain ? [WORDS[language].note[2]] : []),
  ...(asked ? [KEEP, DISCARD] : [START]),
  'Title', 'Line 1', 'Line 2', 'Last line', 'Large', 'Small',
];

/**
 * The page kit's states, keyboard functions and journeys, for project.mjs to join to the lobbies'.
 *
 * @param {{ base: string, guard: (page: any) => Promise<void> }} site the base path the gate serves, and the guard that keeps every request on the page's server
 */
export function pageKit({ base, guard }) {
  // What a section is given: where a part's page is, with more of its address after it; a state's setup in one scheme,
  // then what brings the page to that state; and the readings every section needs.
  const kit = {
    path: (name, query) => partPath(base, name, query),
    setup: (scheme, then) => setup(guard, scheme, then),
    toTop, tabKey, focused, says, said, same,
  };
  const sections = Object.values(SECTIONS).map((section) => section(kit));
  return {
    routes: [`${base}${FOLDER}`, ...Object.keys(SECTIONS).map((name) => partPath(base, name))],
    states: [...Object.entries(FORMS).map(([name, form]) => ({
      name,
      path: `${base}${FOLDER}${form.query}`,
      setup: setup(guard, form.scheme, form.asked ? ask : undefined),
      snapshot: snapshot(form),
      keeps: keeps(form),
      interactions: interactions(form),
    })), ...sections.flatMap((section) => section.states)],
    keyboardFunctions: [
      { name: 'page-kit-skip-to-main', state: 'page-kit', steps: [{ focus: SKIP_LINK }, { press: 'Enter' }], check: async ({ page }) => skipped(page) },
      {
        name: 'page-kit-switch-language',
        state: 'page-kit',
        steps: [{ focus: languageButton('zh-Hans') }, { press: 'Enter' }],
        check: async ({ page }) => same(await shows(page), whole('zh-Hans')) && (await focused(page)) === NAMES['zh-Hans'],
      },
      // Asked and answered by keys alone: the question takes focus to its safe answer, one Tab before the other.
      {
        name: 'page-kit-keep',
        state: 'page-kit',
        steps: [{ focus: START_BUTTON }, { press: 'Enter' }, { press: 'Enter' }],
        check: async ({ page }) => (await says(page, ANSWER_STATUS)).text === KEPT && (await focused(page)) === START,
      },
      {
        name: 'page-kit-discard',
        state: 'page-kit',
        steps: [{ focus: START_BUTTON }, { press: 'Enter' }, { press: 'Tab' }, { press: 'Space' }],
        check: async ({ page }) => (await says(page, ANSWER_STATUS)).text === DISCARDED && (await focused(page)) === START,
      },
      {
        name: 'page-kit-type-a-title',
        state: 'page-kit',
        steps: [{ focus: TITLE_FIELD }, { type: 'Week 1' }, { press: 'Tab' }],
        check: async ({ page }) => (await field(page, TITLE_FIELD)).value === 'Week 1' && (await focused(page)) === 'Line 1',
      },
      {
        name: 'page-kit-choose-a-size',
        state: 'page-kit',
        steps: [{ focus: sizeButton(2) }, { press: 'Space' }],
        check: async ({ page }) => (await page.locator(sizeButton(2)).getAttribute('aria-current')) === 'true' && (await focused(page)) === 'Small',
      },
      ...sections.flatMap((section) => section.keyboardFunctions),
    ],
    journeys: [
      {
        // The page's order, read and focused, in every form: the band, the content, the note first where there is one,
        // and the footer, each block below the one before or beside it in its row; Tab reaches every control in that
        // order, the skip link first, drawn whole inside the window, and it leads past the band to the content, whose
        // outline shows at any width: it is as wide as a narrow window, between two bands of the outline's own colour, so
        // only an outline inside it is sure to show.
        name: 'page-kit-order',
        method: 'j-order',
        rows: ['1.3.2', '2.4.3'],
        run: async ({ page, open, record, tab }) => {
          const read = [];
          const walked = [];
          for (const [state, form] of Object.entries(FORMS)) {
            await open(state);
            const blocks = await page.locator('header .brand-logo, header .language-switcher, main .notification, main h1, main .lede p, main h2, .question p, .question button, main section > button, .step h3, .step label, .step legend, .step input, .step .help, .step .segment, footer .version').evaluateAll((els) => els.map((e) => {
              const box = e.getBoundingClientRect();
              return { what: (e.getAttribute('aria-label') ?? e.textContent.trim()).slice(0, 24), top: box.top, bottom: box.bottom, left: box.left };
            }));
            const expected = (form.plain ? 0 : 2) + (WORDS[form.language].note ? 1 : 0) + 3 + 1 + 4 + 1 + (form.asked ? 4 : 1) + 1 + 12 + 5 + 1;
            const inOrder = blocks.length === expected && blocks.every((b, i) => i === 0 || b.top >= blocks[i - 1].bottom || (b.bottom > blocks[i - 1].top && b.left > blocks[i - 1].left));
            read.push({ state, inOrder, blocks: blocks.map((b) => b.what) });
            const order = focusOrder(form);
            const reached = [];
            let shown = false;
            for (let i = 0; i < order.length; i += 1) {
              await tab();
              reached.push(await focused(page));
              if (i === 0) shown = await page.evaluate(() => {
                const r = document.activeElement.getBoundingClientRect();
                const s = getComputedStyle(document.activeElement);
                const room = parseFloat(s.outlineWidth) + parseFloat(s.outlineOffset);
                return r.left - room >= 0 && r.top - room >= 0 && r.right + room <= window.innerWidth && r.bottom + room <= window.innerHeight && r.height >= 44;
              });
            }
            await page.locator(SKIP_LINK).focus();
            await page.keyboard.press('Enter');
            const led = await skipped(page);
            const ring = await page.evaluate(() => {
              const s = getComputedStyle(document.activeElement);
              return { style: s.outlineStyle, width: parseFloat(s.outlineWidth), offset: parseFloat(s.outlineOffset) };
            });
            const inside = ring.style === 'solid' && ring.width >= 2 && ring.offset + ring.width <= 0;
            walked.push({ state, ok: same(reached, order) && shown && led && inside, reached, shown, led, ring });
          }
          record('1.3.2', read.every((r) => r.inOrder), `each form reads top to bottom: ${JSON.stringify(read)}`);
          record('2.4.3', walked.every((w) => w.ok), `Tab from the top reached each form's controls in order, the skip link first, whole with its outline, and leading to the content, its outline drawn inside it: ${JSON.stringify(walked)}`);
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
      {
        // Each part's page, the empty ones among them, is there under its own address, titled by its one heading, with
        // none of the first page's frame round it, so nothing but the part's own can take focus.
        name: 'page-kit-parts',
        method: 'j-routes',
        rows: ['2.4.2'],
        run: async ({ page, open, record }) => {
          const missing = unjoined();
          if (missing.length) throw new Error(`not joined: ${missing.join(', ')}`);
          await open('page-kit');
          const parts = [];
          for (const name of Object.keys(SECTIONS)) {
            await page.goto(partPath(base, name));
            await page.locator('main h1').waitFor({ timeout: READY_MILLISECONDS });
            parts.push(await page.evaluate((n) => ({
              name: n, title: document.title, headings: [...document.querySelectorAll('h1')].map((e) => e.textContent),
              alone: document.querySelectorAll('.band, a[href="#main"]').length === 0,
            }), name));
          }
          const ok = new Set(parts.map((p) => p.title)).size === parts.length && parts.every((p) => p.alone && p.headings.length === 1 && p.title === `${p.headings[0]}: page kit`);
          record('2.4.2', ok, `each part's page is titled by its own heading, no two alike: ${JSON.stringify(parts)}`);
        },
      },
      {
        // The switcher and the question by keyboard alone. Focus passing over them changes nothing (3.2.5); a language is
        // changed by a press alone, in the same document, focus staying on the button pressed (3.2.2); the question, once
        // asked, has focus on its safe answer, and either answer puts it back on the button that asked (2.4.3).
        name: 'page-kit-by-keyboard',
        method: 'keyboard',
        rows: ['2.4.3', '3.2.2', '3.2.5'],
        run: async ({ page, open, record, tab }) => {
          await open('page-kit');
          await page.evaluate(() => { window.__sameDocument = true; });
          const [url, pages] = [page.url(), page.context().pages().length];
          const stayed = async () => page.url() === url && page.context().pages().length === pages && (await page.evaluate(() => window.__sameDocument === true));
          for (let i = 0; i < focusOrder(FORMS['page-kit']).length; i += 1) await tab();
          const untouched = same(await shows(page), whole('en-GB')) && (await page.locator('.question').count()) === 0 && (await stayed());
          const languages = [];
          for (const [tag, key] of [['zh-Hans', 'Enter'], ['ms-MY', 'Space'], ['en-GB', 'Enter']]) {
            await page.locator(languageButton(tag)).focus();
            const before = await shows(page);
            await page.keyboard.press(key);
            languages.push({ tag, onFocus: before.lang === tag, whole: same(await shows(page), whole(tag)), on: await focused(page), stayed: await stayed() });
          }
          const answers = [];
          for (const [moves, words] of [[0, KEPT], [1, DISCARDED]]) {
            await page.locator(START_BUTTON).focus();
            await page.keyboard.press('Enter');
            const first = await focused(page);
            for (let i = 0; i < moves; i += 1) await tab();
            const pressed = await focused(page);
            await page.keyboard.press('Enter');
            answers.push({ first, pressed, back: await focused(page), said: (await says(page, ANSWER_STATUS)).text === words, gone: (await page.locator('.question').count()) === 0 });
          }
          record('2.4.3', answers.every((a, i) => a.first === KEEP && a.pressed === [KEEP, DISCARD][i] && a.back === START && a.said && a.gone), `the question takes focus to its safe answer, and each answer gives it back to the button that asked: ${JSON.stringify(answers)}`);
          record('3.2.2', languages.every((l) => !l.onFocus && l.whole && l.on === NAMES[l.tag] && l.stayed), `a press, never focus, changed the page's language, whole and in the same document, focus staying on the button: ${JSON.stringify(languages)}`);
          record('3.2.5', untouched, `focus passing over every control changed nothing (${untouched})`);
        },
      },
      {
        // The two status lines: in the page and empty from the start, on a page opened in another language too, since no
        // one pressed anything; said, shown and in the new language on a change, focus left where it was; nothing on a
        // press that changes nothing; and the question's answer said, then taken away when it is asked again. Each line is
        // the same element throughout, as a live region must be. Languages whose words come late are each said when
        // they come, whatever is pressed meanwhile, in that line and in no other change of it.
        name: 'page-kit-status',
        method: 'j-forms',
        rows: ['4.1.3', 'SUP05'],
        run: async ({ page, open, record }) => {
          const opening = [];
          for (const state of ['page-kit-zh-hans', 'page-kit-ms-my', 'page-kit']) {
            await open(state);
            opening.push({ state, empty: said(await says(page, LANGUAGE_STATUS), '') && said(await says(page, ANSWER_STATUS), '') });
          }
          const press = async (tag, words) => {
            await page.locator(languageButton(tag)).click();
            const line = await says(page, LANGUAGE_STATUS);
            return { tag, line, ok: said(line, words) && (await focused(page)) === NAMES[tag] };
          };
          await page.evaluate((lines) => { window.__lines = lines.map((l) => document.querySelector(l)); }, [LANGUAGE_STATUS, ANSWER_STATUS]);
          const changed = [await press('zh-Hans', WORDS['zh-Hans'].switched), await press('ms-MY', WORDS['ms-MY'].switched)];
          const repeated = await press('ms-MY', '');
          changed.push(await press('en-GB', WORDS['en-GB'].switched));
          const answered = [];
          for (const [button, words] of [[KEEP_BUTTON, KEPT], [DISCARD_BUTTON, DISCARDED]]) {
            await page.locator(START_BUTTON).click();
            const asked = await says(page, ANSWER_STATUS);
            await page.locator(button).click();
            const line = await says(page, ANSWER_STATUS);
            answered.push({ line, ok: said(asked, '') && said(line, words) });
          }
          const sameLines = await page.evaluate((lines) => lines.every((l, i) => document.querySelector(l) === window.__lines[i]), [LANGUAGE_STATUS, ANSWER_STATUS]);
          await page.goto(`${base}${FOLDER}?held`);
          await page.evaluate((selector) => {
            const line = document.querySelector(selector);
            window.__said = [];
            new MutationObserver(() => window.__said.push(line.textContent)).observe(line, { childList: true, characterData: true, subtree: true });
          }, LANGUAGE_STATUS);
          const choose = (tag) => page.locator(languageButton(tag)).click();
          const come = async (tag) => {
            await page.evaluate((detail) => { window.dispatchEvent(new CustomEvent('gallery-language', { detail })); }, tag);
            await page.waitForFunction((lang) => document.documentElement.lang === lang, tag, { timeout: READY_MILLISECONDS });
            return says(page, LANGUAGE_STATUS);
          };
          // The one shown pressed while another is on its way; then two on their way, the first to come pressed again.
          await choose('zh-Hans');
          await choose('en-GB');
          const lines = [await says(page, LANGUAGE_STATUS), await come('zh-Hans')];
          await choose('en-GB');
          await choose('ms-MY');
          lines.push(await says(page, LANGUAGE_STATUS), await come('en-GB'));
          await choose('en-GB');
          lines.push(await says(page, LANGUAGE_STATUS), await come('ms-MY'));
          const due = ['', WORDS['zh-Hans'].switched, '', WORDS['en-GB'].switched, '', WORDS['ms-MY'].switched];
          const heard = await page.evaluate(() => window.__said);
          const late = { lines, heard, ok: lines.every((l, i) => said(l, due[i])) && same(heard, due.slice(1)) };
          const ok = sameLines && late.ok && opening.every((o) => o.empty) && changed.every((c) => c.ok) && repeated.ok && answered.every((a) => a.ok);
          const evidence = JSON.stringify({ opening, changed, repeated, answered, sameLines, late });
          record('4.1.3', ok, `each change is said once in a status that was there and empty, and a press that changes nothing says nothing: ${evidence}`);
          record('SUP05', ok, `each press reports its result, the language chosen and the question's answer: ${evidence}`);
        },
      },
      {
        // The form's fields (3.3.2, 3.3.5): each with its label, and described by help in view, its own or its group's, but
        // for the ending, whose label is enough; none asks about the person, so none names a purpose (1.3.5). A title too
        // long is no error until its field is left; then the field is refused, the words beside it say what is wrong and
        // what to do (3.3.1, 3.3.3), its mark clear of what was typed whichever way that runs, and the form's status says
        // them once with the field's name, focus gone on (4.1.3); put right, they go. Nothing is sent: what is typed stays
        // to be read and changed, and what would let go of it asks first, its safe answer changing nothing (3.3.4, 3.3.6).
        name: 'page-kit-form',
        method: 'j-forms',
        rows: ['1.3.5', '3.3.1', '3.3.2', '3.3.3', '3.3.4', '3.3.5', '3.3.6', '4.1.3'],
        run: async ({ page, open, record }) => {
          await open('page-kit');
          const fields = [];
          for (const selector of [TITLE_FIELD, LINE_1, LINE_2, ENDING]) fields.push(await field(page, selector));
          const labelled = same(fields.map((f) => f.label), ['Title', 'Line 1', 'Line 2', 'Last line']) && (await page.locator('main input:visible').count()) === 4;
          const helped = same(fields.map((f) => f.words), [TITLE_HELP, LINES_HELP, LINES_HELP, null]) && fields.every((f) => f.drawn === (f.words !== null) && !f.refused);
          const line = () => page.locator(FORM_STATUS).evaluate((e) => ({ text: e.textContent, role: e.getAttribute('role') }));
          await page.evaluate((selector) => {
            const status = document.querySelector(selector);
            window.__status = status;
            window.__said = [];
            new MutationObserver(() => window.__said.push(status.textContent)).observe(status, { childList: true, characterData: true, subtree: true });
          }, FORM_STATUS);
          await page.locator(TITLE_FIELD).focus();
          await page.keyboard.type(TOO_LONG);
          const typing = { ...(await field(page, TITLE_FIELD)), status: await line() };
          await page.keyboard.press(tabKey(page));
          const left = { ...(await field(page, TITLE_FIELD)), status: await line(), on: await focused(page), mark: await markIsClear(page, TITLE_FIELD) };
          await page.locator(START_BUTTON).click();
          await page.locator(KEEP_BUTTON).click();
          const kept = await field(page, TITLE_FIELD);
          await page.locator(TITLE_FIELD).fill('A title');
          const right = { ...(await field(page, TITLE_FIELD)), status: await line() };
          const heard = await page.evaluate((selector) => ({ lines: window.__said, stayed: document.querySelector(selector) === window.__status }), FORM_STATUS);
          await typeTitle(page, TOO_LONG_RIGHT_TO_LEFT);
          const opposite = { ...(await field(page, TITLE_FIELD)), mark: await markIsClear(page, TITLE_FIELD) };
          const legible = same([left.mark, opposite.mark], [{ runs: 'ltr', clear: true }, { runs: 'rtl', clear: true }]) && opposite.refused;
          const quiet = !typing.refused && typing.status.text === '';
          const told = left.refused && left.words === PROBLEM && left.drawn;
          const saidOnce = left.status.text === `Title: ${PROBLEM}` && left.status.role === 'status' && left.on === 'Line 1' && heard.stayed && same(heard.lines, [`Title: ${PROBLEM}`, '']);
          const gone = !right.refused && right.words === TITLE_HELP && right.status.text === '';
          const reversible = kept.value === TOO_LONG && right.value === 'A title' && (await page.locator('form').count()) === 0;
          const evidence = JSON.stringify({ fields, typing, left, kept, right, heard, opposite });
          record('1.3.5', fields.every((f) => f.purpose === 'off'), `no field asks about the person using the page: ${evidence}`);
          record('3.3.1', quiet && told && gone && legible, `the error is beside its refused field once left, described by it, its mark clear of the words whichever way they run, and gone when put right: ${evidence}`);
          record('3.3.2', labelled, `each field has its visible label: ${evidence}`);
          record('3.3.3', told, `the error says what to do: ${evidence}`);
          record('3.3.4', reversible, `nothing is sent, and what is typed stays to be read and changed: ${evidence}`);
          record('3.3.5', helped, `each field that needs help is described by it, in view: ${evidence}`);
          record('3.3.6', reversible, `what would let go of the work asks first, and keeping it changes nothing: ${evidence}`);
          record('4.1.3', quiet && saidOnce && gone, `the error is said once in the form's status when the field is left, focus on the next field: ${evidence}`);
        },
      },
      {
        // The two steps, both in view, ask for nothing twice, and what is typed in the first stays through the second.
        name: 'page-kit-steps',
        method: 'j-multi-step',
        rows: ['3.3.7'],
        run: async ({ page, open, record }) => {
          await open('page-kit');
          const labels = await page.locator('.step label').evaluateAll((els) => els.map((e) => e.textContent));
          const typed = { [TITLE_FIELD]: 'Week 1', [LINE_1]: 'The first line', [LINE_2]: 'The second line', [ENDING]: 'The end' };
          for (const [selector, words] of Object.entries(typed)) await page.locator(selector).fill(words);
          await page.locator(sizeButton(2)).click();
          const kept = {};
          for (const selector of Object.keys(typed)) kept[selector] = (await field(page, selector)).value;
          const both = await page.locator('.step').evaluateAll((els) => els.length === 2 && els.every((e) => e.getBoundingClientRect().height > 0));
          record('3.3.7', new Set(labels).size === 4 && labels.length === 4 && same(kept, typed) && both, `each thing is asked once, ${JSON.stringify(labels)}, and the first step keeps ${JSON.stringify(kept)} through the second, both in view (${both})`);
        },
      },
      ...sections.flatMap((section) => section.journeys),
    ],
  };
}
