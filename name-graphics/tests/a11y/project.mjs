// Name Graphics' declarations for the accessibility gate (VNG-15), its own file since the pack wrote its starter
// (VNG-14), after the root's for the lobby (UVT-8): the seed's one page, served as GitHub Pages serves the preview — a
// fresh build of src/root.tsx held in memory, its temporary folder removed, at the Pages base path
// (scripts/serve-build.mjs) — in fourteen states: each of its three languages (VNG-4) in the light scheme and the dark,
// the form (VNG-5) empty and with a line too long, and in English the form filled in; each scanned whole; the TSX source its lint
// step reads; the reviewed ARIA snapshot; what the adaptations must keep; a journey for each applicable row a journey
// method checks; and, for the attended extended run alone, the VoiceOver journeys. Features live in
// project/a11y/coverage.json, with their evidence: languages present, every other absent for this page.
import { readFileSync } from 'node:fs';

/* global document, window, matchMedia, getComputedStyle, MutationObserver, localStorage, HTMLInputElement, InputEvent, FocusEvent -- in the callbacks page.evaluate runs in the browser */
// The gate's own port, or the run's A11Y_PORT, which the runner hands to every child: two checkouts on one machine can
// then run their gates at once (as RE in Schools', UVT-24).
const PORT = Number(process.env.A11Y_PORT || 4181);
// How long a journey waits for the page, and for the status line to settle after a press or a restore before it is
// read (VNG-4): the test harness's own waits, chosen to cover a slow machine, not the page's timing.
const READY_MILLISECONDS = 5_000;
const STATUS_SETTLE_MILLISECONDS = 500;
const RESTORE_SETTLE_MILLISECONDS = 1_000;
// How long the pointer-cancellation journey lets a press, a hold or a release take effect before it looks.
const POINTER_SETTLE_MILLISECONDS = 300;
// The Pages base path, as the deploy workflow derives it from the repository's name; serve-build.mjs reads the same.
const base = process.env.BASE_PATH || '/UoN-Video-Tools/name-graphics/';
// The origin is where the pack's tools take the page to be served: the extended method tools prefix it to each
// state's path (tools/a11y-extended.mjs), and the server redirects it to the base path, an answer Playwright's
// readiness check takes.
const ORIGIN = `http://127.0.0.1:${PORT}`;

// The page's words in each language it offers (VNG-4): its title and description, the skip link, the switcher's legend
// and what its status says on a change to it, the machine-translation note's title and text (on a translated page
// alone, while its table is unreviewed; the neutral pack has no address, so no link), and the content's three
// paragraphs. English's are reviewed against src/i18n/en-GB.ts; Chinese and Malay are read from the register's tables,
// shared/i18n/tables/name-graphics.<tag>.json (VNG-12), as src/i18n/register-tables.ts reads them: the table's text
// where it has some, not blank, with English's placeholder names, English's otherwise. Each language's name is its own,
// the shared one (shared/core/language/).
const ENGLISH = {
  name: 'English',
  title: 'Video Name Graphics',
  description: 'Make a name graphic for your video, saved as a transparent video for Clipchamp or as a still picture, without uploading anything.',
  skip: 'Skip to main content',
  label: 'Page language',
  switched: 'Page language: {name}.',
  machine: ['Machine translation', 'A computer translated this page from English, so some words may be wrong.'],
  lede: [
    'Make a name graphic for your video: your name, and up to three lines beneath it if you want them, such as your role. Save it as a transparent video to lay over your footage in Clipchamp, or as a still picture.',
    'The graphic is made on your device, and nothing you type is uploaded.',
    'This preview cannot make a graphic yet.',
  ],
  // The form's (VNG-5), by their keys under `form` in src/i18n/en-GB.ts.
  form: {
    'steps.words': 'Name and lines',
    'steps.style': 'Style',
    'steps.output': 'What to save',
    'name.label': 'Name',
    'name.help': 'The largest words on the graphic.',
    'lines.legend': 'Lines beneath the name, if you want them',
    'lines.help': 'Such as a role, a department and an organisation. Leave any line empty and the others close up.',
    'lines.label': 'Line {number}',
    'styles.darkBar': 'Dark bar',
    'style.only': 'The style is {style}, the only one so far.',
    'output.label': 'Save as',
    'output.video': 'Transparent video',
    'output.still': 'Still picture',
    'output.help': 'You can lay the video over your footage in Clipchamp. The still picture is a PNG file.',
    'size.label': 'Size',
    'size.uhd': '4K',
    'size.hd': 'HD',
    'size.help': '4K is {uhd} pixels. HD is {hd}, a smaller file that is quicker to make.',
    'problems.noName': 'A graphic needs a name. Type one here.',
    'problems.tooLong': 'This is too long for the graphic: “{over}” does not fit. Shorten it.',
    'problems.tooLongMove': 'This is too long for the graphic: “{over}” does not fit. Shorten it, or split it across two lines.',
    'problems.noLetters': 'This device cannot draw “{letters}”. Try another spelling.',
    'problems.said': '{field}: {problem}',
  },
};
// The form's words with their placeholders filled as src/ui/graphic-form.tsx fills them: `text` gives each key's message.
const fill = (message, values) => Object.entries(values).reduce((m, [name, value]) => m.replaceAll(`{${name}}`, value), message);
const formIn = (text) => {
  const w = Object.fromEntries(Object.entries(ENGLISH.form).map(([key, english]) => [key, text(`form.${key}`, english)]));
  return {
    ...w,
    lines: [1, 2, 3].map((number) => fill(w['lines.label'], { number })),
    'style.only': fill(w['style.only'], { style: w['styles.darkBar'] }),
    'size.help': fill(w['size.help'], { uhd: '3840 × 2160', hd: '1920 × 1080' }),
  };
};
// A placeholder by the shared compiler's grammar (shared/core/language/compile.ts): `{name}`, a letter then letters or digits.
const placeholderNames = (text) => [...new Set([...text.matchAll(/\{([A-Za-z][A-Za-z0-9]*)\}/g)].map((m) => m[1]))].sort().join(' ');
/** A language's words from its register table, each English's where the table has none to give. */
function wordsIn(tag, name) {
  const table = JSON.parse(readFileSync(new URL(`../../../shared/i18n/tables/name-graphics.${tag}.json`, import.meta.url), 'utf8'));
  const text = (key, english) => {
    const given = Object.hasOwn(table.messages, key) ? table.messages[key]?.text : undefined;
    // Its spaces collapsed and trimmed, as the browser reads a title and as `shows`, `focused` and the journeys read the
    // page's text: the register keeps a translator's spaces as they were typed.
    return (typeof given === 'string' && given.trim() !== '' && placeholderNames(given) === placeholderNames(english) ? given : english).replace(/\s+/g, ' ').trim();
  };
  return {
    name,
    title: text('app.title', ENGLISH.title),
    description: text('app.description', ENGLISH.description),
    skip: text('app.skipLink', ENGLISH.skip),
    label: text('language.label', ENGLISH.label),
    switched: text('language.switched', ENGLISH.switched).replaceAll('{name}', name),
    note: table.reviewed ? null : [text('language.machine.title', ENGLISH.machine[0]), text('language.machine.text', ENGLISH.machine[1])],
    form: formIn(text),
    lede: [text('lede.promise', ENGLISH.lede[0]), text('lede.privacy', ENGLISH.lede[1]), text('lede.empty', ENGLISH.lede[2])],
  };
}
const WORDS = {
  'en-GB': {
    name: ENGLISH.name,
    title: ENGLISH.title,
    description: ENGLISH.description,
    skip: ENGLISH.skip,
    label: ENGLISH.label,
    switched: ENGLISH.switched.replaceAll('{name}', ENGLISH.name),
    note: null,
    lede: ENGLISH.lede,
    form: formIn((_, english) => english),
  },
  'zh-Hans': wordsIn('zh-Hans', '中文'),
  'ms-MY': wordsIn('ms-MY', 'Bahasa Malaysia'),
};
// The switcher's order, and each language's state names, its tag in lower case and the scheme: English's keep the seed's
// names, light and dark, which the keyboard functions and the VoiceOver journeys name.
const TAGS = ['en-GB', 'zh-Hans', 'ms-MY'];
const NAMES = TAGS.map((tag) => WORDS[tag].name);
const stateName = (tag, colorScheme) => (tag === 'en-GB' ? colorScheme : `${tag.toLowerCase()}-${colorScheme}`);
// The text of the content and the footer in reading order, the note first on a translated page: what 1.3.2's journey
// compares. The version line is the build's id, `v<version>+<date>.<commit>` (src/core/version-line.ts, vite.config.ts),
// so it is matched by form.
const formWords = (tag) => {
  const w = WORDS[tag].form;
  return [
    `1. ${w['steps.words']}`, w['name.label'], w['name.help'], w['lines.legend'], w['lines.help'], ...w.lines,
    `2. ${w['steps.style']}`, w['style.only'],
    `3. ${w['steps.output']}`, w['output.label'], w['output.video'], w['output.still'], w['output.help'], w['size.label'], w['size.uhd'], w['size.hd'], w['size.help'],
  ];
};
// The form's words on the page, in its order: headings, labels, legends, help, the style said and the options.
const FORM_WORDS = 'main h2, main label, main legend, main .help, main .cds--form__helper-text, main .step > p:not([role]), main .segment';
// The controls in the Tab order: the skip link, the languages, the four fields, then the two choices' options.
const CONTROLS = (tag) => { const w = WORDS[tag].form; return [WORDS[tag].skip, ...NAMES, w['name.label'], ...w.lines, w['output.video'], w['output.still'], w['size.uhd'], w['size.hd']]; };
const reading = (tag) => [...(WORDS[tag].note ?? []), WORDS[tag].title, ...WORDS[tag].lede, ...formWords(tag)];
const READING = [WORDS['en-GB'].title, ...WORDS['en-GB'].lede];
const VERSION = /^v\d+\.\d+\.\d+\+\d{8}\.(?:[0-9a-f]+|nogit)$/;
// What VoiceOver must say, as the report matches whole words in order: the heading as a heading, its role first as
// VoiceOver speaks it in both engines (the owner's second run, 2026-11-30: speech/01-read-page-vo-webkit.json step 2,
// 02-heading-vo-webkit.json and 05-skip-link-vo-webkit.json step 1, 07-heading-vo-chromium.json step 1), and the
// version line's product part, `v` and package.json's version, the part that stays from build to build.
const HEADING = `heading level 1 ${READING[0]}`;
const PRODUCT = `v${JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8')).version}`;
// The skip link, which Tab reaches first (2.4.3): Carbon's, to the content.
const SKIP = WORDS['en-GB'].skip;
// Anything that takes typed or chosen input: the form's four fields, its choices being buttons (VNG-5).
const INPUTS = 'input, select, textarea, form, [contenteditable]:not([contenteditable="false"]), [role~="textbox"], [role~="searchbox"], [role~="combobox"], [role~="spinbutton"], [role~="slider"], [role~="switch"], [role~="checkbox"], [role~="radio"], [role~="listbox"], [role~="menu"], [role~="tablist"]';
const LIVE = '[role~="status"], [role~="alert"], [role~="log"], [role~="progressbar"], [role~="marquee"], [role~="timer"], [aria-live], output';

