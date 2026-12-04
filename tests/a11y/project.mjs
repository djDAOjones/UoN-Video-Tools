// The lobby's declarations for the accessibility gate (UVT-8, UVT-11), the root's own file since the pack wrote its
// starter: the page the preview serves, the staff lobby (lobby/tools.ts), served as GitHub Pages serves it — a fresh
// build of lobby/Lobby.tsx under the system's temporary folder, at the Pages base path (scripts/serve-lobby.mjs) — the
// TSX source its lint step reads, the reviewed ARIA snapshot, what the adaptations must keep, and a journey for each
// applicable row a journey method checks. Two of its links leave the site, Route Plotter's Xerte page and the
// Creators team on Teams: the gate checks them by their attributes and never opens them; no key is pressed on a link
// before the check has found it is a tool's in the site; and the state's setup refuses, in the browser, every request
// for a host but the page's server, so whatever a check presses or clicks reaches nothing outside the machine.
// Features live in project/a11y/coverage.json, every one absent for this page, with its evidence.
/* global document, window, getComputedStyle, MutationObserver -- in the callbacks page.evaluate runs in the browser */
const PORT = 4180;
// The Pages base path, as the deploy workflow derives it from the repository's name; serve-lobby.mjs reads the same.
const base = process.env.BASE_PATH || '/UoN-Video-Tools/';

const TITLE = 'UoN Staff Video Tools';
const LEDE = 'Tools for making University of Nottingham videos, each one in your browser. Choose a tool to open it here.';
const HELP = 'Staff: ask in the Creators team on Teams (new tab)';
const TEAMS = 'https://teams.microsoft.com/l/team/19%3A14c7a4d2bf43456fa0c3c52c851fb097%40thread.tacv2/conversations?groupId=bd942b5f-5389-410c-abf2-9ba087360738&tenantId=67bda7ee-fd80-41ef-ac91-358418290a1e';
const ROUTE_PLOTTER = 'https://xerte.nottingham.ac.uk/play_56450';

// The page's blocks in reading order, reviewed against lobby/Lobby.tsx: the title, the lede, each tool's tile by its
// name, row by row across the two columns, the sharing panel by its heading, then the footer. What 1.3.2's journey
// compares.
const READING = [TITLE, LEDE, 'UoN Staff Video Finisher', 'UoN Student Video Finisher', 'Route Plotter', 'UoN Name Graphics Generator', 'Sharing with students', 'Accessibility statement', 'Help and feedback', 'Need help with a tool?', HELP];
// Everything Tab reaches, in the order it must (2.4.3): the skip link, each tool's link, the accessibility statement's
// disclosure and the help link.
const FOCUS = ['Skip to main content', 'UoN Staff Video Finisher', 'UoN Student Video Finisher', 'Route Plotter', 'UoN Name Graphics Generator', 'Accessibility statement', HELP];
// The tools in the site, each with the folder it hands off to: the Finisher's staff and student editions each in its
// own folder (UVT-10), the staff edition first, and Name Graphics.
const TOOLS = [
  { name: 'UoN Staff Video Finisher', target: 'finisher/' },
  { name: 'UoN Student Video Finisher', target: 'finisher-student/' },
  { name: 'UoN Name Graphics Generator', target: 'name-graphics/' },
];
// The links that leave the site, checked by their attributes, never opened: Route Plotter as the whole window, never
// inside Xerte's frame (UVT-11), and the help link in a new tab, as its words say.
const OUTSIDE = [
  { name: 'Route Plotter', href: ROUTE_PLOTTER, target: '_top', rel: null },
  { name: HELP, href: TEAMS, target: '_blank', rel: 'noopener' },
];
// The selector of each tool's link.
const TOOL_LINKS = 'main .tool-name a';
// Each tile's words, the line saying what the tool does and its tag saying who it is for, one selector each, so an
// adaptation that loses any one of them fails (1.4.10, 1.4.12).
const TILE_WORDS = [1, 2, 3, 4].flatMap((n) => [`main .tools > li:nth-child(${n}) .tool-text`, `main .tools > li:nth-child(${n}) .tag`]);
// The accessibility statement's paragraphs, each shown when it is open.
const STATEMENT_PARAGRAPHS = 5;
// Anything that takes input, or speaks as a status: none on this page (3.3.5, 4.1.3, SUP05).
const INPUTS = 'input, select, textarea, button, form, [contenteditable]:not([contenteditable="false"]), [role~="textbox"], [role~="searchbox"], [role~="combobox"], [role~="spinbutton"], [role~="slider"], [role~="switch"], [role~="checkbox"], [role~="radio"], [role~="listbox"], [role~="menu"], [role~="tablist"]';
const LIVE = '[role~="status"], [role~="alert"], [role~="log"], [role~="progressbar"], [role~="marquee"], [role~="timer"], [aria-live], output';

