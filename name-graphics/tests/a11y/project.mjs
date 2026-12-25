// Name Graphics' declarations for the accessibility gate (VNG-15), its own file since the pack wrote its starter
// (VNG-14), after the root's for the lobby (UVT-8): the seed's one page, served as GitHub Pages serves the preview — a
// fresh build of src/root.tsx held in memory, its temporary folder removed, at the Pages base path
// (scripts/serve-build.mjs) — in twenty states: each of its three languages (VNG-4) in the light scheme and the dark,
// the form (VNG-5) empty and with a line too long, and in English the form filled in, a press to make the graphic refused,
// the graphic being made and its file ready to save (VNG-6); and every other brand pack's page, built and served beside it
// (VNG-8, wish VNG-2.1), in English in each of those kinds and translated with the form empty and, where the pack has a style of its own (VNG-7), another style chosen and its logo not loading, in each scheme,
// named by its id; each scanned whole; the TSX source its lint
// step reads; the reviewed ARIA snapshot; what the adaptations must keep; a journey for each applicable row a journey
// method checks; and, for the attended extended run alone, the VoiceOver journeys. Features live in
// project/a11y/coverage.json, with their evidence: languages present, every other absent for this page.
import { readFileSync } from 'node:fs';

import { NEUTRAL, packIds, readPack } from '../../../shared/brand/packs.mjs';

/* global document, window, matchMedia, getComputedStyle, MutationObserver, localStorage, sessionStorage, HTMLImageElement, HTMLInputElement, InputEvent, FocusEvent, Node, BroadcastChannel -- in the callbacks page.evaluate runs in the browser */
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
// The pages the server holds (scripts/serve-build.mjs): the neutral pack's at the base path, and each other pack's at its
// id before it. A pack changes what its pack.json names: the logo at the head of the band, by its text alternative, and
// the address the machine-translation note's link writes to; and the styles it offers, its own before the neutral ones, the
// first chosen (VNG-7). Its colours, faces and measures are its tokens'.
const stylesOf = async (id) => (await import(new URL(`../../../shared/brand/${id}/styles.ts`, import.meta.url).href)).OWN_STYLES;
const { NEUTRAL_STYLES } = await import(new URL(`../../../shared/brand/${NEUTRAL}/styles.ts`, import.meta.url).href);
const pageOf = async (id) => { const { logo, translationFeedback } = readPack(id); return { id, path: id === NEUTRAL ? base : `/${id}${base}`, logo: logo?.alt ?? null, address: translationFeedback, styles: [...await stylesOf(id), ...NEUTRAL_STYLES] }; };
const PLAIN = await pageOf(NEUTRAL);
const BRANDED = await Promise.all(packIds().filter((id) => id !== NEUTRAL).map(pageOf));
const PAGES = [PLAIN, ...BRANDED];