// The name of the focused element, a field's its label, or null when focus is on the page itself.
const focused = (page) => page.evaluate(() => { const a = document.activeElement; return a && a !== document.body ? (a.labels?.[0] ?? a).textContent.replace(/\s+/g, ' ').trim() : null; });
// Whether the skip link has done its work: the content is the page's target, at the address's fragment, and holds
// focus, so the next Tab goes on from the content (src/ui/App.tsx gives main tabindex -1).
const skipped = (page) => page.evaluate(() => window.location.hash === '#main' && document.querySelector('main#main:target') !== null && document.activeElement === document.querySelector('main#main'));
// Tab as the pack's helpers send it (tests/a11y/helpers.ts, tabKey): Option+Tab in WebKit on macOS, which reaches
// every control there; Tab elsewhere. Declarations cannot import the helpers, which import this file.
const tabKey = (page, back = false) => `${page.context().browser()?.browserType().name() === 'webkit' && process.platform === 'darwin' ? 'Alt+' : ''}${back ? 'Shift+' : ''}Tab`;
// The controls in the Tab order, by the pack's walk's own selector and, below, its filter (a box, not hidden): the skip
// link and the three language buttons on the neutral page, whose note has no link.
const TABBABLE = 'a[href], button:not([disabled]), input:not([type=hidden]):not([disabled]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])';
// Everything the page shows in a language, read in the page as it stands: the document's language, title and
// description, the skip link, the switcher's legend and the button marked current, the heading, the note's words and
// its links, and the content's paragraphs. `follows` holds it to a language's words, so no part is left in the language
// before.
const shows = (page) => page.evaluate((words) => ({
  lang: document.documentElement.lang,
  title: document.title.replace(/\s+/g, ' ').trim(),
  description: document.querySelector('meta[name="description"]')?.getAttribute('content')?.replace(/\s+/g, ' ').trim() ?? null,
  skip: document.querySelector('a[href="#main"]')?.textContent.replace(/\s+/g, ' ').trim() ?? null,
  label: document.querySelector('header legend')?.textContent.replace(/\s+/g, ' ').trim() ?? null,
  current: [...document.querySelectorAll('header button[aria-current="true"]')].map((b) => b.getAttribute('lang')),
  heading: document.querySelector('h1')?.textContent.replace(/\s+/g, ' ').trim() ?? null,
  note: [...document.querySelectorAll('main .notification p')].map((p) => p.textContent.replace(/\s+/g, ' ').trim()),
  noteLinks: document.querySelectorAll('main .notification a').length,
  lede: [...document.querySelectorAll('.lede p')].map((p) => p.textContent.replace(/\s+/g, ' ').trim()),
  // Each language button's element, name and own language, and every explicit role in the page: native buttons and
  // fields; the two status lines, the one role the page's source writes; and Carbon's own slot for a character count
  // beside each field, an alert left empty, since no field counts (as in RE in Schools, UVT-13).
  buttons: [...document.querySelectorAll('header fieldset > div > *')].map((b) => [b.tagName.toLowerCase(), b.textContent.replace(/\s+/g, ' ').trim(), b.getAttribute('lang')]),
  roles: [...document.querySelectorAll('#root [role]')].map((e) => e.getAttribute('role')),
  form: [...document.querySelectorAll(words)].map((e) => e.textContent.replace(/\s+/g, ' ').trim()),
}), FORM_WORDS);
const ROLES = ['status', 'alert', 'alert', 'alert', 'alert', 'status'];
const follows = (seen, tag) => {
  const w = WORDS[tag];
  const natives = JSON.stringify(seen.buttons) === JSON.stringify(TAGS.map((t) => ['button', WORDS[t].name, t])) && JSON.stringify(seen.roles) === JSON.stringify(ROLES);
  return natives && seen.lang === tag && seen.title === w.title && seen.description === w.description && seen.skip === w.skip && seen.label === w.label && JSON.stringify(seen.current) === JSON.stringify([tag]) && seen.heading === w.title && JSON.stringify(seen.note) === JSON.stringify(w.note ?? []) && seen.noteLinks === 0 && JSON.stringify(seen.lede) === JSON.stringify(w.lede) && JSON.stringify(seen.form) === JSON.stringify(formWords(tag));
};
// The language switcher's button for a language, by its name.
const button = (page, tag) => page.getByRole('button', { name: WORDS[tag].name, exact: true });
// The form's chosen options, one of each choice's.
const chosen = (page) => page.locator('main .segment[aria-current="true"]').evaluateAll((els) => els.map((e) => e.textContent.trim()));
// What a field says of itself: refused or not, the words that describe it, seen, and what the form's status said.
const says = async (page, id) => page.evaluate((field) => {
  const e = document.getElementById(field);
  const words = (e.getAttribute('aria-describedby') ?? '').split(/\s+/).filter(Boolean).map((i) => document.getElementById(i));
  return { refused: e.getAttribute('aria-invalid') === 'true', words: words.map((w) => w?.textContent.trim() ?? null).join(' '), seen: words.length > 0 && words.every((w) => w !== null && w.getBoundingClientRect().height > 0), status: document.querySelector('main [role="status"]').textContent };
}, id);
// The centre of a control's box, for the pointer adapter, which presses by coordinates.
const centre = async (locator) => { const b = await locator.boundingBox(); return b ? [b.x + b.width / 2, b.y + b.height / 2, b] : null; };
// WCAG's contrast ratio of two computed colours, `rgb(r, g, b)` or `rgba(r, g, b, a)`; an unreadable or translucent
// colour, which would need compositing, gives 0, a failure.
const ratio = (fg, bg) => {
  const parse = (c) => { const m = /^rgba?\(([^)]+)\)$/.exec(c); const v = m ? m[1].split(/[ ,/]+/).filter(Boolean).map(Number) : []; return v.length >= 3 && (v[3] ?? 1) === 1 ? v.slice(0, 3) : null; };
  const lum = (c) => c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }).reduce((a, v, i) => a + v * [0.2126, 0.7152, 0.0722][i], 0);
  const [a, b] = [parse(fg), parse(bg)];
  if (!a || !b) return 0;
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