// The name of the focused element, or null when focus is on the page itself.
const focused = (page) => page.evaluate(() => (document.activeElement && document.activeElement !== document.body ? document.activeElement.textContent.trim() : null));
// A link's attributes, read where it is, by its words: where it goes, and how it opens.
const attributes = (page, name) => page.locator('a', { hasText: name }).first().evaluate((a) => ({ href: a.getAttribute('href'), target: a.getAttribute('target'), rel: a.getAttribute('rel') }));
// Whether each link that leaves the site goes where it should, opening as it should.
const outsideKept = async (page) => {
  const found = await Promise.all(OUTSIDE.map((o) => attributes(page, o.name)));
  return { found, kept: found.every((f, i) => f.href === OUTSIDE[i].href && f.target === OUTSIDE[i].target && f.rel === OUTSIDE[i].rel) };
};
// Whether the accessibility statement is open.
const statementOpen = (page) => page.locator('footer details').evaluate((d) => d.open);
// The lobby's address, a tool's whole address resolved from it (origin, path, no query or fragment), and whether the
// page is now there.
// The origin is where the pack's tools take the page to be served: the extended method tools prefix it to each
// state's path (tools/a11y-extended.mjs), and the server redirects it to the base path, an answer Playwright's
// readiness check takes.
const ORIGIN = `http://127.0.0.1:${PORT}`;
const HOME = `${ORIGIN}${base}`;
const address = (target) => new URL(target, HOME).href;
const at = (page, target) => page.url() === address(target);
const reach = (page, target) => page.waitForURL((u) => u.href === address(target), { timeout: 5_000 }).catch(() => undefined);
// The state's setup: every request for a host but the page's server is refused in the browser, a new tab's too, so no
// check reaches Route Plotter's Xerte page or Teams whatever it presses or clicks, the extended run's touch probe
// among them, which clicks the last control, the help link. Set once for each browser context.
const guarded = new WeakSet();
const localOnly = async ({ page }) => {
  const context = page.context();
  if (guarded.has(context)) return;
  guarded.add(context);
  await context.route((url) => url.origin !== ORIGIN, (route) => route.abort('blockedbyclient'));
};
// Whether every paragraph of the open statement shows whole: there, inside the viewport's width, its text not cut off
// by the paragraph itself, and unclipped by its containers, as the gate judges a kept selector.
const statementShown = (page) => page.locator('footer details p').evaluateAll((ps, count) => ps.length === count && ps.every((p) => {
  const r = p.getBoundingClientRect();
  if (!r.width || !r.height || getComputedStyle(p).visibility === 'hidden' || r.left < -1 || r.right > window.innerWidth + 1) return false;
  const own = getComputedStyle(p);
  if (/(hidden|clip)/.test(own.overflowX) && p.scrollWidth > p.clientWidth + 1) return false;
  if (/(hidden|clip)/.test(own.overflowY) && p.scrollHeight > p.clientHeight + 1) return false;
  for (let e = p.parentElement; e; e = e.parentElement) {
    const s = getComputedStyle(e);
    if (!/(hidden|clip)/.test(s.overflowX + s.overflowY)) continue;
    const q = e.getBoundingClientRect();
    if (r.left < q.left - 1 || r.right > q.right + 1 || r.top < q.top - 1 || r.bottom > q.bottom + 1) return false;
  }
  return true;
}), STATEMENT_PARAGRAPHS);
// What the adaptations must keep working: each tool's link in the site, clicked where it now lies, hands off to its
// tool's address, and Back returns to the lobby with every tool's link, so the next check starts from the lobby.
const handoff = ({ name, target }) => ({
  name: `open ${name}`,
  run: async ({ page }) => {
    const lobby = page.url();
    await Promise.all([reach(page, target), page.locator(`main a[href="${target}"]`).click()]);
    const handed = at(page, target);
    await page.goBack();
    return handed && page.url() === lobby && (await page.locator(TOOL_LINKS).count()) === 4;
  },
});