// The page's words in each language it offers (VNG-4): its title and description, the skip link, the switcher's legend
// and what its status says on a change to it, the machine-translation note's title and text (on a translated page
// alone, while its table is unreviewed; its link only where the pack has an address), and the content's two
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
  // The note's link, where the pack has an address for better wording.
  better: 'Email better wording to {address}',
  lede: [
    'Make a name graphic for your video: your name, and up to three lines beneath it if you want them, such as your role. Save it as a transparent video to lay over your footage in Clipchamp, or as a still picture.',
    'The graphic is made on your device, and nothing you type is uploaded.',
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
    'styles.blueBar': 'Blue bar with logo',
    'styles.darkBar': 'Dark bar',
    'style.label': 'Graphic style',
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
    'problems.tooTallLine': 'These letters are too tall to fit with the other lines. Check for extra marks above or below them, or leave this line empty.',
    'problems.noLetters': 'This device cannot draw “{letters}”. Try another spelling.',
    'problems.said': '{field}: {problem}',
  },
  // The graphic's (VNG-6), by their keys under `graphic`.
  graphic: {
    'preview.empty': 'Type a name to see your graphic here.',
    'preview.blocked': 'Your graphic shows here once every problem in step 1 is put right.',
    'preview.noLogo': 'The logo in this style did not load, so a graphic in this style cannot be made. Choose another style, or reload the page and type your words again.',
    'preview.alt': 'Your graphic in the style {style}. It reads: {words}.',
    'preview.ground': 'The squares show what will be see-through.',
    'preview.motion': 'The video lasts {length} seconds. Your graphic fades in, stays for {held} seconds and fades out.',
    'make.start': 'Make my graphic',
    'make.cancel': 'Cancel',
    'make.working': 'Making your graphic',
    'make.share': '{percent}% done',
    'make.tellMe': 'Read progress updates aloud in a screen reader',
    'make.ready': 'Your graphic is ready: {file}, {megabytes} MB.',
    'make.saveVideo': 'Save the video',
    'make.saveStill': 'Save the picture',
    'make.again': 'You changed the form, so the graphic made before can no longer be saved from here. Make it again when you are ready.',
    'make.stopped': 'You changed the form, so the graphic being made was stopped. Make it again when you are ready.',
    'make.cancelled': 'Cancelled. Nothing was made, and what you typed is still here.',
    'make.failedLarge': 'The graphic could not be made. Choose HD or close other tabs and try again, or use another browser or computer.',
    'make.problems': 'Put this right before making your graphic',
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
const graphicIn = (text) => {
  const w = Object.fromEntries(Object.entries(ENGLISH.graphic).map(([key, english]) => [key, text(`graphic.${key}`, english)]));
  return { ...w, 'preview.motion': fill(w['preview.motion'], { length: 10, held: 6 }) };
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
    better: text('language.machine.link', ENGLISH.better),
    form: formIn(text),
    graphic: graphicIn(text),
    lede: [text('lede.promise', ENGLISH.lede[0]), text('lede.privacy', ENGLISH.lede[1])],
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
    better: ENGLISH.better,
    lede: ENGLISH.lede,
    form: formIn((_, english) => english),
    graphic: graphicIn((_, english) => english),
  },
  'zh-Hans': wordsIn('zh-Hans', '中文'),
  'ms-MY': wordsIn('ms-MY', 'Bahasa Malaysia'),
};
// The switcher's order, and each language's state names, its tag in lower case and the scheme: English's keep the seed's
// names, light and dark, which the keyboard functions and the VoiceOver journeys name.
const TAGS = ['en-GB', 'zh-Hans', 'ms-MY'];
const NAMES = TAGS.map((tag) => WORDS[tag].name);
const stateName = (tag, colorScheme, at = PLAIN) => `${at === PLAIN ? '' : `${at.id}-`}${tag === 'en-GB' ? '' : `${tag.toLowerCase()}-`}${colorScheme}`;
// The machine-translation note's link on a pack's page, or null where the page shows none: its words, and the email it
// opens, whose subject is English whatever language is shown (src/core/translation-feedback.ts).
const noteLink = (tag, at) => (WORDS[tag].note === null || at.address === null ? null : { words: fill(WORDS[tag].better, { address: at.address }), href: `mailto:${at.address}?subject=${encodeURIComponent(`${ENGLISH.title} translation: ${WORDS[tag].name}`)}` });
const noteWords = (tag, at) => { const link = noteLink(tag, at); return [...(WORDS[tag].note ?? []), ...(link ? [link.words] : [])]; };
// The text of the content and the footer in reading order, the note first on a translated page: what 1.3.2's journey
// compares. The version line is the build's id, `v<version>+<date>.<commit>` (src/core/version-line.ts, vite.config.ts),
// so it is matched by form.
// A page's choice of styles in words, the first chosen as it opens; and whether it is a choice, or one style said.
const styleNames = (tag, at) => at.styles.map(({ id }) => WORDS[tag].form[`styles.${id}`]);
const isChoice = (at) => at.styles.length > 1;
// The style a state shows: the one its page opens on, or, where the state chose another, the last.
const styleIn = (tag, kind, at) => styleNames(tag, at).at(kind === 'other-style' ? -1 : 0);
// What each of the form's states has typed (VNG-5), a name and lines a person might; the long line's end does not fit
// the style the page opens on, cut at a word well clear of the bound either side, in Arial or a face of its widths.
const NAME = 'Jo Bell';
const ROLE = 'Lecturer in Film';
const LONG = 'Senior Lecturer in Mechanical, Materials and Manufacturing Engineering and Deputy Head of School';
// Each style's own bound leaves other words over, by the room its rows have: OVER on the plain page.
const OVER = 'and Deputy Head of School';
const OVER_NARROWER = 'Engineering and Deputy Head of School';
const roomOf = ({ textStartPx, inkRightPx }) => inkRightPx - textStartPx;
const overIn = (at) => (roomOf(at.styles[0]) < roomOf(PLAIN.styles[0]) ? OVER_NARROWER : OVER);
const FILLED = { empty: ['', ''], filled: [NAME, ROLE], long: [NAME, LONG], refused: ['', ''], working: [NAME, ROLE], ready: [NAME, ROLE], 'other-style': [NAME, ROLE], 'no-logo': [NAME, ROLE] };
const isolated = (words) => `\u2068${words}\u2069`;
const TOO_LONG = (tag, at = PLAIN) => fill(WORDS[tag].form['problems.tooLongMove'], { over: isolated(overIn(at)) });
// The preview in a state: the graphic's words for who cannot see it, or, where there is none to show, the words in its place.
const isDrawn = (kind) => ['filled', 'working', 'ready', 'other-style'].includes(kind);
const preview = (tag, kind, at = PLAIN) => {
  const w = WORDS[tag];
  if (kind === 'no-logo') return w.graphic['preview.noLogo'];
  if (!isDrawn(kind)) return w.graphic[kind === 'long' ? 'preview.blocked' : 'preview.empty'];
  return fill(w.graphic['preview.alt'], { style: styleIn(tag, kind, at), words: FILLED[kind].map(isolated).join(', ') });
};
// A refused press's one problem, as its summary says it, and the ready file's line: the stand-in's two million bytes.
const NO_NAME = (tag) => { const w = WORDS[tag].form; return fill(w['problems.said'], { field: w['name.label'], problem: w['problems.noName'] }); };
const READY = (tag) => fill(WORDS[tag].graphic['make.ready'], { file: 'name-graphic-4k.webm', megabytes: 2 });
// The main button's words in a state, one button at a time.
const mainButton = (tag, kind) => WORDS[tag].graphic[{ working: 'make.cancel', ready: 'make.saveVideo' }[kind] ?? 'make.start'];
const formWords = (tag, kind = 'empty', at = PLAIN) => {
  const { form: w, graphic: g } = WORDS[tag];
  return [
    `1. ${w['steps.words']}`, w['name.label'], ...(kind === 'refused' ? [] : [w['name.help']]), w['lines.legend'], w['lines.help'], ...w.lines,
    `2. ${w['steps.style']}`, ...(isChoice(at) ? [w['style.label'], ...styleNames(tag, at)] : [w['style.only']]), preview(tag, kind, at), g['preview.motion'], g['preview.ground'],
    `3. ${w['steps.output']}`, w['output.label'], w['output.video'], w['output.still'], w['output.help'], w['size.label'], w['size.uhd'], w['size.hd'], w['size.help'],
    ...(kind === 'refused' ? [g['make.problems'], NO_NAME(tag)] : []), ...(kind === 'ready' ? [READY(tag)] : []), ...(kind === 'no-logo' ? [g['preview.noLogo']] : []), mainButton(tag, kind), g['make.tellMe'],
  ];
};
// The form's words on the page, in its order: headings, labels, legends, help, the style said, the options, the preview
// or the words in its place, a refused press's summary, what came of making the graphic, and its button. The squares'
// words keep their place unseen until there are squares, so they are read here in every state and shown in some.
const FORM_WORDS = 'main h2, main label, main legend, main .help, main .cds--form__helper-text, main .step > p:not([role]), main .segment, main .preview-frame > p, main .notification--problem h3, main .notification--problem li, main .make-status:not(:empty), main .make-controls > *';
// The controls in the Tab order: the skip link, the languages, the note's link where it has one, the four fields, the two choices' options, the button
// that makes the graphic and the box that quiets its progress.
const CONTROLS = (tag, at) => { const { form: w, graphic: g } = WORDS[tag]; return [WORDS[tag].skip, ...NAMES, ...(noteLink(tag, at) ? [noteLink(tag, at).words] : []), w['name.label'], ...w.lines, ...(isChoice(at) ? styleNames(tag, at) : []), w['output.video'], w['output.still'], w['size.uhd'], w['size.hd'], g['make.start'], g['make.tellMe']]; };
const reading = (tag, at) => [...noteWords(tag, at), WORDS[tag].title, ...WORDS[tag].lede, ...formWords(tag, 'empty', at)];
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
// Anything that takes typed or chosen input: the form's four fields, its choices being buttons (VNG-5); the box that
// quiets the progress (VNG-6) is apart, its label its own words.
const INPUTS = 'input:not(#tell-progress), select, textarea, form, [contenteditable]:not([contenteditable="false"]), [role~="textbox"], [role~="searchbox"], [role~="combobox"], [role~="spinbutton"], [role~="slider"], [role~="switch"], [role~="checkbox"], [role~="radio"], [role~="listbox"], [role~="menu"], [role~="tablist"]';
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
// link, the three language buttons, the note's link where it has one, and the form's.
const TABBABLE = 'a[href], button:not([disabled]), input:not([type=hidden]):not([disabled]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])';
// Everything the page shows in a language, read in the page as it stands: the document's language, title and
// description, the skip link, the switcher's legend and the button marked current, the heading, the note's words and
// its links, and the content's paragraphs. `follows` holds it to a language's words, so no part is left in the language
// before.
const shows = (page) => page.evaluate((words) => ({
  path: window.location.pathname,
  logo: [...document.querySelectorAll('.brand-logo')].map((e) => e.getAttribute('alt') ?? e.getAttribute('aria-label')),
  lang: document.documentElement.lang,
  title: document.title.replace(/\s+/g, ' ').trim(),
  description: document.querySelector('meta[name="description"]')?.getAttribute('content')?.replace(/\s+/g, ' ').trim() ?? null,
  skip: document.querySelector('a[href="#main"]')?.textContent.replace(/\s+/g, ' ').trim() ?? null,
  label: document.querySelector('header legend')?.textContent.replace(/\s+/g, ' ').trim() ?? null,
  current: [...document.querySelectorAll('header button[aria-current="true"]')].map((b) => b.getAttribute('lang')),
  heading: document.querySelector('h1')?.textContent.replace(/\s+/g, ' ').trim() ?? null,
  note: [...document.querySelectorAll('main .notification p')].map((p) => p.textContent.replace(/\s+/g, ' ').trim()),
  noteLinks: [...document.querySelectorAll('main .notification:not(.notification--problem) a')].map((a) => a.getAttribute('href')),
  lede: [...document.querySelectorAll('.lede p')].map((p) => p.textContent.replace(/\s+/g, ' ').trim()),
  // Each language button's element, name and own language, and every explicit role in the page: native buttons and
  // fields and box; the three status lines, the one role the page's source writes; Carbon's progress bar
  // while the graphic is made; and Carbon's own slot for a character count
  // beside each field, an alert left empty, since no field counts (as in RE in Schools, UVT-13).
  buttons: [...document.querySelectorAll('header fieldset > div > *')].map((b) => [b.tagName.toLowerCase(), b.textContent.replace(/\s+/g, ' ').trim(), b.getAttribute('lang')]),
  roles: [...document.querySelectorAll('#root [role]')].map((e) => e.getAttribute('role')),
  form: [...document.querySelectorAll(words)].map((e) => e.textContent.replace(/\s+/g, ' ').trim()),
}), FORM_WORDS);
const ROLES = (kind = 'empty', at = PLAIN) => [...(at.logo === null ? [] : ['img']), 'status', 'alert', 'alert', 'alert', 'alert', 'status', ...(kind === 'working' ? ['progressbar'] : []), 'status'];
const follows = (seen, tag, kind = 'empty', at = PLAIN) => {
  const w = WORDS[tag];
  const [link, logo] = [noteLink(tag, at), at.logo];
  const natives = JSON.stringify(seen.buttons) === JSON.stringify(TAGS.map((t) => ['button', WORDS[t].name, t])) && JSON.stringify(seen.roles) === JSON.stringify(ROLES(kind, at));
  return natives && seen.path === at.path && seen.lang === tag && seen.title === w.title && seen.description === w.description && seen.skip === w.skip && seen.label === w.label && JSON.stringify(seen.current) === JSON.stringify([tag]) && seen.heading === w.title && JSON.stringify(seen.note) === JSON.stringify(noteWords(tag, at)) && JSON.stringify(seen.noteLinks) === JSON.stringify(link ? [link.href] : []) && JSON.stringify(seen.logo) === JSON.stringify(logo === null ? [] : [logo]) && JSON.stringify(seen.lede) === JSON.stringify(w.lede) && JSON.stringify(seen.form) === JSON.stringify(formWords(tag, kind, at));
};
// The language switcher's button for a language, by its name.
const button = (page, tag) => page.getByRole('button', { name: WORDS[tag].name, exact: true });
// The form's chosen options, one of each choice's.
const chosen = (page) => page.locator('main .segment[aria-current="true"]').evaluateAll((els) => els.map((e) => e.textContent.trim()));
// What a field says of itself: refused or not, the words that describe it, seen, and what the form's status said.
const says = async (page, id) => page.evaluate((field) => {
  const e = document.getElementById(field);
  const words = (e.getAttribute('aria-describedby') ?? '').split(/\s+/).filter(Boolean).map((i) => document.getElementById(i));
  return { refused: e.getAttribute('aria-invalid') === 'true', words: words.map((w) => w?.textContent.trim() ?? null).join(' '), seen: words.length > 0 && words.every((w) => w !== null && w.getBoundingClientRect().height > 0 && w.checkVisibility({ visibilityProperty: true, opacityProperty: true })), status: document.querySelector('main [role="status"]').textContent };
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
// text in light and darker in dark, the roles the pack assigns again for the dark scheme (../shared/brand/neutral/tokens.css).
// The skip link, the page's one Carbon control, is drawn only while it has focus: the focus method measures its outline
// over the header band in each scheme, and the keyboard journey below its text against its ground. A state that opened
// with the skip link focused would leave the keyboard walk nothing to reach. With colours forced, a browser may draw
// the page in its own system colours instead, which then stand as the proof: the text and ground are the system's
// CanvasText on Canvas as the engine resolves them, whichever is lighter. Firefox keeps its light system colours in
// the dark scheme (the owner's first extended run, 2026-11-30); Chromium's follow the scheme; WebKit's emulation
// leaves the page's own colours, which must then be the scheme's.
// All of it is one look, once `emulateMedia` has returned, with no clock of its own (VNG-22): a page that does not match
// then fails at once, and one slow to answer is waited for, within the test's own time. The 5 s limit this had ran out
// on a busy Mac over a page that was in its scheme all along.
const scheme = (colorScheme) => async ({ page }) => {
  await page.emulateMedia({ colorScheme });
  const { matches, color, ground, forced, system } = await page.evaluate((s) => {
    const matches = matchMedia(`(prefers-color-scheme: ${s})`).matches;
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
    return { matches, color: body.color, ground: body.backgroundColor, forced, system };
  }, colorScheme);
  if (!matches) throw new Error(`the page does not match the ${colorScheme} scheme it was given`);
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
const switching = (from, kind, at) => ({
  name: 'switch the page language',
  run: async ({ page }) => {
    const to = from === 'en-GB' ? 'zh-Hans' : 'en-GB';
    await button(page, to).click();
    return follows(await shows(page), to, kind, at);
  },
});

// Stand-ins for the worker that makes the file, each named in the states and journeys that use it, so a state holds
// still however fast the machine: one that stops at 42%, one that hands back two million bytes at once, one that does so after a second and a half, one that goes up
// 5% every 200 ms, as far as 60% until the page says ON on the channel, and one that breaks. The files themselves are checked by `npm run check:build` (scripts/check-files.mjs),
// and `make-and-save` below makes one for real. A stand-in left on a page is taken away by the next state's setup.
// The route that hands them over stays on the page, and only what it hands over changes (VNG-25): Chromium now and then
// never answers a request made just as Playwright takes a page's last route off, and the setup did that as the
// University page asked for its typeface, so the next screenshot waited for the page's faces until the test's time ran out.
const HELD = "self.onmessage = () => self.postMessage({ type: 'progress', share: 0.42 });";
const FINISHING = "self.onmessage = () => { const file = new ArrayBuffer(2_000_000); self.postMessage({ type: 'done', file }, [file]); };";
const LATE = "self.onmessage = () => setTimeout(() => { const file = new ArrayBuffer(2_000_000); self.postMessage({ type: 'done', file }, [file]); }, 1_500);";
const ON = 'vng-on';
const STEPPING = `let most = 60; const on = new BroadcastChannel('${ON}'); on.onmessage = () => { most = 95; }; self.onmessage = () => { let percent = 0; setInterval(() => { percent = Math.min(most, percent + 5); self.postMessage({ type: 'progress', share: percent / 100 }); }, 200); };`;
const BREAKING = "self.onmessage = () => { throw new Error('stand-in'); };";
const STAND_INS = new WeakMap();
const standIn = async (page, body) => {
  const routed = STAND_INS.has(page);
  STAND_INS.set(page, body);
  if (routed) return;
  await page.route('**/assets/encode.worker-*.js', (route) => {
    const now = STAND_INS.get(page);
    return now === null ? route.fallback() : route.fulfill({ contentType: 'text/javascript', body: now });
  });
};
// The page opened again with a logo that will not load for a graphic (VNG-7): the picture is made from the file's own text,
// which the page carries, so its text is broken on the way to the browser. The next state's setup opens the page anew.
const BROKEN = new Set();
const withoutLogo = async (page) => {
  BROKEN.add(page);
  await page.evaluate(() => sessionStorage.setItem('vng-no-logo', 'on'));
  await page.addInitScript(() => {
    if (sessionStorage.getItem('vng-no-logo') === null) return;
    const src = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src');
    Object.defineProperty(HTMLImageElement.prototype, 'src', { ...src, set(address) { src.set.call(this, address.startsWith('data:image/svg+xml,') ? 'data:image/svg+xml,broken' : address); } });
  });
  await page.reload();
  await page.locator('.preview-frame > p').filter({ hasText: ENGLISH.graphic['preview.noLogo'] }).waitFor({ timeout: READY_MILLISECONDS });
};
// The name each page's last saved file was given, if any.
const SAVED = new Map();
// The three parts of making a graphic: its button, whichever it is; its status line; and what the line said, in turn.
const main = (page) => page.locator('.make-controls > *');
const make = (page) => page.getByRole('button', { name: ENGLISH.graphic['make.start'], exact: true });
const told = (page) => page.locator('.make [role="status"]');
// The progress shown at least so far, whatever it passed between two looks on a slow machine.
const reaches = (page, percent) => page.waitForFunction((least) => parseInt(document.querySelector('.make .cds--progress-bar__helper-text')?.textContent ?? '', 10) >= least, percent, { timeout: 20_000 });
const listen = (page) => page.evaluate(() => {
  const line = document.querySelector('.make [role="status"]');
  window.__vngTold = [];
  new MutationObserver(() => { if (line.textContent && line.textContent !== window.__vngTold.at(-1)) window.__vngTold.push(line.textContent); }).observe(line, { subtree: true, childList: true, characterData: true });
});
// The start of the Tab order put back at the top of the page, after a state's own press moved focus (as RE in Schools').
const fromTheTop = (page) => page.evaluate(() => { document.body.tabIndex = -1; document.body.focus(); document.body.removeAttribute('tabindex'); });

// Each state opens the page with nothing remembered, the origin's store emptied, and, for a translated state, chooses
// its language on the switcher and opens the page again, so the state is the page as a reader who chose it finds it
// next time: restored before the first render, the status empty (VNG-4). Then the scheme, as above.
// An English state opens the page again only where the store held something, a choice made earlier in the same test,
// so the page it measures is the one a first visit finds; a page with no store, or none of its own, is left as it is.
const setup = (tag, colorScheme) => async ({ page }) => {
  if (STAND_INS.has(page)) {
    page.removeAllListeners('download');
    SAVED.delete(page);
    STAND_INS.set(page, null);
  }
  if (BROKEN.delete(page)) {
    await page.evaluate(() => sessionStorage.removeItem('vng-no-logo'));
    await page.reload();
  }
  const forgot = await page.evaluate(() => { try { const held = localStorage.length > 0; localStorage.clear(); return held; } catch { return false; } });
  if (forgot === true) await page.reload();
  if (tag !== 'en-GB') {
    await button(page, tag).click();
    await page.reload();
  }
  if (forgot === true || tag !== 'en-GB') await page.waitForFunction((t) => document.documentElement.lang === t && document.querySelector('h1') !== null, tag, { timeout: READY_MILLISECONDS });
  await scheme(colorScheme)({ page });
};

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

// Reviewed against src/ui/App.tsx, src/ui/graphic-form.tsx, src/ui/graphic-preview.tsx, src/ui/make-graphic.tsx,
// src/ui/problem-summary.tsx, src/ui/language-switcher.tsx and src/ui/machine-note.tsx, as `ariaSnapshot()` of the
// built page reads it, 2026-12-08: the skip link; the header band, holding a pack's logo by its text alternative, the neutral pack's none, then the
// switcher, a group named by its legend, its three buttons, each named in its own language, and its status, empty on
// opening; the main region, on a translated page the note first, a region named by its title, its link where the
// pack has an address (VNG-8, reviewed 2026-12-24); the heading and two paragraphs; the form's three steps (VNG-5, reviewed 2026-12-24), each a region
// named by its numbered heading, a field's words, value and Carbon's empty count slot, the long line's error in place of
// no help, and the status saying it; the preview's words, read in the picture's place or shown there before one is drawn; a refused
// press's summary, a region of links; the progress; the graphic's status, its one button and its box (VNG-6, reviewed
// 2026-12-24); and the footer's version line, matched by form.
// A role and its name, the whole quoted for YAML, so a name the register gives with a colon in it stays one key.
const named = (role, name, rest = '') => `'${`${role} ${JSON.stringify(name)}${rest}`.replaceAll("'", "''")}'`;
const formSnapshot = (tag, kind, at, tells) => {
  const w = WORDS[tag].form;
  const [name, line] = FILLED[kind];
  const text = (words) => `text: ${JSON.stringify(words)}`;
  const paragraph = (words) => `paragraph: ${JSON.stringify(words)}`;
  const field = (label, value) => `${named('textbox', label)}${value === '' ? '' : `: ${JSON.stringify(value)}`}`;
  const error = kind === 'long' ? TOO_LONG(tag, at) : '';
  const g = WORDS[tag].graphic;
  const step = (number, title) => [`  - ${named('region', `${number}. ${title}`)}:`, `    - ${named('heading', `${number}. ${title}`, ' [level=2]')}`];
  const choice = (label, options, help) => [`    - ${named('group', label)}:`, `      - ${text(label)}`, ...options.map((o) => `      - ${named('button', o)}`), ...(help === undefined ? [] : [`      - ${paragraph(help)}`])];
  return [
    ...step(1, w['steps.words']),
    `    - ${text(w['name.label'])}`, `    - ${field(w['name.label'], name)}`, '    - alert', `    - ${text(w[kind === 'refused' ? 'problems.noName' : 'name.help'])}`,
    `    - ${named('group', w['lines.legend'])}:`, `      - ${text(w['lines.legend'])}`, `      - ${paragraph(w['lines.help'])}`,
    `      - ${text(w.lines[0])}`, `      - ${field(w.lines[0], line)}`, '      - alert',
    `      - ${text(`${error} ${w.lines[1]}`.trim())}`, `      - ${field(w.lines[1], '')}`, '      - alert',
    `      - ${text(w.lines[2])}`, `      - ${field(w.lines[2], '')}`, '      - alert',
    error === '' ? '    - status' : `    - status: ${JSON.stringify(fill(w['problems.said'], { field: w.lines[0], problem: error }))}`,
    ...step(2, w['steps.style']), ...(isChoice(at) ? choice(w['style.label'], styleNames(tag, at)) : [`    - ${paragraph(w['style.only'])}`]),
    `    - ${paragraph(preview(tag, kind, at))}`, `    - ${paragraph(g['preview.motion'])}`,
    ...(isDrawn(kind) ? [`    - ${paragraph(g['preview.ground'])}`] : []),
    ...step(3, w['steps.output']),
    ...choice(w['output.label'], [w['output.video'], w['output.still']], w['output.help']),
    ...choice(w['size.label'], [w['size.uhd'], w['size.hd']], w['size.help']),
    ...(kind === 'refused' ? [`    - ${named('region', g['make.problems'])}:`, `      - ${named('heading', g['make.problems'], ' [level=3]')}`, '      - list:', '        - listitem:', `          - ${named('link', NO_NAME(tag))}:`, '            - /url: "#graphic-name"'] : []),
    ...(kind === 'working' ? [`    - ${text(g['make.working'])}`, `    - ${named('progressbar', g['make.working'])}`, `    - ${text(fill(g['make.share'], { percent: 42 }))}`, tells ? `    - status: ${JSON.stringify(fill(g['make.share'], { percent: 25 }))}` : '    - status'] : []),
    ...(kind === 'ready' ? [`    - status: ${JSON.stringify(READY(tag))}`, `    - ${named('link', g['make.saveVideo'])}:`, '      - /url: /^blob:/'] : [...(kind === 'working' ? [] : [kind === 'no-logo' ? `    - status: ${JSON.stringify(g['preview.noLogo'])}` : '    - status']), `    - ${named('button', mainButton(tag, kind))}`]),
    `    - ${named('checkbox', g['make.tellMe'], tells ? ' [checked]' : '')}`, `    - ${text(g['make.tellMe'])}`,
  ];
};
const snapshot = (tag, kind, at, tells = true) => {
  const w = WORDS[tag];
  const link = noteLink(tag, at);
  return [
    `- ${named('link', w.skip)}:`,
    '  - /url: "#main"',
    '- banner:',
    ...(at.logo === null ? [] : [`  - ${named('img', at.logo)}`]),
    `  - ${named('group', w.label)}:`,
    `    - text: ${JSON.stringify(w.label)}`,
    ...NAMES.map((n) => `    - ${named('button', n)}`),
    '    - status',
    '- main:',
    ...(w.note ? [`  - ${named('region', w.note[0])}:`, ...w.note.map((p) => `    - paragraph: ${JSON.stringify(p)}`), ...(link ? ['    - paragraph:', `      - ${named('link', link.words)}:`, `        - /url: ${JSON.stringify(link.href)}`] : [])] : []),
    `  - ${named('heading', w.title, ' [level=1]')}`,
    ...w.lede.map((p) => `  - paragraph: ${JSON.stringify(p)}`),
    ...formSnapshot(tag, kind, at, tells),
    '- contentinfo:',
    `  - paragraph: ${VERSION}`,
  ].join('\n');
};

// The states, each language in each scheme with the form empty or a line too long, and in English filled in, a press to
// make the graphic refused, the graphic being made (the HELD stand-in) and its file ready (FINISHING), share everything
// else.
const state = (tag, colorScheme, kind = 'empty', at = PLAIN) => ({
  name: kind === 'empty' ? stateName(tag, colorScheme, at) : `${kind}-${stateName(tag, colorScheme, at)}`,
  path: at.path,
  setup: async ({ page }) => {
    await setup(tag, colorScheme)({ page });
    if (kind === 'no-logo') await withoutLogo(page);
    if (kind === 'working') await standIn(page, HELD);
    if (kind === 'ready') {
      await standIn(page, FINISHING);
      page.on('download', (download) => SAVED.set(page, download.suggestedFilename()));
    }
    if (!['empty', 'refused'].includes(kind)) await typeInto(page, [['graphic-name', FILLED[kind][0]], ['graphic-line-1', FILLED[kind][1]]]);
    if (kind === 'other-style') {
      await page.locator('.choice-style button').last().click();
      await fromTheTop(page);
    }
    if (kind === 'no-logo') {
      await make(page).click();
      await told(page).filter({ hasText: WORDS[tag].graphic['preview.noLogo'] }).waitFor({ timeout: READY_MILLISECONDS });
      await fromTheTop(page);
    }
    if (kind === 'long') await page.locator('#graphic-line-1-error-msg').waitFor({ timeout: READY_MILLISECONDS });
    if (['refused', 'working', 'ready'].includes(kind)) {
      await make(page).click();
      await page.locator({ refused: '.notification--problem', working: '.make .cds--progress-bar__helper-text:has-text("42%")', ready: '.make a[download]' }[kind]).waitFor({ timeout: READY_MILLISECONDS });
      await fromTheTop(page);
    }
  },
  snapshot: snapshot(tag, kind, at),
  // Tab reveals the skip link over the header band, which the reduced-motion check samples; and the box that quiets the
  // progress is unticked, the page's one control with a state of its own (4.1.2), its page after it reviewed 2026-12-24.
  // Nothing on the page moves on its own (the coverage file's moving-content, absent).
  interactions: [{ name: 'reveal the skip link', run: async ({ page }) => page.keyboard.press(tabKey(page)) }, { name: 'quiet the progress', run: async ({ page }) => page.locator('#tell-progress').uncheck(), snapshot: snapshot(tag, kind, at, false) }],
  // Each block on its own: the pack keeps the first element a selector finds. The shown language's button is the
  // switcher's cue, filled and underlined, as is each choice's chosen option; a refused field's, its error and mark;   // preview's, its picture; the progress's, its bar; and a pack's logo, which must show wherever the page does.
  keeps: {
    content: ['h1', '.lede p:nth-child(1)', '.lede p:nth-child(2)', 'footer p', 'header legend', '#step-words', '#step-style', '#step-output', 'label[for="graphic-name"]', '#graphic-name', kind === 'refused' ? '#graphic-name-error-msg' : '#graphic-name-helper-text', '.field-group > legend', '#graphic-lines-help', '#graphic-line-1', '#graphic-line-3', ...(isChoice(at) ? ['.segmented.choice-style > legend'] : []), '.segmented.choice-output > legend', '.segmented.choice-output > .help', '.segmented.choice-size > legend', '.segmented.choice-size > .help', '.make-controls > *', '.make .cds--checkbox-label-text', ...(isDrawn(kind) ? ['.notes > .help:last-child'] : ['.preview-frame > p']), ...(kind === 'long' ? ['#graphic-line-1-error-msg'] : []), ...(kind === 'refused' ? ['.notification--problem h3', '.notification--problem li a'] : []), ...(kind === 'working' ? ['.make .cds--progress-bar__label', '.make .cds--progress-bar__helper-text'] : []), ...(kind === 'ready' ? ['.make-status'] : []), ...(WORDS[tag].note ? ['.notification p:nth-child(1)', '.notification p:nth-child(2)'] : []), ...(noteLink(tag, at) ? ['.notification a'] : [])],
    cues: [...(at.logo === null ? [] : ['.brand-logo']), 'header button[aria-current="true"]', ...(isChoice(at) ? ['.choice-style [aria-current="true"]'] : []), '.choice-output [aria-current="true"]', '.choice-size [aria-current="true"]', '#tell-progress', ...(isDrawn(kind) ? ['.preview-frame > canvas'] : []), ...(kind === 'working' ? ['.make .cds--progress-bar__track'] : []), ...(['long', 'refused'].includes(kind) ? ['.cds--text-input__invalid-icon'] : [])],
    functions: [skip(tag), switching(tag, kind, at)],
  },
});

// Tab from the top of the page to the button that makes the graphic.
const TO_MAKE = Array.from({ length: 13 }, () => ({ press: 'Tab' }));

export default {
  baseURL: ORIGIN,
  // The builds, one a pack, take longer than Playwright's default minute on a slow machine; the server answers once it listens.
  server: { command: `node scripts/serve-build.mjs --port ${PORT}`, url: ORIGIN, timeout: 360_000 },
  // The page's source: the credited jsx-a11y rules judge the markup it is rendered from.
  lint: ['src'],
  houseTarget: 44,
  states: [
    ...TAGS.flatMap((tag) => ['light', 'dark'].flatMap((s) => [state(tag, s), state(tag, s, 'long')])),
    ...['filled', 'refused', 'working', 'ready'].flatMap((kind) => ['light', 'dark'].map((s) => state('en-GB', s, kind))),
    ...BRANDED.flatMap((at) => ['light', 'dark'].flatMap((s) => [...['empty', 'long', 'filled', 'refused', 'working', 'ready', ...(isChoice(at) ? ['other-style'] : []), ...(at.styles[0].logo === undefined ? [] : ['no-logo'])].map((kind) => state('en-GB', s, kind, at)), ...TAGS.slice(1).map((tag) => state(tag, s, 'empty', at))])),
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
  ]).concat(BRANDED.filter(isChoice).map((at) => ({
    // Another style by keys alone (VNG-7): the styles follow the three lines, so the second is the tenth
    // control. It is chosen, and focus stays on it.
    name: `${at.id}-choose-a-style`,
    state: stateName('en-GB', 'light', at),
    steps: [...Array.from({ length: 10 }, () => ({ press: 'Tab' })), { press: 'Enter' }],
    check: async ({ page }) => (await focused(page)) === styleNames('en-GB', at)[1] && (await chosen(page))[0] === styleNames('en-GB', at)[1],
  }))).concat([
    // Making the graphic by keys alone (VNG-6), in the light scheme, since the scheme changes no key: the button is the
    // thirteenth control. Refused, focus goes to the summary, whose link puts it in the field; while the graphic is made
    // Cancel is in the button's place, and once it is ready, Save; the box after it quiets the progress.
    {
      name: 'refused-to-the-field',
      state: 'light',
      steps: [...TO_MAKE, { press: 'Enter' }, { press: 'Tab' }, { press: 'Enter' }],
      check: async ({ page }) => (await page.locator('.notification--problem').isVisible()) && (await focused(page)) === ENGLISH.form['name.label'],
    },
    {
      name: 'cancel-making',
      state: 'working-light',
      steps: [...TO_MAKE, { press: 'Enter' }],
      check: async ({ page }) => (await told(page).textContent()) === ENGLISH.graphic['make.cancelled'] && (await focused(page)) === ENGLISH.graphic['make.start'],
    },
    {
      name: 'save-the-video',
      state: 'ready-light',
      steps: [...TO_MAKE, { press: 'Enter' }],
      check: async ({ page }) => { for (let i = 0; i < 20 && !SAVED.has(page); i += 1) await page.waitForTimeout(100); return SAVED.get(page) === 'name-graphic-4k.webm'; },
    },
    {
      name: 'quiet-the-progress',
      state: 'working-light',
      steps: [...TO_MAKE, { press: 'Tab' }, { press: 'Space' }],
      check: async ({ page }) => !(await page.locator('#tell-progress').isChecked()) && (await told(page).textContent()) === '',
    },
  ]),
  journeys: [
    {
      // On each pack's page, in each language: the content read in order, the note first on a translated page, each block below the one
      // before, a choice's options side by side, then the button and box that make the graphic and the footer's version line; a pack's logo, then the switcher's legend before its three
      // buttons, in the band (1.3.2). From the top, Tab reaches the skip link, the three languages, the form's four fields,
      // its choices' four options, the button and its box in their order, the note's link after the languages where it has one, and no other control; Shift+Tab
      // goes back through them, and Tab from the last leaves the page (2.4.3).
      name: 'reading-and-focus-order',
      method: 'j-order',
      rows: ['1.3.2', '2.4.3'],
      run: async ({ page, open, record, tab }) => {
        const orders = [];
        const tabs = [];
        for (const [at, tag] of PAGES.flatMap((p) => TAGS.map((t) => [p, t]))) {
          await open(stateName(tag, 'light', at));
          const blocks = await page.locator(`main .notification p, main h1, main .lede p, ${FORM_WORDS}, footer p`).evaluateAll((els) => els.map((e) => { const r = e.getBoundingClientRect(); return { text: e.textContent.replace(/\s+/g, ' ').trim(), top: r.top, left: r.left, option: e.matches('.segment') }; }));
          const texts = blocks.map((b) => b.text);
          const descending = blocks.every((b, i) => i === 0 || b.top > blocks[i - 1].top || (b.option && blocks[i - 1].option && b.top === blocks[i - 1].top && b.left > blocks[i - 1].left));
          const band = await page.locator('header .brand-logo, header legend, header button').evaluateAll((els) => els.map((e) => (e.getAttribute('alt') ?? e.getAttribute('aria-label') ?? e.textContent).replace(/\s+/g, ' ').trim()));
          const ordered = JSON.stringify(texts.slice(0, -1)) === JSON.stringify(reading(tag, at)) && texts.length === reading(tag, at).length + 1 && VERSION.test(texts.at(-1) ?? '') && JSON.stringify(band) === JSON.stringify([...(at.logo === null ? [] : [at.logo]), WORDS[tag].label, ...NAMES]);
          orders.push({ pack: at.id, tag, ordered, descending, texts: texts.length });
          const forward = [];
          for (let i = 0; i < CONTROLS(tag, at).length; i += 1) { await tab(); forward.push(await focused(page)); }
          const back = [];
          for (let i = 1; i < CONTROLS(tag, at).length; i += 1) { await tab(true); back.push(await focused(page)); }
          const controls = await page.locator(TABBABLE).evaluateAll((els) => els.filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; }).length);
          // Tab from the last control leaves the page, so the page never takes focus round to its start, the evidence the
          // VoiceOver Tab journeys' unbound fourth press rests on until the attended run binds it (Codex's step-4 checks):
          // no script prevented the key, and the document itself lost focus, not only the button, which a blur would
          // also leave on the body. Playwright's Firefox has no browser controls to move on to, so there, as the pack's
          // `endOfPage` judges it, focus stays on the last button and never left it during the press.
          await page.locator('#tell-progress').focus();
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
            return { prevented: window.__vngTab, left: window.__vngLeft, held: a && a !== document.body ? (a.labels?.[0] ?? a).textContent.replace(/\s+/g, ' ').trim() : null, focus: document.hasFocus() };
          });
          const firefox = page.context().browser()?.browserType().name() === 'firefox';
          const out = exit.prevented === false && (firefox ? !exit.left && exit.held === CONTROLS(tag, at).at(-1) : exit.held === null && !exit.focus);
          const ok = JSON.stringify(forward) === JSON.stringify(CONTROLS(tag, at)) && JSON.stringify(back) === JSON.stringify(CONTROLS(tag, at).slice(0, -1).reverse()) && controls === CONTROLS(tag, at).length && out;
          tabs.push({ pack: at.id, tag, forward, back, controls, exit, ok });
        }
        record('1.3.2', orders.every((o) => o.ordered && o.descending), `reading order in each language, note first where translated, each block below the one before, the legend before the buttons: ${JSON.stringify(orders)}`);
        record('2.4.3', tabs.every((t) => t.ok), `Tab from the top, then Shift+Tab back, in each language, and Tab from the last option off the page: ${JSON.stringify(tabs.map(({ pack, tag, forward, back, controls, exit }) => ({ pack, tag, forward, back, controls, exit })))}; the page opens and closes no content`);
      },
    },
    ...(BRANDED.some((at) => at.logo !== null) ? [{
      // A pack's logo (VNG-2, wish VNG-2.1), at a desktop's width and at a phone's, in each scheme: read by its text
      // alternative before the switcher and never after it (1.3.2). Its drawing is held too, a failure of the gate
      // whatever row it would credit: the image loaded, its shape its file's own, at the pack's height and clear space, in
      // from the window's edge by the pack's inset, and below the layout width in line with the page's title.
      name: 'brand-logo',
      method: 'j-order',
      rows: ['1.3.2'],
      run: async ({ page, open, record, expect }) => {
        const seen = [];
        for (const at of BRANDED.filter((p) => p.logo !== null)) {
          for (const [s, width] of [['light', 1280], ['dark', 1280], ['light', 320], ['dark', 320]]) {
            await page.setViewportSize({ width, height: 800 });
            await open(stateName('en-GB', s, at));
            const logo = page.getByRole('banner').getByRole('img', { name: at.logo, exact: true });
            await expect(logo).toHaveCount(1);
            const drawn = await logo.evaluate(async (e) => {
              if (e instanceof HTMLImageElement) await e.decode().catch(() => {});
              const box = (x) => { const r = x.getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, height: r.height }; };
              const band = e.closest('header'), px = (name) => parseFloat(getComputedStyle(band).getPropertyValue(name));
              const [w, h] = e instanceof HTMLImageElement ? [e.naturalWidth, e.naturalHeight] : [e.viewBox.baseVal.width, e.viewBox.baseVal.height];
              return { logo: box(e), band: box(band), title: box(document.querySelector('h1')), switcher: box(band.querySelector('fieldset')), shape: w / h, height: px('--brand-logo-height'), clear: px('--brand-logo-clear'), inset: px('--brand-logo-inset'), first: Boolean(e.compareDocumentPosition(band.querySelector('fieldset')) & Node.DOCUMENT_POSITION_FOLLOWING) };
            });
            const where = `the ${at.id} logo at ${width} px in ${s}`;
            expect(drawn.logo.height, `${where}: its height`).toBeCloseTo(drawn.height, 0);
            expect(drawn.logo.width / drawn.logo.height, `${where}: loaded, its shape its own`).toBeCloseTo(drawn.shape, 1);
            expect(drawn.logo.top - drawn.band.top, `${where}: the space above it`).toBeGreaterThanOrEqual(drawn.clear - 0.5);
            expect(drawn.logo.left, `${where}: in from the edge`).toBeCloseTo(width === 320 ? drawn.title.left : drawn.inset, 0);
            expect(drawn.logo.right, `${where}: inside the window`).toBeLessThanOrEqual(width);
            const before = drawn.first && (drawn.switcher.left >= drawn.logo.right || drawn.switcher.top >= drawn.logo.bottom);
            seen.push({ pack: at.id, scheme: s, width, before, box: drawn.logo });
          }
        }
        record('1.3.2', seen.length > 0 && seen.every((x) => x.before), `the logo, by its text alternative, before the switcher and clear of it at both widths: ${JSON.stringify(seen)}`);
      },
    }] : []),
    {
      // The skip link by keyboard alone on each pack's page in each scheme (P06, CONF03): focus reaches it and changes nothing on its own
      // (3.2.5); only Enter moves the reader, focus and all, to the content on the same page, no change of context. The
      // skip link, once Tab draws it, is measured as drawn: inside the window, its text at 7:1 or more on its own opaque
      // ground in each scheme (1.4.6's level), a failure of the gate whatever row it would credit, as the contrast
      // method sets it aside while it is out of sight.
      name: 'skip-to-content-by-keyboard',
      method: 'keyboard',
      rows: ['2.4.3', '3.2.5', 'P06', 'CONF03'],
      run: async ({ page, open, record, tab, expect }) => {
        const runs = [];
        for (const [at, s] of PAGES.flatMap((p) => ['light', 'dark'].map((c) => [p, c]))) {
          await open(stateName('en-GB', s, at));
          const start = page.url();
          expect(new URL(start).pathname, `the ${at.id} page's own address`).toBe(at.path);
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
          expect(drawn.inside, `the focused skip link lies inside the window in ${s}, ${at.id}`).toBe(true);
          expect(drawn.opacity, `the focused skip link is drawn at full opacity in ${s}, ${at.id}`).toBe(1);
          expect(contrast, `the focused skip link's text ${drawn.color} on ${drawn.ground} in ${s}, ${at.id}`).toBeGreaterThanOrEqual(7);
          await page.waitForTimeout(1_000);
          const unchanged = page.url() === start && page.context().pages().length === pages && !(await skipped(page));
          await page.keyboard.press('Enter');
          const moved = await skipped(page);
          const same = new URL(page.url()).pathname === new URL(start).pathname && page.context().pages().length === pages;
          runs.push({ pack: at.id, scheme: s, on, contrast: Math.round(contrast * 10) / 10, unchanged, moved, same });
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
        for (const [at, tag] of PAGES.flatMap((p) => TAGS.map((t) => [p, t]))) {
          await open(stateName(tag, 'light', at));
          seen.push({ pack: at.id, own: new URL(page.url()).pathname === at.path, tag, title: (await page.title()).replace(/\s+/g, ' ').trim(), heading: (await page.locator('h1').textContent())?.replace(/\s+/g, ' ').trim() });
        }
        record('2.4.2', seen.every((x) => x.own && x.title === WORDS[x.tag].title && x.title === x.heading), `the one route's title and heading in each language: ${JSON.stringify(seen)}`);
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
      // live regions are this line, the form's status, `form-problems`' below, the graphic's, `make-and-save`'s, and Carbon's
      // four empty slots.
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
        record('4.1.3', live === ROLES().length && opening === '' && once && silent, `one visible status line, said once on the press that changed the language, focus kept, and nothing on a repeat or a restore: ${evidence}`);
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
      // any length is shown whole, clear of the next field, and its mark clear of the words, whichever way they run. Everything typed can be read, changed and taken out at any time,
      // nothing is sent or saved, and nothing typed is lost by an error or a change of language, nor asked twice (3.3.4,
      // 3.3.6). The letter is U+FFFF, which Unicode gives to none, so no machine has a typeface for it.
      name: 'form-problems',
      method: 'j-forms',
      rows: ['3.3.1', '3.3.3', '3.3.4', '3.3.6', '4.1.3'],
      run: async ({ page, open, record, tab }) => {
        await open('light');
        const w = WORDS['en-GB'].form;
        const quiet = (x) => !x.refused && x.status === '';
        // Nothing said while typing, and each problem once when its field is left.
        const heard = () => page.evaluate(() => window.__vngForm.length);
        const once = (x) => x.typing === 0 && x.leaving === (x.status === '' ? 0 : 1);
        const told = (x, label, words) => x.refused && x.seen && once(x) && x.words === words && x.status === fill(w['problems.said'], { field: label, problem: words });
        const [name, line] = ['graphic-name', 'graphic-line-1'];
        const put = async (id, text) => { const before = await heard(); await page.locator(`#${id}`).fill(''); await page.locator(`#${id}`).pressSequentially(text.slice(0, 3)); await page.locator(`#${id}`).fill(text); const typed = await heard(); await tab(); const now = await says(page, id); return { ...now, typing: typed - before, leaving: (await heard()) - typed }; };
        const values = () => page.locator('#graphic-name, #graphic-line-1').evaluateAll((els) => els.map((e) => e.value));
        await page.evaluate(() => {
          const line = document.querySelector('main [role="status"]');
          window.__vngForm = [];
          new MutationObserver(() => { if (line.textContent) window.__vngForm.push(line.textContent); }).observe(line, { subtree: true, childList: true, characterData: true });
        });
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
        const inMalay = await values();
        await button(page, 'en-GB').click();
        const back = await says(page, line);
        const kept = await values();
        await put(line, 'W'.repeat(2_000));
        const room = await page.evaluate(() => { const box = (id) => document.getElementById(id).getBoundingClientRect(); const error = document.getElementById('graphic-line-1-error-msg'); return { error: box('graphic-line-1-error-msg').height, cut: error.scrollHeight - error.clientHeight, seen: error.checkVisibility({ visibilityProperty: true, opacityProperty: true }), clear: document.querySelector('label[for="graphic-line-2"]').getBoundingClientRect().top - box('graphic-line-1-error-msg').bottom }; });
        // The mark on a refused field stands clear of the room its words are drawn in, whichever way they run.
        const mark = {};
        for (const [script, text] of Object.entries({ latin: LONG, hebrew: 'שרה לוי '.repeat(40), arabic: 'ليلى حداد '.repeat(40) })) {
          const { refused } = await put(line, text);
          mark[script] = await page.locator(`#${line}`).evaluate((e, refused) => {
            const [at, box, s] = [e.parentElement.querySelector('.cds--text-input__invalid-icon').getBoundingClientRect(), e.getBoundingClientRect(), getComputedStyle(e)];
            const [from, to] = [box.left + parseFloat(s.borderLeftWidth) + parseFloat(s.paddingLeft), box.right - parseFloat(s.borderRightWidth) - parseFloat(s.paddingRight)];
            return { refused, runs: s.direction, clear: at.width > 0 && to > from && (at.right <= from || at.left >= to) };
          }, refused);
        }
        const unmarked = Object.values(mark).every((m) => m.refused && m.clear) && mark.latin.runs === 'ltr' && mark.hebrew.runs === 'rtl' && mark.arabic.runs === 'rtl';
        const sends = await page.locator('form, [type=submit]').count();
        const words = { missing: w['problems.noName'], long: TOO_LONG('en-GB'), lacking: fill(w['problems.noLetters'], { letters: isolated('\uffff') }) };
        const identified = unmarked && quiet(pass) && told(missing, w['name.label'], words.missing) && onwards === w.lines[0] && !named.refused && told(long, w.lines[0], words.long) && after === w.lines[1] && !shortened.refused && quiet(left) && once(left) && told(lacking, w.lines[0], words.lacking) && malay.refused && malay.words === TOO_LONG('ms-MY') && malay.status === '' && back.refused && back.status === '' && room.error > 200 && room.cut <= 0 && room.seen && room.clear >= 0;
        const evidence = JSON.stringify({ pass, missing, onwards, named, long, after, shortened, left, lacking, malay, back, room, mark });
        const keeps = [inMalay, kept].every((both) => JSON.stringify(both) === JSON.stringify([NAME, LONG])) && sends === 0;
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
        const labels = await page.locator('main label:not([for="tell-progress"])').allTextContents();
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
        await look('Tab to HD', [still, uhd], hd);
        await page.keyboard.press('Space');
        await look('Tab to HD and Space', [still, hd], hd);
        for (const again of ['pointer on Transparent video', 'pointer on it again']) {
          const at = await centre(page.locator('.choice-output .segment').first());
          if (at) await pointer.tap(at[0], at[1]);
          await look(again, [video, hd], video);
        }
        // The box that quiets the progress (VNG-6): a press changes itself alone.
        await page.locator('#tell-progress').focus();
        const box = [];
        for (const want of [false, true]) {
          await page.keyboard.press('Space');
          await look(`Space on the box, ${want ? 'on' : 'off'}`, [video, hd], ENGLISH.graphic['make.tellMe']);
          box.push((await page.locator('#tell-progress').isChecked()) === want);
        }
        record('3.2.2', steps.every((x) => x.ok) && box.every(Boolean), `focus changed nothing; each press chose its option alone, and the box itself alone: ${JSON.stringify(steps)}`);
      },
    },
    {
      // A press to make the graphic while something stops it (VNG-6): nothing is made; every problem is listed in one
      // named summary, in the fields' order and by their names, with what to do, and each is shown at its field too, the
      // name's though it was never typed in (3.3.1, 3.3.3). What was typed stays (SUP05). As each is put right it leaves
      // the list, and the summary goes with the last, and is not brought back by a later problem until the next press.
      name: 'make-refused',
      method: 'j-forms',
      rows: ['3.3.1', '3.3.3', 'SUP05'],
      run: async ({ page, open, record }) => {
        await open('light');
        const { form: w, graphic: g } = WORDS['en-GB'];
        const summary = () => page.evaluate(() => { const e = document.querySelector('.notification--problem'); return e && { named: document.getElementById(e.getAttribute('aria-labelledby'))?.textContent, items: [...e.querySelectorAll('li')].map((i) => i.textContent) }; });
        await page.locator('#graphic-line-1').fill(LONG);
        await make(page).click();
        const two = await summary();
        const at = [await says(page, 'graphic-name'), await says(page, 'graphic-line-1')];
        const made = await page.locator('.make a[download], .make [role="progressbar"]').count();
        await page.locator('#graphic-name').fill(NAME);
        const one = await summary();
        const kept = await page.locator('#graphic-line-1').inputValue();
        await page.locator('#graphic-line-1').fill(ROLE);
        const none = await summary();
        await page.locator('#graphic-name').fill('');
        const later = await summary();
        // Two problems at one field, and a pasted word of 2,000 letters: each in the list, whole, and the page no wider.
        // With a second comma below, four rows are too tall by 118 px in a Mac's Arial and by 72 in Linux's Liberation Sans,
        // and three still fit; without it they were over by 22 in the one and fitted by 28 in the other (VNG-20).
        for (const [row, words] of ['ǺȚ\u0326', 'ǺȚ\u0326', 'ǺȚ\u0326', 'ǺȚ\u0326'.repeat(1_000)].entries()) await page.locator(INPUTS).nth(row).fill(words);
        await make(page).click();
        const both = (await summary())?.items ?? [];
        const width = await page.evaluate(() => { const e = document.querySelector('.notification--problem'); return { page: document.documentElement.scrollWidth - document.documentElement.clientWidth, panel: e.scrollWidth - e.clientWidth }; });
        const every = both.length === 2 && both.every((item) => item.startsWith(w.lines[2])) && both[1] === fill(w['problems.said'], { field: w.lines[2], problem: w['problems.tooTallLine'] }) && width.page <= 0 && width.panel <= 0;
        const long = fill(w['problems.said'], { field: w.lines[0], problem: TOO_LONG('en-GB') });
        const ok = two?.named === g['make.problems'] && JSON.stringify(two.items) === JSON.stringify([NO_NAME('en-GB'), long]) && at[0].refused && at[0].words === w['problems.noName'] && at[1].refused && at[1].words === TOO_LONG('en-GB') && made === 0 && JSON.stringify(one?.items) === JSON.stringify([long]) && none === null && later === null && every;
        const evidence = JSON.stringify({ two, at, made, one, none, later, both: both.map((item) => item.slice(0, 80)), width });
        record('3.3.1', ok, `a refused press lists every problem by its field, and each field says its own: ${evidence}`);
        record('3.3.3', ok, `each says what to do: ${evidence}`);
        record('SUP05', ok && kept === LONG, `what was typed stayed through the refusal (${kept === LONG}), and each problem put right left the list: ${evidence}`);
      },
    },
    {
      // Where focus goes as the graphic is made (VNG-6; 2.4.3): a refused press takes it to the summary, whose link
      // takes it to the field, the page's address unchanged; pressed again it goes to Cancel, in the button's place;
      // Cancel's press gives it back to the button; and when the file is ready it is on Save. Focus that has gone
      // elsewhere meanwhile, to the box or by a press on the page to nothing, stays there when the file is ready. By stand-ins.
      name: 'focus-while-making',
      method: 'j-order',
      rows: ['2.4.3'],
      run: async ({ page, open, record }) => {
        await open('light');
        const start = page.url();
        const seen = [];
        const look = async (step, want) => { const on = await page.evaluate(() => { const a = document.activeElement; return a === document.body ? 'nothing' : a?.matches('.notification--problem') ? 'the summary' : a?.id || a?.textContent.trim(); }); seen.push({ step, on, ok: on === want && page.url() === start }); };
        const { graphic: g } = WORDS['en-GB'];
        await make(page).focus();
        await page.keyboard.press('Enter');
        await look('refused', 'the summary');
        await page.locator('.notification--problem a').focus();
        await page.keyboard.press('Enter');
        await look('its link', 'graphic-name');
        await page.keyboard.type(NAME);
        await standIn(page, HELD);
        await make(page).focus();
        await page.keyboard.press('Enter');
        await look('making', g['make.cancel']);
        await page.keyboard.press('Enter');
        await look('cancelled', g['make.start']);
        await standIn(page, FINISHING);
        await page.keyboard.press('Enter');
        await page.locator('.make a[download]').waitFor({ timeout: READY_MILLISECONDS });
        await look('ready', g['make.saveVideo']);
        await standIn(page, LATE);
        for (const [step, leave, want] of [
          ['ready, focus on the box', () => page.locator('#tell-progress').focus(), 'tell-progress'],
          ['ready, the page pressed', () => page.locator('header').click({ position: { x: 2, y: 2 } }), 'nothing'],
        ]) {
          await page.locator('.choice-size .segment:not([aria-current="true"])').click();
          // By key, since a press by pointer gives a button focus in Chromium and not in every engine (src/ui/choice.tsx).
          await make(page).focus();
          await page.keyboard.press('Enter');
          await look('making again', g['make.cancel']);
          await leave();
          await page.locator('.make a[download]').waitFor({ timeout: READY_MILLISECONDS });
          await look(step, want);
        }
        record('2.4.3', seen.every((x) => x.ok), `focus follows the button in its place, goes to what a refused press opened and on to the field, and is never taken from elsewhere: ${JSON.stringify(seen)}`);
      },
    },
    {
      // Made and saved for real (VNG-6), an HD still by the page's own worker: the start and the outcome are each said
      // once in the status line, focus not moved to it (4.1.3), and what was typed is kept (SUP05); the file saves under
      // a name without the person's; the form changed, the file is put away and the line says so; and a worker that
      // breaks, the BREAKING stand-in, is said with what to do next.
      name: 'make-and-save',
      method: 'j-forms',
      rows: ['4.1.3', 'SUP05'],
      run: async ({ page, open, record }) => {
        await open('filled-light');
        const { graphic: g } = WORDS['en-GB'];
        await page.locator('.choice-output .segment').last().click();
        await page.locator('.choice-size .segment').last().click();
        await listen(page);
        await make(page).click();
        await page.locator('.make a[download]').waitFor({ timeout: 60_000 });
        const said = await page.evaluate(() => window.__vngTold);
        const role = await told(page).evaluate((e) => document.activeElement !== e && e.getAttribute('role'));
        const [download] = await Promise.all([page.waitForEvent('download'), main(page).click()]);
        const file = download.suggestedFilename();
        await page.locator('#graphic-line-1').fill('Lecturer');
        const changed = { said: await told(page).textContent(), saves: await page.locator('.make a[download]').count() };
        await standIn(page, BREAKING);
        await page.locator('.choice-output .segment').first().click();
        await page.locator('.choice-size .segment').first().click();
        await make(page).click();
        const failed = await told(page).filter({ hasText: g['make.failedLarge'] }).waitFor({ timeout: READY_MILLISECONDS }).then(() => true, () => false);
        const kept = await page.locator(INPUTS).evaluateAll((els) => els.map((e) => e.value));
        const ready = new RegExp(`^${fill(g['make.ready'], { file: 'name-graphic-hd\\.png', megabytes: '0\\.\\d' }).replace(/\.$/, '\\.')}$`);
        const ok = said.length === 2 && said[0] === g['make.working'] && ready.test(said[1]) && role === 'status' && changed.said === g['make.again'] && changed.saves === 0 && failed;
        const evidence = JSON.stringify({ said, file, changed, failed, kept });
        record('4.1.3', ok, `the start, the outcome, a change and a failure each said in the status line, focus not on it: ${evidence}`);
        record('SUP05', ok && file === 'name-graphic-hd.png' && JSON.stringify(kept) === JSON.stringify([NAME, 'Lecturer', '', '']), `the progress and the result reported, the file saved, and what was typed kept through a failure: ${evidence}`);
      },
    },
    {
      // The progress (VNG-6), by the STEPPING stand-in: the bar moves on its own while the line speaks at a quarter, a
      // half and three quarters alone; the box turned off by Space, it says nothing more while the bar goes on (2.2.4);
      // and Cancel, always there, stops it all (2.2.2). The bar waits at 60% until the box is off, so a slow machine can
      // neither read the line too late nor turn the box off after the three quarters it is to keep quiet (VNG-18).
      name: 'progress-quiet-and-stop',
      method: 'j-timing',
      rows: ['2.2.2', '2.2.4'],
      run: async ({ page, open, record }) => {
        await open('filled-light');
        const { graphic: g } = WORDS['en-GB'];
        const share = (percent) => fill(g['make.share'], { percent });
        await standIn(page, STEPPING);
        await listen(page);
        await make(page).click();
        await reaches(page, 60);
        const spoken = await page.evaluate(() => window.__vngTold);
        await page.locator('#tell-progress').focus();
        await page.keyboard.press('Space');
        await page.evaluate(() => { window.__vngTold = []; });
        await page.evaluate((name) => { const on = new BroadcastChannel(name); on.postMessage(''); on.close(); }, ON);
        await reaches(page, 90);
        const quiet = await page.evaluate(() => window.__vngTold);
        const cancel = page.getByRole('button', { name: g['make.cancel'], exact: true });
        const offered = await cancel.isVisible();
        await cancel.click();
        await page.waitForTimeout(1_000);
        const after = await page.evaluate(() => ({ bars: document.querySelectorAll('[role="progressbar"]').length, moving: document.getAnimations().filter((a) => a.playState === 'running').length }));
        const said = await told(page).textContent();
        record('2.2.4', JSON.stringify(spoken) === JSON.stringify([g['make.working'], share(25), share(50)]) && quiet.length === 0, `to 60% the line said ${JSON.stringify(spoken)}; with the box off, to 90%, ${JSON.stringify(quiet)}`);
        record('2.2.2', offered && after.bars === 0 && after.moving === 0 && said === g['make.cancelled'], `Cancel, offered throughout, stopped it: ${JSON.stringify({ ...after, said })}`);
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
        // The page read item by item from where VoiceOver enters it, as spoken: the heading, the two paragraphs and
        // then the footer's version line, by its product version, in the reviewed order (1.3.2), the page usable as a
        // VoiceOver reader moves through it (CONF04). The heading is heard as a heading, never as the page's title,
        // which entering the web content may speak. Ten moves passed the version line on the seed's page; the header
        // band now holds the switcher, its group, legend, three buttons and empty status (VNG-4), and the content the form,
        // some forty items (VNG-5, VNG-6), so eighty moves pass it however VoiceOver splits the band, the steps and the landmarks.
        name: 'read-page-vo',
        state: 'light',
        engines: ['webkit', 'chromium'],
        rows: ['1.3.2', 'CONF04'],
        steps: Array.from({ length: 80 }, () => ({ next: true })),
        expected: [HEADING, 'Make a name graphic for your video', 'nothing you type is uploaded', PRODUCT],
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
        // label and as a field to type in, each option and the button that makes the graphic, heard by its name, and the box
        // that quiets its progress (VNG-6), each at its own move. "edit text" is
        // VoiceOver's own word for a text field, unheard here until the attended run, whose log then confirms or corrects it.
        name: 'form-controls-vo',
        state: 'light',
        engines: ['webkit', 'chromium'],
        rows: ['4.1.2', '1.3.1'],
        steps: Array.from({ length: 13 }, () => ({ perform: 'findNextControl' })),
        expected: [...[ENGLISH.form['name.label'], 'Line 1', 'Line 2', 'Line 3'].map((label, i) => ({ phrase: `${label} edit text`, step: i + 4 })), ...['output.video', 'output.still', 'size.uhd', 'size.hd'].map((key, i) => ({ phrase: ENGLISH.form[key], step: i + 8 })), { phrase: ENGLISH.graphic['make.start'], step: 12 }, { phrase: ENGLISH.graphic['make.tellMe'], step: 13 }],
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
        expected: [{ phrase: 'Line 1 invalid', step: 5 }, `${OVER} does not fit. Shorten it`],
      },
      {
        // The preview (1.1.1), the page's one picture (VNG-6), a canvas with its words beside it, read in its place: from
        // the skip link, the heading command reaches the second step, and moving on by item speaks the style and then the
        // name and the line typed, in order. The matcher reads Unicode's isolates about them as it does punctuation.
        name: 'preview-vo',
        state: 'filled-light',
        engines: ['webkit', 'chromium'],
        rows: ['1.1.1'],
        steps: [...Array.from({ length: 3 }, () => ({ perform: 'findNextHeading' })), ...Array.from({ length: 3 }, () => ({ next: true }))],
        expected: [preview('en-GB', 'filled')],
      },
      // A pack's logo (1.1.1, wish VNG-2.1), the banner's first item: from the skip link, moving on by item speaks its
      // text alternative and that it is an image. No other English words on the page hold the name. Unheard until the
      // attended run, whose log then confirms or corrects "image".
      ...BRANDED.filter((at) => at.logo !== null).map((at) => ({
        name: `${at.id}-logo-vo`,
        state: stateName('en-GB', 'light', at),
        engines: ['webkit', 'chromium'],
        rows: ['1.1.1'],
        steps: Array.from({ length: 3 }, () => ({ next: true })),
        expected: [`${at.logo} image`],
      })),
      {
        // A refused press under VoiceOver (VNG-6; 3.3.1, 2.4.3): from the skip link to the button by its command, pressed
        // by VoiceOver's own action; what the press made it say is the summary focus went to, by its name; then, moving on
        // by item, the field to put right and what to do there.
        name: 'make-refused-vo',
        state: 'light',
        engines: ['webkit', 'chromium'],
        rows: ['3.3.1', '2.4.3'],
        steps: [...Array.from({ length: 12 }, () => ({ perform: 'findNextControl' })), { act: true }, ...Array.from({ length: 4 }, () => ({ next: true }))],
        expected: [{ phrase: ENGLISH.graphic['make.start'], step: 12 }, { phrase: ENGLISH.graphic['make.problems'], step: 13 }, NO_NAME('en-GB')],
      },
    ],
  },
  // The records the report cannot compute; each grounded in a note.
  records: {
    date: '2026-12-24',
    rows: {
      P09: { state: 'pass', note: 'the page gained the preview, the making and the saving of a graphic (VNG-6), so every state and journey ran: each of the three languages in the light and the dark scheme, the form empty and with a line too long; and in English the form filled in, a press refused, the graphic being made and its file ready; and every other brand pack\'s page (VNG-8) in the same kinds, with another style chosen and its logo not loading (VNG-7), in both schemes, and its two translations with the form empty' },
      P10: { state: 'pass', note: 'no open finding from the standard run; the switcher\'s, the form\'s and the graphic\'s VoiceOver journeys are first heard at the owner\'s attended extended run before Phase 1 closes (wish VNG-15.6)' },
    },
  },
  // The sampling, by hand through `npm run a11y:sample`: the one route, listed, so nothing is walked.
  sample: { routes: [base], maxStates: 20, engines: ['chromium'] },
};