// Each state opens the page in one colour scheme, as the system asks for it, and proves the page is drawn in that
// scheme before anything is measured: the page matches the scheme's media query, and its ground is lighter than its
// text in light and darker in dark, the roles the pack assigns again for the dark scheme (brands/neutral/tokens.css).
// The skip link, the page's one Carbon control, is drawn only while it has focus: the focus method measures its outline
// over the header band in each scheme, and the keyboard journey below its text against its ground. A state that opened
// with the skip link focused would leave the keyboard walk nothing to reach. With colours forced, a browser may draw
// the page in its own system colours instead, which then stand as the proof: the text and ground are the system's
// CanvasText on Canvas as the engine resolves them, whichever is lighter. Firefox keeps its light system colours in
// the dark scheme (the owner's first extended run, 2026-11-30); Chromium's follow the scheme; WebKit's emulation
// leaves the page's own colours, which must then be the scheme's.
const scheme = (colorScheme) => async ({ page }) => {
  await page.emulateMedia({ colorScheme });
  await page.waitForFunction((s) => matchMedia(`(prefers-color-scheme: ${s})`).matches, colorScheme, { timeout: READY_MILLISECONDS });
  const { color, ground, forced, system } = await page.evaluate(() => {
    const body = getComputedStyle(document.body);
    const forced = matchMedia('(forced-colors: active)').matches;
    let system = null;
    if (forced) {
      const probe = document.createElement('div');
      // Inline and important, so no rule of the page's own, important or not, can draw the probe in its colours.
      probe.style.setProperty('color', 'CanvasText', 'important');
      probe.style.setProperty('background-color', 'Canvas', 'important');
      document.body.append(probe);
      const c = getComputedStyle(probe);
      system = { text: c.color, canvas: c.backgroundColor };
      probe.remove();
    }
    return { color: body.color, ground: body.backgroundColor, forced, system };
  });
  const luminance = (c) => (/^rgba?\(([^)]+)\)$/.exec(c)?.[1].split(/[ ,/]+/).slice(0, 3).map(Number) ?? []).reduce((a, v, i) => a + v * [0.2126, 0.7152, 0.0722][i], 0);
  const drawn = (luminance(ground) > luminance(color)) === (colorScheme === 'light') || (forced && color === system?.text && ground === system?.canvas);
  if (ratio(color, ground) === 0 || !drawn) throw new Error(`the page is not drawn in the ${colorScheme} scheme${forced ? ` nor in the forced system colours, ${system?.text} on ${system?.canvas}` : ''}: text ${color} on ${ground}`);
};

// The page's two functions, kept under the adaptations: the skip link, reached by Tab and followed by Enter, takes the
// reader to the content; and a press on another language's button shows the page in it.
const skip = (tag) => ({
  name: 'skip to the content',
  run: async ({ page }) => {
    await page.keyboard.press(tabKey(page));
    if ((await focused(page)) !== WORDS[tag].skip) return false;
    await page.keyboard.press('Enter');
    return skipped(page);
  },
});
const switching = (from) => ({
  name: 'switch the page language',
  run: async ({ page }) => {
    const to = from === 'en-GB' ? 'zh-Hans' : 'en-GB';
    await button(page, to).click();
    return follows(await shows(page), to);
  },
});

// Each state opens the page with nothing remembered, the origin's store emptied, and, for a translated state, chooses
// its language on the switcher and opens the page again, so the state is the page as a reader who chose it finds it
// next time: restored before the first render, the status empty (VNG-4). Then the scheme, as above.
// An English state opens the page again only where the store held something, a choice made earlier in the same test,
// so the page it measures is the one a first visit finds; a page with no store, or none of its own, is left as it is.
const setup = (tag, colorScheme) => async ({ page }) => {
  const forgot = await page.evaluate(() => { try { const held = localStorage.length > 0; localStorage.clear(); return held; } catch { return false; } });
  if (forgot === true) await page.reload();
  if (tag !== 'en-GB') {
    await button(page, tag).click();
    await page.reload();
  }
  if (forgot === true || tag !== 'en-GB') await page.waitForFunction((t) => document.documentElement.lang === t && document.querySelector('h1') !== null, tag, { timeout: READY_MILLISECONDS });
  await scheme(colorScheme)({ page });
};

// What each of the form's states has typed (VNG-5), a name and lines a person might; the long line's end does not fit
// the neutral style, cut at a word well clear of the bound either side, in Arial or a face of its widths.
const NAME = 'Jo Bell';
const ROLE = 'Lecturer in Film';
const LONG = 'Senior Lecturer in Mechanical, Materials and Manufacturing Engineering and Deputy Head of School';
const OVER = 'and Deputy Head of School';
const isolated = (words) => `\u2068${words}\u2069`;
const TOO_LONG = (tag) => fill(WORDS[tag].form['problems.tooLongMove'], { over: isolated(OVER) });
const FILLED = { empty: ['', ''], filled: [NAME, ROLE], long: [NAME, LONG] };
// Typed without focus ever entering a field, so the state's first Tab still starts from the top of the page: the value
// set as the browser sets it, then the events typing and leaving send.
const typeInto = (page, values) => page.evaluate((all) => {
  for (const [id, value] of all) {
    const field = document.getElementById(id);
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(field, value);
    field.dispatchEvent(new InputEvent('input', { bubbles: true }));
    field.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
  }
}, values);

// Reviewed against src/ui/App.tsx, src/ui/graphic-form.tsx, src/ui/language-switcher.tsx and src/ui/machine-note.tsx, as `ariaSnapshot()` of the
// built page reads it, 2026-12-08: the skip link; the header band, the neutral pack's without a logo, holding the
// switcher, a group named by its legend, its three buttons, each named in its own language, and its status, empty on
// opening; the main region, on a translated page the note first, a region named by its title, its link absent on the
// neutral page; the heading and three paragraphs; the form's three steps (VNG-5, reviewed 2026-12-24), each a region
// named by its numbered heading, a field's words, value and Carbon's empty count slot, the long line's error in place of
// no help, and the status saying it; and the footer's version line, matched by form.
// A role and its name, the whole quoted for YAML, so a name the register gives with a colon in it stays one key.
const named = (role, name, rest = '') => `'${`${role} ${JSON.stringify(name)}${rest}`.replaceAll("'", "''")}'`;
const formSnapshot = (tag, kind) => {
  const w = WORDS[tag].form;
  const [name, line] = FILLED[kind];
  const text = (words) => `text: ${JSON.stringify(words)}`;
  const paragraph = (words) => `paragraph: ${JSON.stringify(words)}`;
  const field = (label, value) => `${named('textbox', label)}${value === '' ? '' : `: ${JSON.stringify(value)}`}`;
  const error = kind === 'long' ? TOO_LONG(tag) : '';
  const step = (number, title) => [`  - ${named('region', `${number}. ${title}`)}:`, `    - ${named('heading', `${number}. ${title}`, ' [level=2]')}`];
  const choice = (label, options, help) => [`    - ${named('group', label)}:`, `      - ${text(label)}`, ...options.map((o) => `      - ${named('button', o)}`), `      - ${paragraph(help)}`];
  return [
    ...step(1, w['steps.words']),
    `    - ${text(w['name.label'])}`, `    - ${field(w['name.label'], name)}`, '    - alert', `    - ${text(w['name.help'])}`,
    `    - ${named('group', w['lines.legend'])}:`, `      - ${text(w['lines.legend'])}`, `      - ${paragraph(w['lines.help'])}`,
    `      - ${text(w.lines[0])}`, `      - ${field(w.lines[0], line)}`, '      - alert',
    `      - ${text(`${error} ${w.lines[1]}`.trim())}`, `      - ${field(w.lines[1], '')}`, '      - alert',
    `      - ${text(w.lines[2])}`, `      - ${field(w.lines[2], '')}`, '      - alert',
    error === '' ? '    - status' : `    - status: ${JSON.stringify(fill(w['problems.said'], { field: w.lines[0], problem: error }))}`,
    ...step(2, w['steps.style']), `    - ${paragraph(w['style.only'])}`,
    ...step(3, w['steps.output']),
    ...choice(w['output.label'], [w['output.video'], w['output.still']], w['output.help']),
    ...choice(w['size.label'], [w['size.uhd'], w['size.hd']], w['size.help']),
  ];
};
const snapshot = (tag, kind) => {
  const w = WORDS[tag];
  return [
    `- ${named('link', w.skip)}:`,
    '  - /url: "#main"',
    '- banner:',
    `  - ${named('group', w.label)}:`,
    `    - text: ${JSON.stringify(w.label)}`,
    ...NAMES.map((n) => `    - ${named('button', n)}`),
    '    - status',
    '- main:',
    ...(w.note ? [`  - ${named('region', w.note[0])}:`, ...w.note.map((p) => `    - paragraph: ${JSON.stringify(p)}`)] : []),
    `  - ${named('heading', w.title, ' [level=1]')}`,
    ...w.lede.map((p) => `  - paragraph: ${JSON.stringify(p)}`),
    ...formSnapshot(tag, kind),
    '- contentinfo:',
    `  - paragraph: ${VERSION}`,
  ].join('\n');
};