export default {
  baseURL: ORIGIN,
  server: { command: `node scripts/serve-lobby.mjs --port ${PORT}`, url: ORIGIN },
  // The page's one source: the credited jsx-a11y rules judge the markup the page is rendered from.
  lint: ['lobby'],
  houseTarget: 44,
  states: [
    {
      name: 'home',
      path: base,
      setup: localOnly,
      // Reviewed against lobby/Lobby.tsx, captured with Playwright's ariaSnapshot from serve-lobby.mjs's build at
      // 1280 × 800, 2026-12-04 (UVT-11).
      snapshot: [
        '- banner:',
        '  - link "Skip to main content":',
        '    - /url: "#main"',
        '  - img "University of Nottingham"',
        '- main:',
        `  - heading "${TITLE}" [level=1]`,
        `  - paragraph: ${LEDE}`,
        '  - list:',
        '    - listitem:',
        '      - heading "UoN Staff Video Finisher" [level=2]:',
        '        - link "UoN Staff Video Finisher":',
        '          - /url: finisher/',
        '      - paragraph: Add the University\'s approved branding to a video, level its audio, and save it the right size for where it\'s going. Nothing is uploaded.',
        '      - list:',
        '        - listitem: Staff only',
        '    - listitem:',
        '      - heading "UoN Student Video Finisher" [level=2]:',
        '        - link "UoN Student Video Finisher":',
        '          - /url: finisher-student/',
        '      - paragraph: The students\' version, for videos that students make. Use it when you make a video with students.',
        '      - list:',
        '        - listitem: Everyone',
        '    - listitem:',
        '      - heading "Route Plotter" [level=2]:',
        '        - link "Route Plotter":',
        `          - /url: ${ROUTE_PLOTTER}`,
        '      - paragraph: Draw a route over a map or picture and save it as a video.',
        '      - list:',
        '        - listitem: Everyone',
        '    - listitem:',
        '      - heading "UoN Name Graphics Generator" [level=2]:',
        '        - link "UoN Name Graphics Generator":',
        '          - /url: name-graphics/',
        '      - paragraph: Make a name caption, a lower third, to lay over your video. Nothing you type leaves your computer.',
        '      - list:',
        '        - listitem: Everyone',
        '  - region "Sharing with students":',
        '    - heading "Sharing with students" [level=2]',
        '    - paragraph: "Students have their own lobby, which lists only the tools marked Everyone. Send them this address:"',
        '    - paragraph: https://xerte.nottingham.ac.uk/play_57303',
        '- contentinfo:',
        '  - group:',
        '    - heading "Accessibility statement" [level=2]',
        '  - heading "Help and feedback" [level=2]',
        '  - heading "Need help with a tool?" [level=3]',
        '  - list:',
        '    - listitem:',
        `      - 'link "${HELP}"':`,
        `        - /url: ${TEAMS}`,
      ].join('\n'),
      // The one thing on the page that changes state: the accessibility statement's disclosure, opened, its words
      // then shown (4.1.2). Nothing moves on its own (the coverage file's moving-content, absent).
      interactions: [
        {
          name: 'open the accessibility statement',
          run: async ({ page }) => {
            await page.locator('footer summary').click();
          },
          snapshot: [
            '- contentinfo:',
            '  - group:',
            '    - heading "Accessibility statement" [level=2]',
            '    - paragraph: This statement covers this page alone, not the tools it lists.',
            '    - paragraph: We want everyone to be able to use this page, and we aim for it to meet the Web Content Accessibility Guidelines (WCAG) 2.2 at level AAA.',
            '    - paragraph: "Before this page is published, automated checks test it against those guidelines: its contrast, its use by keyboard alone, where focus goes and how it shows, its text when enlarged or spaced out, and its layout on a narrow screen. No one has yet tested it with a screen reader."',
            '    - paragraph: If something on this page does not work for you, tell us through the help link below.',
            '    - paragraph: This statement was last updated on 4 December 2026.',
          ].join('\n'),
        },
      ],
      keeps: {
        content: ['.brand-logo', 'h1', 'main .lede', ...TOOLS.map((t) => `main a[href="${t.target}"]`), `main a[href="${ROUTE_PLOTTER}"]`, ...TILE_WORDS, 'main .panel h2', 'main .panel p', '#student-lobby-address', 'footer summary', '.footer-help h2', '.footer-help h3', '.footer-contact-link'],
        cues: [],
        functions: [
          ...TOOLS.map(handoff),
          {
            name: 'the links that leave the site go where they should, as they should',
            run: async ({ page }) => (await outsideKept(page)).kept,
          },
          {
            name: 'open the accessibility statement, every paragraph shown whole, and shut it',
            run: async ({ page }) => {
              const summary = page.locator('footer summary');
              await summary.click();
              const opened = (await statementOpen(page)) && (await statementShown(page));
              await summary.click();
              return opened && !(await statementOpen(page));
            },
          },
        ],
      },
    },
  ],
  // The page's functions by real keys, at no delay and with the runner's long gap after every key (2.1.1, 2.1.3), each
  // on the control it names, focused by its selector, so a change in the order Tab takes never sends Enter to a link
  // that leaves the site; that order is the journeys' (2.4.3), which press Enter only on a tool's own link. The skip
  // link, Enter, moves focus to the main content; each tool in the site opens by Enter on its link, the check waiting
  // for the handoff to its address, so the next run starts from a settled page; and the accessibility statement
  // opens by Enter.
  keyboardFunctions: [
    {
      name: 'skip-to-main',
      state: 'home',
      steps: [{ focus: '.skip-link' }, { press: 'Enter' }],
      check: async ({ page }) => (await page.evaluate(() => document.activeElement?.id)) === 'main' && page.url().endsWith('#main'),
    },
    ...TOOLS.map(({ target }) => ({
      name: `open-${target.replace('/', '')}`,
      state: 'home',
      steps: [{ focus: `main a[href="${target}"]` }, { press: 'Enter' }],
      check: async ({ page }) => {
        await reach(page, target);
        return at(page, target);
      },
    })),
    {
      name: 'open-the-statement',
      state: 'home',
      steps: [{ focus: 'footer summary' }, { press: 'Enter' }],
      check: async ({ page }) => statementOpen(page),
    },
  ],
  journeys: [
    {
      name: 'reading-and-focus-order',
      method: 'j-order',
      rows: ['1.3.2', '2.4.3'],
      run: async ({ page, open, record, tab }) => {
        await open('home');
        // Each block's words and place: a tile by its name, the panel by its heading.
        const blocks = await page.locator('main h1, main .lede, main .tools > li, main .panel, footer summary, footer .footer-help h2, footer .footer-help h3, footer .footer-help a').evaluateAll((els) =>
          els.map((e) => {
            const named = e.matches('.tool, .panel') ? e.querySelector('h2') : e;
            const box = e.getBoundingClientRect();
            return { text: named.textContent.trim(), top: box.top, left: box.left };
          }),
        );
        const texts = blocks.map((b) => b.text);
        // Row by row: each block below the one before, or beside it in the same row, to its right.
        const ordered = blocks.every((b, i) => i === 0 || b.top > blocks[i - 1].top + 1 || (Math.abs(b.top - blocks[i - 1].top) <= 1 && b.left > blocks[i - 1].left));
        // Within each tile, its name, its line and its tags, top to bottom.
        const tiles = await page.locator('main .tools > li').evaluateAll((els) => els.every((e) => {
          const tops = ['.tool-name', '.tool-text', '.tool-foot'].map((s) => e.querySelector(s).getBoundingClientRect().top);
          return tops.every((t, i) => i === 0 || t > tops[i - 1]);
        }));
        record('1.3.2', JSON.stringify(texts) === JSON.stringify(READING) && ordered && tiles, `reading order ${JSON.stringify(texts)}, row by row across the columns: ${ordered}; within each tile, name, line and tags top to bottom: ${tiles}`);
        const reached = [];
        for (let i = 0; i < FOCUS.length; i += 1) {
          await tab();
          reached.push(await focused(page));
        }
        record('2.4.3', JSON.stringify(reached) === JSON.stringify(FOCUS), `Tab from the top reached ${JSON.stringify(reached)}; focus opens and closes nothing, the statement opening only when asked`);
      },
    },
    {
      // The lobby's one task, choosing a tool, by keyboard alone, end to end and back (P06, CONF03): focus walks the
      // page in the reviewed order (2.4.3) and changes nothing on its own (3.2.5); only Enter hands off to a tool's
      // address under the base path; Back returns to the lobby whole, checked after each tool in the site. Route
      // Plotter, on Xerte, is checked by its attributes when focused, never opened. There is no setting to change
      // (3.2.2). Enter is pressed only once focus is found on the tool's own link, so a change in the order never sends
      // it to a link that leaves the site. The lobby's task ends at the handoff: the gate's server serves the lobby alone, the tools' pages are
      // their own ledgers' gates, and scripts/deploy-workflow.test.mjs proves CI builds and gathers each tool in the
      // site into it.
      name: 'choose-a-tool-by-keyboard',
      method: 'keyboard',
      rows: ['2.4.3', '3.2.2', '3.2.5', 'P06', 'CONF03'],
      run: async ({ page, open, record, tab }) => {
        await open('home');
        const start = page.url();
        const pages = page.context().pages().length;
        const reached = [];
        let outside = null;
        for (let i = 0; i < FOCUS.length; i += 1) {
          await tab();
          reached.push(await focused(page));
          if (reached[i] === 'Route Plotter') outside = await page.evaluate(() => ({ href: document.activeElement.getAttribute('href'), target: document.activeElement.getAttribute('target') }));
        }
        await page.waitForTimeout(1_000);
        const unchanged = page.url() === start && page.context().pages().length === pages && !(await statementOpen(page));
        record('2.4.3', JSON.stringify(reached) === JSON.stringify(FOCUS), `Tab reached ${JSON.stringify(reached)}, the reviewed order`);
        record('3.2.2', (await page.locator(INPUTS).count()) === 0, 'the page has no setting or input to change');
        const handed = [];
        for (const { name, target } of TOOLS) {
          await open('home');
          for (let k = 0; k <= FOCUS.indexOf(name); k += 1) await tab();
          const on = await focused(page);
          const own = await page.evaluate((t) => document.activeElement?.getAttribute('href') === t, target);
          if (on !== name || !own) {
            handed.push({ on, to: null, back: false });
            continue;
          }
          await Promise.all([reach(page, target), page.keyboard.press('Enter')]);
          const to = page.url();
          await page.goBack();
          const back = page.url() === start && (await page.locator(TOOL_LINKS).count()) === 4;
          handed.push({ on, to, back });
        }
        const targets = handed.every((h, i) => h.on === TOOLS[i].name && h.to === address(TOOLS[i].target));
        const back = handed.every((h) => h.back);
        const plotter = outside !== null && outside.href === ROUTE_PLOTTER && outside.target === '_top';
        record('3.2.5', unchanged && targets, `focus alone changed nothing (${unchanged}); each tool in the site handed off to its address only on Enter: ${JSON.stringify(handed)}`);
        record('P06', targets && back && plotter, `each tool in the site handed off by keyboard to its address under the base path, and Back returned to the lobby whole after each: ${JSON.stringify(handed)}; Route Plotter, reached by Tab, goes to ${outside?.href} as the whole window (${outside?.target}), not opened; the tools' pages are their own gates`);
        record('CONF03', targets && back && plotter, 'the one process, choosing a tool, ran every step by keyboard to its handoff: no third-party step');
      },
    },
    {
      name: 'page-title',
      method: 'j-routes',
      rows: ['2.4.2'],
      run: async ({ page, open, record }) => {
        await open('home');
        const title = await page.title();
        const heading = (await page.locator('h1').textContent())?.trim();
        record('2.4.2', title === TITLE && title === heading, `the one route's title is "${title}", its heading "${heading}"`);
      },
    },
    {
      name: 'pointer-cancellation',
      method: 'j-pointer',
      rows: ['2.5.2'],
      run: async ({ page, open, record, pointer }) => {
        await open('home');
        const start = page.url();
        const link = page.getByRole('link', { name: TOOLS[0].name });
        const box = await link.boundingBox();
        if (!box) {
          record('2.5.2', false, 'the first tool\'s link has no box to press');
          return;
        }
        const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
        // Pressed, then moved off before release, up over the title and lede, where no link lies: abandoned, so
        // nothing happens.
        await pointer.down(x, y);
        await pointer.move(x, Math.max(1, box.y - 120));
        await pointer.up();
        await page.waitForTimeout(500);
        const abandoned = page.url() === start;
        // Pressed and released on the link: it completes on the up-event.
        await pointer.down(x, y);
        await page.waitForTimeout(300);
        const onDown = page.url() === start;
        await Promise.all([page.waitForURL((u) => u.href !== start, { timeout: 5_000 }).catch(() => undefined), pointer.up()]);
        const completed = page.url() !== start && new URL(page.url()).pathname.endsWith('/finisher/');
        record('2.5.2', abandoned && onDown && completed, `moved off before release: stayed (${abandoned}); pressed: stayed until release (${onDown}); released on the link: opened ${page.url()} (${completed})`);
      },
    },
    {
      name: 'no-input-or-status',
      method: 'j-forms',
      rows: ['3.3.5', '4.1.3', 'SUP05'],
      run: async ({ page, open, record, tab }) => {
        await open('home');
        const inputs = await page.locator(INPUTS).count();
        const live = await page.locator(LIVE).count();
        // Watch the page while focus walks it: a status message would change the DOM after load.
        await page.evaluate(() => {
          window.__lobbyChanges = 0;
          new MutationObserver((m) => { window.__lobbyChanges += m.length; }).observe(document, { subtree: true, childList: true, characterData: true, attributes: true });
        });
        for (let i = 0; i < FOCUS.length + 1; i += 1) await tab();
        await page.waitForTimeout(1_000);
        const changes = await page.evaluate(() => window.__lobbyChanges);
        const { found, kept } = await outsideKept(page);
        record('3.3.5', inputs === 0, `${inputs} input(s) or control(s) that take input, so no help is due`);
        record('4.1.3', live === 0 && changes === 0, `${live} live region(s), and ${changes} change(s) to the page after load while focus walked it: no status message`);
        record('SUP05', inputs === 0 && changes === 0 && kept, `no input to keep and no task to report: ${inputs} input(s), ${changes} change(s) after load; the links that leave the site say where they go and how they open: ${JSON.stringify(found.map((f) => f.target))}`);
      },
    },
  ],
  // The records the report cannot compute; each grounded in a note.
  records: {
    date: '2026-12-04',
    rows: {
      P09: { state: 'pass', note: 'the lobby shares no component with the tools; its first run (UVT-8) ran every state and journey, and when its third link, the Finisher\'s student edition, changed what it offers (UVT-10), the standard AAA run passed again; when the real lobby replaced the placeholder (UVT-11), the standard AAA run passed again for its one state, its statement\'s disclosure and every journey, a keyboard handoff for each tool in the site among them' },
      P10: { state: 'pass', note: 'no open finding from the standard run: the first run failed 2.5.5 and SUP03, the links 18 px high, fixed in lobby/Lobby.tsx as 44 px targets; it left the keyboard rows only a journey checks not run, and the journeys here were written; all retested and passing (UVT-8); on the real lobby (UVT-11) the first runs failed 2.4.7, 2.4.13 and forced colours on the tools\' links, their ring drawn round the tile, 2.5.3 on the statement\'s summary, unnamed, and 1.4.8 on paragraphs 16 px apart, and could not measure the logo, an image, nor the tiles\' arrow glyphs: fixed in lobby/ as each link\'s own ring, a heading in the summary, paragraphs 1.5 lines apart and the logo and arrows drawn inline, all retested and passing; the extended run\'s, the VoiceOver journeys and the touch probe on links, are UVT-9\'s (UVT-8.4, UVT-8.5)' },
    },
  },
  // The sampling, by hand through `npm run a11y:sample`: the one route, listed, so nothing is walked; the links lead
  // out of the lobby to the tools' pages, which the lobby's server does not serve, or to other sites.
  sample: { routes: [base], maxStates: 5, engines: ['chromium'] },
};
