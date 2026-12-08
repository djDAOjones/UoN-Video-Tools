// Name Graphics' declarations for the accessibility gate (VNG-15), its own file since the pack wrote its starter
// (VNG-14), after the root's for the lobby (UVT-8): the seed's one page, served as GitHub Pages serves the preview — a
// fresh build of src/root.tsx held in memory, its temporary folder removed, at the Pages base path
// (scripts/serve-build.mjs) — in two states, the light scheme and the dark, each scanned whole; the TSX source its lint
// step reads; the reviewed ARIA snapshot; what the adaptations must keep; a journey for each applicable row a journey
// method checks; and, for the attended extended run alone, the VoiceOver journeys. Features live in
// project/a11y/coverage.json, every one absent for this page, with its evidence.
import { readFileSync } from 'node:fs';

/* global document, window, matchMedia, getComputedStyle, MutationObserver -- in the callbacks page.evaluate runs in the browser */
const PORT = 4181;
// The Pages base path, as the deploy workflow derives it from the repository's name; serve-build.mjs reads the same.
const base = process.env.BASE_PATH || '/UoN-Video-Tools/name-graphics/';
// The origin is where the pack's tools take the page to be served: the extended method tools prefix it to each
// state's path (tools/a11y-extended.mjs), and the server redirects it to the base path, an answer Playwright's
// readiness check takes.
const ORIGIN = `http://127.0.0.1:${PORT}`;

// The page's text in reading order, reviewed against src/ui/App.tsx: what 1.3.2's journey compares. The version line
// is the build's id, `v<version>+<date>.<commit>` (src/core/version-line.ts, vite.config.ts), so it is matched by form.
const READING = [
  'Video Name Graphics',
  'Make a name graphic for your video: your name, and up to three lines beneath it if you want them, such as your role. Save it as a transparent video to lay over your footage in Clipchamp, or as a still picture.',
  'The graphic is made on your device, and nothing you type is uploaded.',
  'This preview cannot make a graphic yet.',
];
const VERSION = /^v\d+\.\d+\.\d+\+\d{8}\.(?:[0-9a-f]+|nogit)$/;
// What VoiceOver must say, as the report matches whole words in order: the heading as a heading, its role first as
// VoiceOver speaks it in both engines (the owner's second run, 2026-11-30: speech/01-read-page-vo-webkit.json step 2,
// 02-heading-vo-webkit.json and 05-skip-link-vo-webkit.json step 1, 07-heading-vo-chromium.json step 1), and the
// version line's product part, `v` and package.json's version, the part that stays from build to build.
const HEADING = `heading level 1 ${READING[0]}`;
const PRODUCT = `v${JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8')).version}`;
// The page's one control, which Tab must reach first and alone (2.4.3): Carbon's skip link to the content.
const SKIP = 'Skip to main content';
// Anything that takes input, or speaks as a status: none on this page (3.3.5, 4.1.3, SUP05).
const INPUTS = 'input, select, textarea, button, form, [contenteditable]:not([contenteditable="false"]), [role~="textbox"], [role~="searchbox"], [role~="combobox"], [role~="spinbutton"], [role~="slider"], [role~="switch"], [role~="checkbox"], [role~="radio"], [role~="listbox"], [role~="menu"], [role~="tablist"]';
const LIVE = '[role~="status"], [role~="alert"], [role~="log"], [role~="progressbar"], [role~="marquee"], [role~="timer"], [aria-live], output';

// The name of the focused element, or null when focus is on the page itself.
const focused = (page) => page.evaluate(() => (document.activeElement && document.activeElement !== document.body ? document.activeElement.textContent.trim() : null));
// Whether the skip link has done its work: the content is the page's target, at the address's fragment, and holds
// focus, so the next Tab goes on from the content (src/ui/App.tsx gives main tabindex -1).
const skipped = (page) => page.evaluate(() => window.location.hash === '#main' && document.querySelector('main#main:target') !== null && document.activeElement === document.querySelector('main#main'));
// Tab as the pack's helpers send it (tests/a11y/helpers.ts, tabKey): Option+Tab in WebKit on macOS, which reaches
// every control there; Tab elsewhere. Declarations cannot import the helpers, which import this file.
const tabKey = (page, back = false) => `${page.context().browser()?.browserType().name() === 'webkit' && process.platform === 'darwin' ? 'Alt+' : ''}${back ? 'Shift+' : ''}Tab`;
// The controls in the Tab order, by the pack's walk's own selector and, below, its filter (a box, not hidden): the skip
// link alone.
const TABBABLE = 'a[href], button:not([disabled]), input:not([type=hidden]):not([disabled]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])';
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
  await page.waitForFunction((s) => matchMedia(`(prefers-color-scheme: ${s})`).matches, colorScheme, { timeout: 5_000 });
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