// The states, each language in each scheme with the form empty or a line too long, and English's filled in, whose words
// are the reader's own and differ in no language, share everything else.
const state = (tag, colorScheme, kind = 'empty') => ({
  name: kind === 'empty' ? stateName(tag, colorScheme) : `${kind}-${stateName(tag, colorScheme)}`,
  path: base,
  setup: async ({ page }) => {
    await setup(tag, colorScheme)({ page });
    if (kind !== 'empty') await typeInto(page, [['graphic-name', FILLED[kind][0]], ['graphic-line-1', FILLED[kind][1]]]);
    if (kind === 'long') await page.locator('#graphic-line-1-error-msg').waitFor({ timeout: READY_MILLISECONDS });
  },
  snapshot: snapshot(tag, kind),
  // The one interaction: Tab reveals the skip link over the header band, which the reduced-motion check samples.
  // Nothing on the page moves on its own (the coverage file's moving-content, absent).
  interactions: [{ name: 'reveal the skip link', run: async ({ page }) => page.keyboard.press(tabKey(page)) }],
  // Each block on its own: the pack keeps the first element a selector finds. The shown language's button is the
  // switcher's cue, filled and underlined, as is each choice's chosen option; a refused field's, its error and mark.
  keeps: {
    content: ['h1', '.lede p:nth-child(1)', '.lede p:nth-child(2)', '.lede p:nth-child(3)', 'footer p', 'header legend', '#step-words', '#step-style', '#step-output', 'label[for="graphic-name"]', '#graphic-name', '#graphic-name-helper-text', '.field-group > legend', '#graphic-lines-help', '#graphic-line-1', '#graphic-line-3', '.segmented.choice-output > legend', '.segmented.choice-output > .help', '.segmented.choice-size > legend', '.segmented.choice-size > .help', ...(kind === 'long' ? ['#graphic-line-1-error-msg'] : []), ...(WORDS[tag].note ? ['.notification p:nth-child(1)', '.notification p:nth-child(2)'] : [])],
    cues: ['header button[aria-current="true"]', '.choice-output [aria-current="true"]', '.choice-size [aria-current="true"]', ...(kind === 'long' ? ['.cds--text-input__invalid-icon'] : [])],
    functions: [skip(tag), switching(tag)],
  },
});