// The page's one function, kept under the adaptations: the skip link, reached by Tab and followed by Enter, takes
// the reader to the content.
const skip = {
  name: 'skip to the content',
  run: async ({ page }) => {
    await page.keyboard.press(tabKey(page));
    if ((await focused(page)) !== SKIP) return false;
    await page.keyboard.press('Enter');
    return skipped(page);
  },
};

// Reviewed against src/ui/App.tsx, as `ariaSnapshot()` of the built page reads it, 2026-11-30: the skip link, the
// header band (an empty banner, the neutral pack has no logo), the main region's heading and three paragraphs, and the
// footer's version line, matched by form.
const SNAPSHOT = [
  '- link "Skip to main content":',
  '  - /url: "#main"',
  '- banner',
  '- main:',
  '  - heading "Video Name Graphics" [level=1]',
  ...READING.slice(1).map((p) => `  - paragraph: ${JSON.stringify(p)}`),
  '- contentinfo:',
  `  - paragraph: ${VERSION}`,
].join('\n');

// The two states share everything but the scheme.
const state = (name) => ({
  name,
  path: base,
  setup: scheme(name),
  snapshot: SNAPSHOT,
  // The one interaction: Tab reveals the skip link over the header band, which the reduced-motion check samples.
  // Nothing on the page moves on its own (the coverage file's moving-content, absent).
  interactions: [{ name: 'reveal the skip link', run: async ({ page }) => page.keyboard.press(tabKey(page)) }],
  // Each block on its own: the pack keeps the first element a selector finds.
  keeps: { content: ['h1', '.lede p:nth-child(1)', '.lede p:nth-child(2)', '.lede p:nth-child(3)', 'footer p'], cues: [], functions: [skip] },
});

export default {
  baseURL: ORIGIN,
  // The build takes longer than Playwright's default minute on a slow machine; the server answers once it listens.
  server: { command: `node scripts/serve-build.mjs --port ${PORT}`, url: ORIGIN, timeout: 180_000 },
  // The page's source: the credited jsx-a11y rules judge the markup it is rendered from.
  lint: ['src'],
  houseTarget: 44,
  states: [state('light'), state('dark')],
  // The page's function by real keys from the top of the page, in each scheme — Tab to the skip link, then Enter — at
  // no delay and with the runner's long gap after every key (2.1.1, 2.1.3).
  keyboardFunctions: ['light', 'dark'].map((s) => ({
    name: `skip-to-content-${s}`,
    state: s,
    steps: [{ press: 'Tab' }, { press: 'Enter' }],
    check: async ({ page }) => skipped(page),
  })),
  journeys: [
    {
      name: 'reading-and-focus-order',
      method: 'j-order',
      rows: ['1.3.2', '2.4.3'],
      run: async ({ page, open, record, tab }) => {
        await open('light');
        const blocks = await page.locator('main h1, main p, footer p').evaluateAll((els) => els.map((e) => ({ text: e.textContent.trim(), top: e.getBoundingClientRect().top })));
        const texts = blocks.map((b) => b.text);
        const descending = blocks.every((b, i) => i === 0 || b.top > blocks[i - 1].top);
        const ordered = JSON.stringify(texts.slice(0, -1)) === JSON.stringify(READING) && texts.length === READING.length + 1 && VERSION.test(texts.at(-1) ?? '');
        record('1.3.2', ordered && descending, `reading order ${JSON.stringify(texts)}, each block below the one before: ${descending}`);
        await tab();
        const first = await focused(page);
        // The end of the page is the pack's walk's to find (keyboard.spec.ts), engine by engine; here, the order.
        const controls = await page.locator(TABBABLE).evaluateAll((els) => els.filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; }).length);
        record('2.4.3', first === SKIP && controls === 1, `Tab from the top reached ${JSON.stringify(first)}, the one control of ${controls} in the Tab order; the page opens and closes no content`);
      },
    },
    {
      // The page's one task, skipping to the content, by keyboard alone in each scheme (P06, CONF03): focus reaches
      // the skip link and changes nothing on its own (3.2.5); only Enter moves the reader, focus and all, to the content
      // on the same page, no change of context. There is no setting to change (3.2.2). The skip link, once Tab draws
      // it, is measured as drawn: inside the window, its text at 7:1 or more on its own opaque ground in each scheme
      // (1.4.6's level), a failure of the gate whatever row it would credit, as the contrast method sets it aside
      // while it is out of sight.
      name: 'skip-to-content-by-keyboard',
      method: 'keyboard',
      rows: ['2.4.3', '3.2.2', '3.2.5', 'P06', 'CONF03'],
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
        record('3.2.2', (await page.locator(INPUTS).count()) === 0, 'the page has no setting or input to change');
        record('3.2.5', reached && done, `focus alone changed nothing; Enter on the skip link moved focus to the content on the same page, no new page or window: ${JSON.stringify(runs)}`);
        record('P06', reached && done, `the skip link, by keyboard, took the reader and focus to the content in each scheme: ${JSON.stringify(runs)}`);
        record('CONF03', reached && done, 'the one process, skipping to the content, ran every step by keyboard: no third-party step');
      },
    },
    {
      name: 'page-title',
      method: 'j-routes',
      rows: ['2.4.2'],
      run: async ({ page, open, record }) => {
        await open('light');
        const title = await page.title();
        const heading = (await page.locator('h1').textContent())?.trim();
        record('2.4.2', title === 'Video Name Graphics' && title === heading, `the one route's title is "${title}", its heading "${heading}"`);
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
        await page.waitForTimeout(300);
        const onDown = page.url() === start;
        await pointer.up();
        await page.waitForTimeout(300);
        const completed = await skipped(page);
        record('2.5.2', abandoned && onDown && completed, `moved off before release: stayed (${abandoned}); pressed: stayed until release (${onDown}); released on the link: at the content (${completed})`);
      },
    },
    {
      name: 'no-input-or-status',
      method: 'j-forms',
      rows: ['3.3.5', '4.1.3', 'SUP05'],
      run: async ({ page, open, record, tab }) => {
        await open('light');
        const inputs = await page.locator(INPUTS).count();
        const live = await page.locator(LIVE).count();
        // Watch the page while focus walks it: a status message would change the DOM after load.
        await page.evaluate(() => {
          window.__vngChanges = 0;
          new MutationObserver((m) => { window.__vngChanges += m.length; }).observe(document, { subtree: true, childList: true, characterData: true, attributes: true });
        });
        for (let i = 0; i < 2; i += 1) await tab();
        await page.waitForTimeout(1_000);
        const changes = await page.evaluate(() => window.__vngChanges);
        record('3.3.5', inputs === 0, `${inputs} input(s) or control(s) that take input, so no help is due`);
        record('4.1.3', live === 0 && changes === 0, `${live} live region(s), and ${changes} change(s) to the page after load while focus walked it: no status message`);
        record('SUP05', inputs === 0 && changes === 0, `no input to keep and no task to report: ${inputs} input(s), ${changes} change(s) after load`);
      },
    },
  ],
  // Extended depth, read by `npm run a11y:extended` alone, never by the gate: the VoiceOver journeys of the owner's
  // attended session (docs/extended.md), each declared in WebKit and Chromium, from the light state, since the scheme
  // changes nothing VoiceOver says. Each claims only rows the coverage file holds applicable: 2.4.1 is not, for one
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
        // which entering the web content may speak. Ten moves pass the version line however VoiceOver splits the
        // header band and the landmarks.
        name: 'read-page-vo',
        state: 'light',
        engines: ['webkit', 'chromium'],
        rows: ['1.3.2', 'CONF04'],
        steps: Array.from({ length: 10 }, () => ({ next: true })),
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
        // VoiceOver passes over the header band's banner, empty while the neutral pack has no logo, so nothing in it is
        // lost: the first live reading, speech/03-landmarks-vo-webkit.json of 2026-11-30, heard the first move speak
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
    ],
  },
  // The records the report cannot compute; each grounded in a note.
  records: {
    date: '2026-11-30',
    rows: {
      P09: { state: 'pass', note: 'this was the page\'s first run, so every state and journey ran: the light and the dark scheme' },
      P10: { state: 'pass', note: 'no open finding from the standard run; the extended run is at Phase 13\'s close with the owner attending (VNG-15)' },
    },
  },
  // The sampling, by hand through `npm run a11y:sample`: the one route, listed, so nothing is walked.
  sample: { routes: [base], maxStates: 5, engines: ['chromium'] },
};