export default {
  baseURL: ORIGIN,
  // The build takes longer than Playwright's default minute on a slow machine; the server answers once it listens.
  server: { command: `node scripts/serve-build.mjs --port ${PORT}`, url: ORIGIN, timeout: 180_000 },
  // The page's source: the credited jsx-a11y rules judge the markup it is rendered from.
  lint: ['src'],
  houseTarget: 44,
  states: [
    ...TAGS.flatMap((tag) => ['light', 'dark'].flatMap((s) => [state(tag, s), state(tag, s, 'long')])),
    ...['light', 'dark'].map((s) => state('en-GB', s, 'filled')),
  ],
  // The page's functions by real keys from the top of the page, in each scheme, at no delay and with the runner's long
  // gap after every key (2.1.1, 2.1.3): Tab to the skip link, then Enter; Tab past the skip link and English to
  // 中文, then Enter, which shows the page in it with focus kept on the button; and Tab to the name, typed, on past the
  // three lines to Still picture, chosen by Space, and on to HD, chosen by Enter (VNG-5).
  keyboardFunctions: ['light', 'dark'].flatMap((s) => [
    {
      name: `skip-to-content-${s}`,
      state: s,
      steps: [{ press: 'Tab' }, { press: 'Enter' }],
      check: async ({ page }) => skipped(page),
    },
    {
      name: `switch-language-${s}`,
      state: s,
      steps: [{ press: 'Tab' }, { press: 'Tab' }, { press: 'Tab' }, { press: 'Enter' }],
      check: async ({ page }) => follows(await shows(page), 'zh-Hans') && (await focused(page)) === WORDS['zh-Hans'].name,
    },
    {
      name: `fill-the-form-${s}`,
      state: s,
      steps: [...Array.from({ length: 5 }, () => ({ press: 'Tab' })), { press: 'J' }, { press: 'o' }, ...Array.from({ length: 5 }, () => ({ press: 'Tab' })), { press: 'Space' }, { press: 'Tab' }, { press: 'Tab' }, { press: 'Enter' }],
      check: async ({ page }) => (await page.locator('#graphic-name').inputValue()) === 'Jo' && JSON.stringify(await chosen(page)) === JSON.stringify([ENGLISH.form['output.still'], ENGLISH.form['size.hd']]) && (await focused(page)) === ENGLISH.form['size.hd'],
    },
  ]),
  journeys: [
    {
      // In each language: the content read in order, the note first on a translated page, each block below the one
      // before, a choice's options side by side, then the footer's version line; the switcher's legend before its three
      // buttons in the band (1.3.2). From the top, Tab reaches the skip link, the three languages, the form's four fields
      // and its choices' four options in their order, and no other control, the neutral note having no link; Shift+Tab
      // goes back through them, and Tab from the last leaves the page (2.4.3).
      name: 'reading-and-focus-order',
      method: 'j-order',
      rows: ['1.3.2', '2.4.3'],
      run: async ({ page, open, record, tab }) => {
        const orders = [];
        const tabs = [];
        for (const tag of TAGS) {
          await open(stateName(tag, 'light'));
          const blocks = await page.locator(`main .notification p, main h1, main .lede p, ${FORM_WORDS}, footer p`).evaluateAll((els) => els.map((e) => { const r = e.getBoundingClientRect(); return { text: e.textContent.replace(/\s+/g, ' ').trim(), top: r.top, left: r.left, option: e.matches('.segment') }; }));
          const texts = blocks.map((b) => b.text);
          const descending = blocks.every((b, i) => i === 0 || b.top > blocks[i - 1].top || (b.option && blocks[i - 1].option && b.top === blocks[i - 1].top && b.left > blocks[i - 1].left));
          const band = await page.locator('header legend, header button').evaluateAll((els) => els.map((e) => e.textContent.replace(/\s+/g, ' ').trim()));
          const ordered = JSON.stringify(texts.slice(0, -1)) === JSON.stringify(reading(tag)) && texts.length === reading(tag).length + 1 && VERSION.test(texts.at(-1) ?? '') && JSON.stringify(band) === JSON.stringify([WORDS[tag].label, ...NAMES]);
          orders.push({ tag, ordered, descending, texts: texts.length });
          const forward = [];
          for (let i = 0; i < CONTROLS(tag).length; i += 1) { await tab(); forward.push(await focused(page)); }
          const back = [];
          for (let i = 1; i < CONTROLS(tag).length; i += 1) { await tab(true); back.push(await focused(page)); }
          const controls = await page.locator(TABBABLE).evaluateAll((els) => els.filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; }).length);
          // Tab from the last button leaves the page, so the page never takes focus round to its start, the evidence the
          // VoiceOver Tab journeys' unbound fourth press rests on until the attended run binds it (Codex's step-4 checks):
          // no script prevented the key, and the document itself lost focus, not only the button, which a blur would
          // also leave on the body. Playwright's Firefox has no browser controls to move on to, so there, as the pack's
          // `endOfPage` judges it, focus stays on the last button and never left it during the press.
          await page.locator('.choice-size .segment').last().focus();
          await page.evaluate(() => {
            window.__vngTab = null;
            window.__vngLeft = false;
            window.addEventListener('focusout', () => { window.__vngLeft = true; }, { capture: true, once: true });
            window.addEventListener('keydown', (e) => { if (e.key === 'Tab') setTimeout(() => { window.__vngTab = e.defaultPrevented; }); }, { capture: true, once: true });
          });
          await tab();
          const exit = await page.evaluate(async () => {
            await new Promise((r) => setTimeout(r));
            const a = document.activeElement;
            return { prevented: window.__vngTab, left: window.__vngLeft, held: a && a !== document.body ? a.textContent.replace(/\s+/g, ' ').trim() : null, focus: document.hasFocus() };
          });
          const firefox = page.context().browser()?.browserType().name() === 'firefox';
          const out = exit.prevented === false && (firefox ? !exit.left && exit.held === CONTROLS(tag).at(-1) : exit.held === null && !exit.focus);
          const ok = JSON.stringify(forward) === JSON.stringify(CONTROLS(tag)) && JSON.stringify(back) === JSON.stringify(CONTROLS(tag).slice(0, -1).reverse()) && controls === CONTROLS(tag).length && out;
          tabs.push({ tag, forward, back, controls, exit, ok });
        }
        record('1.3.2', orders.every((o) => o.ordered && o.descending), `reading order in each language, note first where translated, each block below the one before, the legend before the buttons: ${JSON.stringify(orders)}`);
        record('2.4.3', tabs.every((t) => t.ok), `Tab from the top, then Shift+Tab back, in each language, and Tab from the last option off the page: ${JSON.stringify(tabs.map(({ tag, forward, back, controls, exit }) => ({ tag, forward, back, controls, exit })))}; the page opens and closes no content`);
      },
    },
    {
      // The skip link by keyboard alone in each scheme (P06, CONF03): focus reaches it and changes nothing on its own
      // (3.2.5); only Enter moves the reader, focus and all, to the content on the same page, no change of context. The
      // skip link, once Tab draws it, is measured as drawn: inside the window, its text at 7:1 or more on its own opaque
      // ground in each scheme (1.4.6's level), a failure of the gate whatever row it would credit, as the contrast
      // method sets it aside while it is out of sight.
      name: 'skip-to-content-by-keyboard',
      method: 'keyboard',
      rows: ['2.4.3', '3.2.5', 'P06', 'CONF03'],
      run: async ({ page, open, record, tab, expect }) => {
        const runs = [];
        for (const s of ['light', 'dark']) {
          await open(s);
          const start = page.url();
          const pages = page.context().pages().length;
          await tab();
          const on = await focused(page);
          const drawn = await page.getByRole('link', { name: SKIP }).evaluate((e) => {
            const r = e.getBoundingClientRect(), c = getComputedStyle(e);
            // The colours are read as painted only if nothing dims the link: its opacity and every ancestor's.
            let opacity = 1;
            for (let a = e; a; a = a.parentElement) opacity *= Number(getComputedStyle(a).opacity);
            return { color: c.color, ground: c.backgroundColor, opacity, inside: r.top >= 0 && r.left >= 0 && r.bottom <= window.innerHeight && r.right <= window.innerWidth };
          });
          const contrast = ratio(drawn.color, drawn.ground);
          expect(drawn.inside, `the focused skip link lies inside the window in ${s}`).toBe(true);
          expect(drawn.opacity, `the focused skip link is drawn at full opacity in ${s}`).toBe(1);
          expect(contrast, `the focused skip link's text ${drawn.color} on ${drawn.ground} in ${s}`).toBeGreaterThanOrEqual(7);
          await page.waitForTimeout(1_000);
          const unchanged = page.url() === start && page.context().pages().length === pages && !(await skipped(page));
          await page.keyboard.press('Enter');
          const moved = await skipped(page);
          const same = new URL(page.url()).pathname === new URL(start).pathname && page.context().pages().length === pages;
          runs.push({ scheme: s, on, contrast: Math.round(contrast * 10) / 10, unchanged, moved, same });
        }
        const reached = runs.every((r) => r.on === SKIP);
        const done = runs.every((r) => r.unchanged && r.moved && r.same);
        record('2.4.3', reached, `Tab reached ${JSON.stringify(runs.map((r) => r.on))}, the reviewed order`);
        record('3.2.5', reached && done, `focus alone changed nothing; Enter on the skip link moved focus to the content on the same page, no new page or window: ${JSON.stringify(runs)}`);
        record('P06', reached && done, `the skip link, by keyboard, took the reader and focus to the content in each scheme: ${JSON.stringify(runs)}`);
        record('CONF03', reached && done, 'the one process, skipping to the content, ran every step by keyboard: no third-party step');
      },
    },
    {
      // The page's one setting, its language (3.2.2): Tab onto a language's button changes nothing; only a press does,
      // by Enter, by Space or by pointer, and then the page itself follows, in the same document at the same address,
      // no new page or window: its language, title, description, skip link, legend, heading, note and paragraphs, none
      // left in the language before, the button pressed marked current and holding focus, by key or by pointer, each
      // button still a native button in its own language. A press on the language already shown, by key or by pointer,
      // changes nothing and keeps focus.
      name: 'switch-language',
      method: 'keyboard',
      rows: ['3.2.2'],
      run: async ({ page, open, record, tab, pointer }) => {
        await open('light');
        const start = page.url();
        const pages = page.context().pages().length;
        // A mark on the document itself: gone if a press loaded a page.
        await page.evaluate(() => { window.__vngSame = true; });
        const same = async () => page.url() === start && page.context().pages().length === pages && (await page.evaluate(() => window.__vngSame === true));
        // Focus on that very button, not one that reads the same.
        const holds = (tag) => button(page, tag).evaluate((e) => e === document.activeElement);
        const steps = [];
        for (let i = 0; i < 3; i += 1) await tab();
        steps.push({ step: 'Tab to 中文', on: await focused(page), unchanged: follows(await shows(page), 'en-GB') });
        await page.keyboard.press('Enter');
        steps.push({ step: 'Enter on 中文', follows: follows(await shows(page), 'zh-Hans'), kept: await holds('zh-Hans'), same: await same() });
        await tab();
        steps.push({ step: 'Tab to Bahasa Malaysia', on: await focused(page), unchanged: follows(await shows(page), 'zh-Hans') });
        await page.keyboard.press('Space');
        steps.push({ step: 'Space on Bahasa Malaysia', follows: follows(await shows(page), 'ms-MY'), kept: await holds('ms-MY'), same: await same() });
        const english = await centre(button(page, 'en-GB'));
        if (english) await pointer.tap(english[0], english[1]);
        steps.push({ step: 'pointer on English', follows: follows(await shows(page), 'en-GB'), kept: await holds('en-GB'), same: await same() });
        if (english) await pointer.tap(english[0], english[1]);
        steps.push({ step: 'pointer on English, already shown', follows: follows(await shows(page), 'en-GB'), kept: await holds('en-GB'), same: await same() });
        await page.keyboard.press('Enter');
        steps.push({ step: 'Enter on English, already shown', follows: follows(await shows(page), 'en-GB'), kept: await holds('en-GB'), same: await same() });
        const ok = steps[0].on === WORDS['zh-Hans'].name && steps[0].unchanged && steps[2].on === WORDS['ms-MY'].name && steps[2].unchanged && [1, 3, 4, 5, 6].every((i) => steps[i].follows && steps[i].kept && steps[i].same);
        record('3.2.2', ok, `focus changed nothing; each press showed the whole page in its language in the same document, focus kept: ${JSON.stringify(steps)}`);
      },
    },
    {
      name: 'page-title',
      method: 'j-routes',
      rows: ['2.4.2'],
      run: async ({ page, open, record }) => {
        const seen = [];
        for (const tag of TAGS) {
          await open(stateName(tag, 'light'));
          seen.push({ tag, title: (await page.title()).replace(/\s+/g, ' ').trim(), heading: (await page.locator('h1').textContent())?.replace(/\s+/g, ' ').trim() });
        }
        record('2.4.2', seen.every((x) => x.title === WORDS[x.tag].title && x.title === x.heading), `the one route's title and heading in each language: ${JSON.stringify(seen)}`);
      },
    },
    {
      name: 'pointer-cancellation',
      method: 'j-pointer',
      rows: ['2.5.2'],
      run: async ({ page, open, record, pointer, tab }) => {
        // The skip link is drawn only while it has focus, so Tab shows it before the pointer presses it. Staying put is
        // the address unchanged, fragment included; completing is the jump to the content, focus and all.
        await open('light');
        await tab();
        const start = page.url();
        const link = page.getByRole('link', { name: SKIP });
        const box = await link.boundingBox();
        if (!box) {
          record('2.5.2', false, 'the skip link has no box to press once focused');
          return;
        }
        const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
        // Pressed, then moved off before release: abandoned, so nothing happens.
        await pointer.down(x, y);
        await pointer.move(x, box.y + box.height + 200);
        await pointer.up();
        await page.waitForTimeout(500);
        const abandoned = page.url() === start;
        // Pressed and released on the link: it completes on the up-event.
        await link.focus();
        await pointer.down(x, y);
        await page.waitForTimeout(POINTER_SETTLE_MILLISECONDS);
        const onDown = page.url() === start;
        await pointer.up();
        await page.waitForTimeout(POINTER_SETTLE_MILLISECONDS);
        const completed = await skipped(page);
        // A language's button the same: moved off before release, the page stays in English; pressed, it changes only
        // on release.
        // The skip link's jump scrolled the band out of view, the page being taller than the window since the form (VNG-5).
        await page.evaluate(() => window.scrollTo(0, 0));
        const target = await centre(button(page, 'zh-Hans'));
        let language = { abandoned: false, onDown: false, completed: false };
        if (target) {
          const [bx, by, b] = target;
          await pointer.down(bx, by);
          await pointer.move(bx, b.y + b.height + 200);
          await pointer.up();
          await page.waitForTimeout(POINTER_SETTLE_MILLISECONDS);
          const kept = (await shows(page)).lang === 'en-GB';
          await pointer.down(bx, by);
          await page.waitForTimeout(POINTER_SETTLE_MILLISECONDS);
          const held = (await shows(page)).lang === 'en-GB';
          await pointer.up();
          await page.waitForTimeout(POINTER_SETTLE_MILLISECONDS);
          language = { abandoned: kept, onDown: held, completed: follows(await shows(page), 'zh-Hans') };
        }
        record('2.5.2', abandoned && onDown && completed && language.abandoned && language.onDown && language.completed, `skip link moved off before release: stayed (${abandoned}); pressed: stayed until release (${onDown}); released on the link: at the content (${completed}); the 中文 button the same: ${JSON.stringify(language)}`);
      },
    },
    {
      // The switcher's status message (4.1.3): a visible line with the status role, empty
      // on opening; a press that changes the language makes it say "Page language: {name}." in the new language, once,
      // with focus left on the button pressed; a press on the language already shown, and the language restored when the
      // page opens again, say nothing. SUP05 is bound to the same press: its result reported, seen and heard. The page's
      // live regions are this line, the form's status, `form-problems`' below, and Carbon's four empty slots.
      name: 'language-status',
      method: 'j-forms',
      rows: ['4.1.3', 'SUP05'],
      run: async ({ page, open, record, tab }) => {
        await open('light');
        const live = await page.locator(LIVE).count();
        const status = page.locator('header').getByRole('status');
        // Drawn: its words' own box more than a pixel each way and inside the line's, at full opacity through every
        // ancestor, nothing hidden, clipped or cut away on the way up, so a visually hidden line fails. An ancestor whose
        // overflow is anything but visible (hidden, clip, auto or scroll) cuts the words on that axis at its scrollport,
        // the box inside its borders and scroll bars (Codex's step-4 third check).
        const drawn = () => status.evaluate((e) => {
          const range = document.createRange();
          range.selectNodeContents(e);
          const words = range.getBoundingClientRect(), box = e.getBoundingClientRect();
          let open = words.width > 1 && words.height > 1 && words.left >= box.left - 1 && words.right <= box.right + 1 && words.top >= box.top - 1 && words.bottom <= box.bottom + 1;
          for (let a = e; a && open; a = a.parentElement) {
            const c = getComputedStyle(a), r = a.getBoundingClientRect();
            const left = r.left + a.clientLeft, top = r.top + a.clientTop, right = left + a.clientWidth, bottom = top + a.clientHeight;
            const boxed = c.display !== 'inline';
            const cutX = boxed && c.overflowX !== 'visible' && (a.clientWidth <= 1 || words.left < left - 1 || words.right > right + 1);
            const cutY = boxed && c.overflowY !== 'visible' && (a.clientHeight <= 1 || words.top < top - 1 || words.bottom > bottom + 1);
            open = c.display !== 'none' && c.visibility === 'visible' && Number(c.opacity) === 1 && c.clipPath === 'none' && (c.clip === 'auto' || c.clip === '') && !cutX && !cutY;
          }
          return open;
        });
        const opening = await status.textContent();
        // Every text the status shows, in turn.
        await page.evaluate(() => {
          const line = document.querySelector('[role="status"]');
          window.__vngSaid = [];
          new MutationObserver(() => { window.__vngSaid.push(line.textContent); }).observe(line, { subtree: true, childList: true, characterData: true });
        });
        for (let i = 0; i < 3; i += 1) await tab();
        await page.keyboard.press('Enter');
        await page.waitForTimeout(STATUS_SETTLE_MILLISECONDS);
        const press = { said: await page.evaluate(() => window.__vngSaid.filter(Boolean)), drawn: await drawn(), focus: await focused(page), lang: (await shows(page)).lang };
        await page.keyboard.press('Enter');
        await page.waitForTimeout(STATUS_SETTLE_MILLISECONDS);
        const repeat = { said: await page.evaluate(() => window.__vngSaid.filter(Boolean)), now: await status.textContent() };
        // The page opened again, watched from before its first script: anything its status shows through start-up.
        await page.addInitScript(() => {
          window.__vngStartup = [];
          new MutationObserver(() => { const line = document.querySelector('[role="status"]'); if (line?.textContent) window.__vngStartup.push(line.textContent); }).observe(document, { subtree: true, childList: true, characterData: true });
        });
        await page.reload();
        await page.waitForFunction(() => document.documentElement.lang === 'zh-Hans' && document.querySelector('[role="status"]') !== null, null, { timeout: READY_MILLISECONDS });
        await page.waitForTimeout(RESTORE_SETTLE_MILLISECONDS);
        const restored = { lang: (await shows(page)).lang, said: await page.evaluate(() => window.__vngStartup), now: await page.locator('header').getByRole('status').textContent() };
        const once = press.said.length === 1 && press.said[0]?.replace(/\s+/g, ' ').trim() === WORDS['zh-Hans'].switched && press.drawn && press.focus === WORDS['zh-Hans'].name && press.lang === 'zh-Hans';
        const silent = repeat.said.length === 1 && repeat.now === '' && restored.lang === 'zh-Hans' && restored.said.length === 0 && restored.now === '';
        const evidence = JSON.stringify({ live, opening, press, repeat, restored });
        record('4.1.3', live === ROLES.length && opening === '' && once && silent, `one visible status line, said once on the press that changed the language, focus kept, and nothing on a repeat or a restore: ${evidence}`);
        record('SUP05', once, `the press that changed the language reported its result in the status line: ${JSON.stringify(press)}`);
      },
    },
    {
      // The form's fields (VNG-5), in each language: each with a visible label and described by words in view, its help,
      // the lines' their group's (3.3.2, 3.3.5); the name's purpose given to the browser, the others asking for nothing
      // it could fill in (1.3.5).
      name: 'form-labels-and-help',
      method: 'j-forms',
      rows: ['1.3.5', '3.3.2', '3.3.5'],
      run: async ({ page, open, record }) => {
        const seen = [];
        for (const tag of TAGS) {
          await open(stateName(tag, 'light'));
          const w = WORDS[tag].form;
          const fields = await page.locator(INPUTS).evaluateAll((els) => els.map((e) => ({ id: e.id, label: e.labels?.[0]?.textContent.trim() ?? null, shown: (e.labels?.[0]?.getBoundingClientRect().height ?? 0) > 0, purpose: e.getAttribute('autocomplete') })));
          const help = [];
          for (const { id } of fields) help.push(await says(page, id));
          seen.push({
            tag,
            labels: JSON.stringify(fields.map((f) => f.label)) === JSON.stringify([w['name.label'], ...w.lines]) && fields.every((f) => f.shown),
            purposes: JSON.stringify(fields.map((f) => f.purpose)) === JSON.stringify(['name', 'off', 'off', 'off']),
            help: help.every((h) => h.seen && !h.refused) && JSON.stringify(help.map((h) => h.words)) === JSON.stringify([w['name.help'], w['lines.help'], w['lines.help'], w['lines.help']]),
          });
        }
        record('1.3.5', seen.every((x) => x.purposes), `the name's field is autocomplete="name"; a role, a department and an organisation of a person named on a graphic are asked for by no purpose WCAG lists: ${JSON.stringify(seen)}`);
        record('3.3.2', seen.every((x) => x.labels), `each of the four fields has its visible label in each language: ${JSON.stringify(seen)}`);
        record('3.3.5', seen.every((x) => x.help), `each field is described by help in view, in each language: ${JSON.stringify(seen)}`);
      },
    },
    {
      // The form's errors by real keys (VNG-5): none on a first pass through; a name taken out again, a line too long and
      // a letter no typeface has are each said beside the field, which is refused and described by the words, in view, and
      // once in the form's status when the field is left, focus gone on to the next (3.3.1, 4.1.3); each says what to do
      // (3.3.3); each goes as soon as the typing puts it right, the status then silent; and a line too long is said in
      // the page's language after a change of it, and not announced again when the language is changed back; an error of
      // any length is shown whole, clear of the next field. Everything typed can be read, changed and taken out at any time,
      // nothing is sent or saved, and nothing typed is lost by an error or a change of language, nor asked twice (3.3.4,
      // 3.3.6). The letter is U+FFFF, which Unicode gives to none, so no machine has a typeface for it.
      name: 'form-problems',
      method: 'j-forms',
      rows: ['3.3.1', '3.3.3', '3.3.4', '3.3.6', '4.1.3'],
      run: async ({ page, open, record, tab }) => {
        await open('light');
        const w = WORDS['en-GB'].form;
        const quiet = (x) => !x.refused && x.status === '';
        const told = (x, label, words) => x.refused && x.seen && x.words === words && x.status === fill(w['problems.said'], { field: label, problem: words });
        const [name, line] = ['graphic-name', 'graphic-line-1'];
        const put = async (id, text) => { await page.locator(`#${id}`).fill(text); await tab(); return says(page, id); };
        await page.locator(`#${name}`).focus();
        await tab();
        const pass = await says(page, name);
        await put(name, NAME);
        const missing = await put(name, '');
        const onwards = await focused(page);
        await page.locator(`#${name}`).fill('J');
        const named = await says(page, name);
        await put(name, NAME);
        const long = await put(line, LONG);
        const after = await focused(page);
        await page.locator(`#${line}`).fill(ROLE);
        const shortened = await says(page, line);
        const left = await put(line, ROLE);
        const lacking = await put(line, 'Lecturer \uffff');
        await put(line, LONG);
        await button(page, 'ms-MY').click();
        const malay = await says(page, line);
        await button(page, 'en-GB').click();
        const back = await says(page, line);
        await put(line, 'W'.repeat(2_000));
        const room = await page.evaluate(() => { const box = (id) => document.getElementById(id).getBoundingClientRect(); return { error: box('graphic-line-1-error-msg').height, clear: document.querySelector('label[for="graphic-line-2"]').getBoundingClientRect().top - box('graphic-line-1-error-msg').bottom }; });
        await put(line, LONG);
        const kept = [await page.locator(`#${name}`).inputValue(), await page.locator(`#${line}`).inputValue()];
        const sends = await page.locator('form, [type=submit]').count();
        const words = { missing: w['problems.noName'], long: TOO_LONG('en-GB'), lacking: fill(w['problems.noLetters'], { letters: isolated('\uffff') }) };
        const identified = quiet(pass) && told(missing, w['name.label'], words.missing) && onwards === w.lines[0] && !named.refused && told(long, w.lines[0], words.long) && after === w.lines[1] && !shortened.refused && quiet(left) && told(lacking, w.lines[0], words.lacking) && malay.refused && malay.words === TOO_LONG('ms-MY') && malay.status === '' && back.refused && back.status === '' && room.error > 200 && room.clear >= 0;
        const evidence = JSON.stringify({ pass, missing, onwards, named, long, after, shortened, left, lacking, malay, back, room });
        const keeps = JSON.stringify(kept) === JSON.stringify([NAME, LONG]) && sends === 0;
        record('3.3.1', identified, `no error on a first pass; each error beside its refused field, described by it, and gone when put right: ${evidence}`);
        record('3.3.3', identified, `each error says what to do: ${JSON.stringify(words)}`);
        record('4.1.3', identified, `each error said once in the form's status when its field was left, focus on the next field: ${evidence}`);
        record('3.3.4', keeps, `the page sends and saves nothing (${sends} submit controls); what was typed stays, open to change, through an error and a change of language: ${JSON.stringify(kept)}`);
        record('3.3.6', keeps, `the page sends and saves nothing (${sends} submit controls); what was typed stays, open to change, through an error and a change of language: ${JSON.stringify(kept)}`);
      },
    },
    {
      // Three steps on one page, every one in view: nothing typed in one is asked for in another, each label once, and
      // what is typed and chosen stays through a change of language (3.3.7).
      name: 'form-asks-once',
      method: 'j-multi-step',
      rows: ['3.3.7'],
      run: async ({ page, open, record }) => {
        await open('filled-light');
        await typeInto(page, [['graphic-line-2', 'Film'], ['graphic-line-3', 'Nottingham']]);
        await page.locator('.choice-output .segment').last().click();
        await page.locator('.choice-size .segment').last().click();
        const labels = await page.locator('main label').allTextContents();
        await button(page, 'zh-Hans').click();
        const now = { typed: await page.locator(INPUTS).evaluateAll((els) => els.map((e) => e.value)), chosen: await chosen(page) };
        const w = WORDS['zh-Hans'].form;
        record('3.3.7', new Set(labels).size === 4 && labels.length === 4 && JSON.stringify(now.typed) === JSON.stringify([NAME, ROLE, 'Film', 'Nottingham']) && JSON.stringify(now.chosen) === JSON.stringify([w['output.still'], w['size.hd']]), `four fields, no two alike: ${JSON.stringify(labels)}; after a change of language the form still held ${JSON.stringify(now)}`);
      },
    },
    {
      // The form's two choices (VNG-5): Tab onto an option changes nothing; a press by Enter, by Space or by pointer
      // chooses it, focus kept, the other choice untouched and the page the same; one already chosen stays so (3.2.2).
      name: 'form-choices',
      method: 'keyboard',
      rows: ['3.2.2'],
      run: async ({ page, open, record, tab, pointer }) => {
        await open('light');
        const w = WORDS['en-GB'].form;
        const [video, still, uhd, hd] = [w['output.video'], w['output.still'], w['size.uhd'], w['size.hd']];
        const start = page.url();
        const steps = [];
        const look = async (step, want, on) => { const now = await chosen(page); const focus = await focused(page); steps.push({ step, now, focus, ok: JSON.stringify(now) === JSON.stringify(want) && focus === on && page.url() === start }); };
        await page.locator('#graphic-line-3').focus();
        await tab(); await tab();
        await look('Tab to Still picture', [video, uhd], still);
        await page.keyboard.press('Enter');
        await look('Enter', [still, uhd], still);
        await tab(); await tab();
        await page.keyboard.press('Space');
        await look('Tab to HD and Space', [still, hd], hd);
        for (const again of ['pointer on Transparent video', 'pointer on it again']) {
          const at = await centre(page.locator('.choice-output .segment').first());
          if (at) await pointer.tap(at[0], at[1]);
          await look(again, [video, hd], video);
        }
        record('3.2.2', steps.every((x) => x.ok), `focus changed nothing; each press chose its option alone: ${JSON.stringify(steps)}`);
      },
    },
  ],
  // Extended depth, read by `npm run a11y:extended` alone, never by the gate: the VoiceOver journeys of the owner's
  // attended session (docs/extended.md), each row claimed in WebKit and Chromium (the Tab journeys one per engine, as
  // their key differs), from the light state, since the scheme changes nothing VoiceOver says. Each claims only rows the coverage file holds applicable: 2.4.1 is not, for one
  // page. The phrases are the page's own words and VoiceOver's heading level; the first live run is their first
  // reading, and a phrase changed after it names the speech log it was changed from (docs/extended.md, the setup's
  // step 4). No media and nothing flashes (the coverage file's features). test/vo-journeys.test.ts holds that the
  // extended command's own reader accepts them and the report's own matcher judges the skip journey as below, without
  // starting VoiceOver.
  extended: {
    voJourneys: [
      {
        // The page read item by item from where VoiceOver enters it, as spoken: the heading, the three paragraphs and
        // then the footer's version line, by its product version, in the reviewed order (1.3.2), the page usable as a
        // VoiceOver reader moves through it (CONF04). The heading is heard as a heading, never as the page's title,
        // which entering the web content may speak. Ten moves passed the version line on the seed's page; the header
        // band now holds the switcher, its group, legend, three buttons and empty status (VNG-4), and the content the form,
        // some thirty items (VNG-5), so sixty moves pass it however VoiceOver splits the band, the steps and the landmarks.
        name: 'read-page-vo',
        state: 'light',
        engines: ['webkit', 'chromium'],
        rows: ['1.3.2', 'CONF04'],
        steps: Array.from({ length: 60 }, () => ({ next: true })),
        expected: [HEADING, 'Make a name graphic for your video', 'nothing you type is uploaded', READING[3], PRODUCT],
      },
      {
        // The page's structure through VoiceOver's own navigation: its title found by the heading command, spoken as a
        // heading of the first level (1.3.1); its landmarks are the next journey's.
        name: 'heading-vo',
        state: 'light',
        engines: ['webkit', 'chromium'],
        rows: ['1.3.1'],
        steps: [{ perform: 'findNextHeading' }],
        expected: [{ phrase: HEADING, step: 1 }],
      },
      {
        // The page's landmarks through VoiceOver's landmark move (Guidepup's nextLandmark, VoiceOver's next auto web
        // spot), from the skip link where VoiceOver enters: a move reaches the main landmark and its heading (1.3.1).
        // VoiceOver passed over the header band's banner while it was empty; it now holds the switcher (VNG-4), so a
        // move may stop on the banner first, and three moves still reach main (wish VNG-15.5 hears the banner itself
        // once a run's speech log gives its words): the first live reading, speech/03-landmarks-vo-webkit.json of 2026-11-30, heard the first move speak
        // "main heading level 1 Video Name Graphics" and the second "Last landmark main". Until the sixth run the
        // phrase was bound to the first move; now it is heard from any of three: VoiceOver's first landmark move
        // sometimes says "Landmark not found" on this page, which has its main landmark, and its next move reaches main
        // (the owner's fifth run, 2026-11-30, speech/08-landmarks-vo-chromium.json, straight after the step out; the
        // sixth, speech/03-landmarks-vo-webkit.json, after a second's wait and with no step out; each engine's other
        // run of the two reached main on the first move). The report can bind a phrase to one step only, so the entry
        // must first be heard on the skip link, "link" at step 0, as skip-link-vo's is, and "main heading level 1" is
        // heard only in a later utterance, which may still be in step 0: an entry that spoke it on page content, with no
        // link, fails; an entry that announced main and its heading after the link passes by that route, the structure
        // exposed to VoiceOver though its landmark move unproven (Codex's round 29, which kept the report as it is). The skip link's name, holding "main", or "main" or the heading
        // alone, never supply them. The report matches whole words, not whole phrases, so a named region in main's
        // place would also hold "main": the gate's reviewed snapshot, whose `- main:` is the role itself, fails that
        // page before any extended run.
        name: 'landmarks-vo',
        state: 'light',
        engines: ['webkit', 'chromium'],
        rows: ['1.3.1'],
        steps: Array.from({ length: 3 }, () => ({ perform: 'moveToNextAutoWebSpot' })),
        expected: [{ phrase: 'link', step: 0 }, 'main heading level 1'],
      },
      {
        // The skip link's visible label spoken as its name where VoiceOver enters on it (2.5.3), the one journey that
        // judges the label, so a broken press cannot fail the label nor a changed label the press. The wait captures
        // nothing.
        name: 'skip-link-name-vo',
        state: 'light',
        engines: ['webkit', 'chromium'],
        rows: ['2.5.3'],
        steps: [{ wait: 500 }],
        expected: [{ phrase: SKIP, step: 0 }],
      },
      {
        // The page's one function under VoiceOver: VoiceOver enters on the skip link, the page's first item and its
        // one link, heard by its role (step 0), its label the journey above's; its own action presses it (step 1), and what the press itself made VoiceOver say must be the content's
        // heading, as a heading, where the link put focus (2.1.1, 2.1.3, P06), the page's one control usable with
        // VoiceOver (CONF04). A press that did nothing leaves VoiceOver on the link, and one that reloaded the page
        // speaks its title, not its heading, so the journey fails, as it does if VoiceOver entered anywhere but the
        // link. No move follows the press, since a move from the link would reach the heading past the empty header
        // band whether the link worked or not; and the phrase is not "main", which the link's own name holds.
        name: 'skip-link-vo',
        state: 'light',
        engines: ['webkit', 'chromium'],
        rows: ['2.1.1', '2.1.3', 'P06', 'CONF04'],
        steps: [{ act: true }],
        expected: [{ phrase: 'link', step: 0 }, { phrase: HEADING, step: 1 }],
      },
      // The narrowed exception's journeys (the owner's ruling of 2026-12-08, project/decisions.md): VoiceOver's own
      // reading of the Tab order, of leaving the controls by Tab, and of the status message, which the page now has.
      // Their phrases are the page's words, unheard until the owner's attended extended run before Phase 1 closes (wish
      // VNG-15.6), whose speech logs then confirm or correct them.
      ...[
        { engine: 'chromium', key: 'Tab', name: 'tab-order-vo' },
        { engine: 'webkit', key: 'Option+Tab', name: 'tab-order-vo-webkit' },
      ].map(({ engine, key, name }) => ({
        // From the skip link, where VoiceOver enters, Tab (Option+Tab in WebKit, which reaches every control there, as
        // the gate's own walk presses it) reaches the three language buttons in their order, each heard by its name at
        // its own press (2.4.3); a fourth press moves on to the form's name, left to `form-controls-vo`, and Shift+Tab comes back through the
        // three buttons to the skip link, each heard at its own press: so focus leaves the switcher both ways (2.1.2).
        // Every trap fails: held on the last button, the first Shift+Tab reaches 中文; held by both keys, nothing moves;
        // wrapped within the switcher either way, the last Shift+Tab reaches Bahasa Malaysia, not the skip link (Codex's
        // step-4 recheck). What VoiceOver says where the fourth press lands, the name's field (VNG-5), is left unbound until the
        // attended run's log gives each engine's words; a page that took focus round to its start there would pass this
        // journey alone, so the gate's `reading-and-focus-order` proves Tab from the last control leaves the page, the
        // same page and the browser's own Tab under VoiceOver, and the attended run hears the fourth press in each engine,
        // a landing on the skip link or any other item of the page failing the journey by the owner's record until its
        // words are bound (wish VNG-15.6; Codex's step-4 checks). One journey per engine, as the key differs.
        name,
        state: 'light',
        engines: [engine],
        rows: ['2.1.2', '2.4.3'],
        steps: [...Array.from({ length: 4 }, () => ({ press: key })), ...Array.from({ length: 4 }, () => ({ press: key.replace('Tab', 'Shift+Tab') }))],
        expected: [{ phrase: 'link', step: 0 }, { phrase: NAMES[0], step: 1 }, { phrase: NAMES[1], step: 2 }, { phrase: NAMES[2], step: 3 }, { phrase: NAMES[2], step: 5 }, { phrase: NAMES[1], step: 6 }, { phrase: NAMES[0], step: 7 }, { phrase: SKIP, step: 8 }],
      })),
      {
        // The status message (4.1.3, SUP05): from the skip link, VoiceOver's find-next-control command reaches the three
        // buttons in turn; pressing Bahasa Malaysia with VoiceOver's own action shows the page in it, and what that
        // press made VoiceOver say holds the status, in the new language, without moving to it. Malay, whose words
        // VoiceOver separates by spaces, as the report's matcher does; its punctuation the matcher's word boundary.
        name: 'language-status-vo',
        state: 'light',
        engines: ['webkit', 'chromium'],
        rows: ['4.1.3', 'SUP05'],
        steps: [...Array.from({ length: 3 }, () => ({ perform: 'findNextControl' })), { act: true }],
        expected: [{ phrase: NAMES[2], step: 3 }, { phrase: WORDS['ms-MY'].switched, step: 4 }],
      },
      {
        // Language of parts (3.1.2): each language's name on its button carries its own `lang`, so VoiceOver reads 中文
        // and Bahasa Malaysia as those languages on an English page. The log is text: it proves each name was read where
        // it stands; the voice it was read in is the owner's to hear at the attended run.
        name: 'language-names-vo',
        state: 'light',
        engines: ['webkit', 'chromium'],
        rows: ['3.1.2'],
        steps: Array.from({ length: 3 }, () => ({ perform: 'findNextControl' })),
        expected: NAMES.map((phrase, i) => ({ phrase, step: i + 1 })),
      },
      {
        // The form's controls by name and role (4.1.2, 1.3.1), the first text fields on the page (VNG-5): from the skip
        // link, VoiceOver's find-next-control command passes the three languages, then reaches each field, heard by its
        // label and as a field to type in, and each option, heard by its name, each at its own move. "edit text" is
        // VoiceOver's own word for a text field, unheard here until the attended run, whose log then confirms or corrects it.
        name: 'form-controls-vo',
        state: 'light',
        engines: ['webkit', 'chromium'],
        rows: ['4.1.2', '1.3.1'],
        steps: Array.from({ length: 11 }, () => ({ perform: 'findNextControl' })),
        expected: [...[ENGLISH.form['name.label'], 'Line 1', 'Line 2', 'Line 3'].map((label, i) => ({ phrase: `${label} edit text`, step: i + 4 })), ...['output.video', 'output.still', 'size.uhd', 'size.hd'].map((key, i) => ({ phrase: ENGLISH.form[key], step: i + 8 }))],
      },
      {
        // A refused field (4.1.2's state, 3.3.1, 3.3.3): the state's line too long, reached the same way as Line 1 above,
        // is heard by its name as invalid; then, moving on by item, the words after it say what is wrong and what to do. One spoken
        // phrase meets one expected entry, so the two are asked for at different moves, and the words across the end of
        // the error and the start of its suggestion are one entry.
        name: 'form-problem-vo',
        state: 'long-light',
        engines: ['webkit', 'chromium'],
        rows: ['3.3.1', '3.3.3', '4.1.2'],
        steps: [...Array.from({ length: 5 }, () => ({ perform: 'findNextControl' })), ...Array.from({ length: 4 }, () => ({ next: true }))],
        expected: [{ phrase: 'Line 1 invalid', step: 5 }, 'does not fit. Shorten it'],
      },
    ],
  },
  // The records the report cannot compute; each grounded in a note.
  records: {
    date: '2026-12-24',
    rows: {
      P09: { state: 'pass', note: 'the page gained the form (VNG-5), so every state and journey ran: each of the three languages in the light and the dark scheme, the form empty and with a line too long, and filled in in English' },
      P10: { state: 'pass', note: 'no open finding from the standard run; the form\'s and the switcher\'s VoiceOver journeys are first heard at the owner\'s attended extended run before Phase 1 closes (wish VNG-15.6)' },
    },
  },
  // The sampling, by hand through `npm run a11y:sample`: the one route, listed, so nothing is walked.
  sample: { routes: [base], maxStates: 14, engines: ['chromium'] },
};
