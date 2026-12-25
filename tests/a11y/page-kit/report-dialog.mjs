// Problem report's declarations (UVT-42), which page-kit.mjs joins to its own: shared/gallery/parts/report-dialog.tsx,
// closed, with the button that opens it, and open. The open states hold the report and nothing else, as the dialog's do
// (dialog.mjs says why). No email app is asked to open and no clipboard is written: each is replaced, after the page has
// drawn, by one that keeps what it was handed and answers as the check says.
/* global document, window, navigator, DOMException, Event, HTMLAnchorElement, MutationObserver -- in the callbacks page.evaluate runs in the browser */
const TITLE = 'Report a problem';
const INTRO = 'Nothing goes until you send it yourself. You will see all of it first.';
const LABEL = 'Your message';
const FIX_FIRST = 'There is one thing to put right';
const WRITE_FIRST = 'Write a message, then choose again.';
const WHAT_SENT = 'What goes with it';
const WHAT_DETAIL = 'These details help to find a problem. They never hold a word you typed in the example.';
const ONLY_IN_COPY = 'There is no room for these in the email, so they go only in a copy:';
const EMAIL = 'Open your email app';
const COPY = 'Copy the report';
const CLOSE = 'Close';
const OPENED = 'Your email app should have opened with the report in it. If it did not, copy the report instead.';
const OPENED_SHORT = 'Your email app should have opened with the report in it, but for some details that had no room. A copy holds them all.';
const TOO_LONG = 'Your message is too long for your email app. Copy the report, and paste it into an email to help@example.org.';
const NO_ROOM = 'These details are too long for your email app. Copy the report, and paste it into an email to help@example.org.';
const COPIED = 'Copied. Paste it into an email to help@example.org.';
const NOT_COPIED = 'It could not be copied. Open “What goes with it”, select the details, and copy them by hand.';
const HEADING = 'What went wrong:';
const FACTS = (gathered) => ['Tool: the example, 1.0', `Gathered: ${gathered}`, 'Browser: Chrome 140 on macOS', 'Page language: en-GB', 'Got as far as: the words'];
const ERRORS = [HEADING, 'Error (main): TypeError at example.js:12:34', 'Error (worker): RangeError at an unknown place'];
const DETAILS = (gathered) => [...FACTS(gathered), ...ERRORS];

// A message with room beside it for every detail, one that takes the errors' room, and one with no room of its own.
const SHORT = 'The words are cut.';
const FULLER = Array(6).fill(SHORT).join(' ');
const LONG = Array(40).fill(SHORT).join(' ');

const OPENER = '#report-opener';
const DIALOG = 'dialog.dialog';
const FIELD = `${DIALOG} textarea`;
const PROBLEM = '.report-problem';
const PANEL = '.report-details > .disclosure';
const SUMMARY = `${PANEL} > summary`;
const STATUS = '.report-status';
const button = (name) => `.dialog-actions button:text-is("${name}")`;

// The stand-ins: the links followed, and the copies asked for, each answered by the check or at once by `answer`.
const standIn = (page, answer) => page.evaluate((how) => {
  window.__links = [];
  HTMLAnchorElement.prototype.click = function click() { window.__links.push(this.href); };
  window.__copies = [];
  navigator.clipboard.writeText = (text) => new Promise((resolve, reject) => {
    const copy = { text, resolve, reject: () => reject(new DOMException('the words are cut', 'NotAllowedError')) };
    window.__copies.push(copy);
    if (how === 'copied') resolve();
    if (how === 'refused') copy.reject();
  });
}, answer);
const links = (page) => page.evaluate(() => window.__links);
const copies = (page) => page.evaluate(() => window.__copies.map(({ text }) => text));
const bodyOf = (link) => decodeURIComponent(link.split('&body=')[1]);
// What an email or a copy holds of a message and its details.
const text = (message, lines) => `${message}\n\n--- Details from the app ---\n${lines.join('\n')}\n`;
const inEmail = (body) => body.replaceAll('\n', '\r\n');

// What the open report shows: focus, its field and what describes it, its details, and what was said.
const look = (page) => page.evaluate(([dialog, field, problem, panel, status, opener]) => {
  const at = (selector) => document.querySelector(selector);
  const on = document.activeElement;
  const box = at(field);
  const words = document.getElementById(box?.getAttribute('aria-describedby') ?? '');
  return {
    open: at(dialog)?.matches(':modal') ?? false,
    on: on === box ? 'field' : on === at(problem) ? 'problem' : on === at(opener) ? 'opener' : on === document.body ? 'page' : on.textContent.trim(),
    value: box?.value ?? null,
    refused: box?.getAttribute('aria-invalid') === 'true',
    words: words?.textContent ?? null,
    problem: at(problem)?.textContent ?? null,
    lists: [...document.querySelectorAll(`${panel} pre`)].map((list) => list.textContent.split('\n')),
    said: at(status)?.textContent ?? null,
  };
}, [DIALOG, FIELD, PROBLEM, PANEL, STATUS, OPENER]);
const waitToSay = (page, words) => page.waitForFunction(([selector, text]) => document.querySelector(selector)?.textContent === text, [STATUS, words], { timeout: 5000 });
// Two frames, by when a late answer would have been drawn.
const settled = (page) => page.evaluate(async () => {
  for (let i = 0; i < 2; i += 1) await new Promise((resolve) => { window.requestAnimationFrame(resolve); });
});

// The snapshot of a report, by what is in it.
const quoted = (text) => (/[:"]/.test(text) ? JSON.stringify(text) : text);
const report = ({ typed = '', refused = false, field = true, email = true, details = null, says = '' }, indent = '') => [
  `- dialog "${TITLE}":`,
  `  - heading "${TITLE}" [level=LEVEL]`,
  `  - paragraph: ${INTRO}`,
  ...(refused ? [`  - region "${FIX_FIRST}":`, `    - heading "${FIX_FIRST}" [level=BELOW]`, '    - list:', '      - listitem:', `        - link "${WRITE_FIRST}":`, '          - /url: /#.+-message/'] : []),
  ...(field ? [`  - text: ${LABEL}`, `  - textbox "${LABEL}"${typed && `: ${quoted(typed)}`}`, ...(refused ? [`  - text: ${WRITE_FIRST}`] : [])] : []),
  '  - group:',
  `    - heading "${WHAT_SENT}" [level=BELOW]`,
  ...(details ? [`    - paragraph: ${WHAT_DETAIL}`, `    - text: ${quoted(details[0].join(' '))}`, ...(details[1] ? [`    - paragraph: ${quoted(ONLY_IN_COPY)}`, `    - text: ${quoted(details[1].join(' '))}`] : [])] : []),
  `  - status${says && `: ${quoted(says)}`}`,
  ...[...(email ? [EMAIL] : []), COPY, CLOSE].map((name) => `  - button "${name}"`),
].map((line) => `${indent}${line}`).join('\n').replaceAll('LEVEL', '3').replaceAll('BELOW', '4');
const closedPage = `- main:
  - heading "Problem report" [level=1]
  - button "${TITLE}"`;
const alone = (what) => `- main:
  - heading "Problem report" [level=1]
${report(what, '  ')}`;

// What each open state is brought to before it is measured, and proved to be.
const bring = (answer, steps, isRight) => async (page) => {
  await page.locator('.dialog-title').waitFor();
  await standIn(page, answer);
  await steps(page);
  const shown = await look(page);
  if (!shown.open || !isRight(shown)) throw new Error(`the report is not as this state has it: ${JSON.stringify(shown)}`);
  // Where focus begins in it, so the gate's walk by Tab counts every control from the first.
  await page.locator('.dialog-title').evaluate((heading) => heading.focus());
};
const press = (name) => ({ page }) => page.locator(button(name)).click();

const COMMON = ['.dialog-title', `${DIALOG} > p`, SUMMARY, button(CLOSE)];
const FIELDS = [`${DIALOG} label`, FIELD];
const toggles = {
  name: 'open or close what goes with it, its words shown only while it is open',
  run: async ({ page }) => {
    const isShown = () => page.locator(`${PANEL} pre`).first().isVisible();
    const before = await isShown();
    await page.locator(SUMMARY).click();
    const between = await isShown();
    await page.locator(SUMMARY).click();
    return before !== between && (await isShown()) === before;
  },
};
const closes = {
  name: 'close it by its button',
  run: async ({ page }) => {
    await page.locator(button(CLOSE)).click();
    return (await page.locator(DIALOG).count()) === 0;
  },
};

export const reportDialog = ({ path, setup, tabKey, focused, same }) => ({
  states: [
    {
      name: 'page-kit-report-dialog',
      path: path('report-dialog'),
      setup: setup('light'),
      snapshot: closedPage,
      keeps: { content: ['h1', OPENER], functions: [] },
      interactions: [{ name: 'open it', run: ({ page }) => page.locator(OPENER).click(), snapshot: report({}) }],
      dialogs: [{ name: 'the problem report', opener: OPENER, dialog: DIALOG }],
    },
    {
      name: 'page-kit-report-dialog-open',
      path: path('report-dialog', '&open'),
      setup: setup('light', bring('copied', (page) => page.locator(FIELD).fill(SHORT), ({ value, refused, lists, said }) => value === SHORT && !refused && same(lists, [DETAILS(1)]) && said === '')),
      snapshot: alone({ typed: SHORT }),
      keeps: { content: [...COMMON, ...FIELDS, button(EMAIL), button(COPY)], functions: [toggles, closes] },
      interactions: [
        { name: 'open the email app', run: press(EMAIL), snapshot: alone({ typed: SHORT, says: OPENED }) },
        { name: 'copy it', run: press(COPY), snapshot: alone({ typed: SHORT, says: COPIED }) },
      ],
    },
    {
      name: 'page-kit-report-dialog-refused',
      path: path('report-dialog', '&open'),
      setup: setup('dark', bring('copied', (page) => page.locator(button(COPY)).click(), ({ on, refused, words, said }) => on === 'problem' && refused && words === WRITE_FIRST && said === '')),
      snapshot: alone({ refused: true }),
      keeps: { content: [...COMMON, ...FIELDS, PROBLEM, `${PROBLEM} a`, button(EMAIL), button(COPY)], functions: [closes] },
      interactions: [{ name: 'write a message', run: ({ page }) => page.locator(FIELD).fill(SHORT), snapshot: alone({ typed: SHORT }) }],
    },
    {
      name: 'page-kit-report-dialog-details',
      path: path('report-dialog', '&open'),
      setup: setup('light', bring('copied', async (page) => {
        await page.locator(FIELD).fill(FULLER);
        await page.locator(SUMMARY).click();
      }, ({ lists }) => same(lists, [FACTS(1), ERRORS]))),
      snapshot: alone({ typed: FULLER, details: [FACTS(1), ERRORS] }),
      keeps: { content: [...COMMON, ...FIELDS, `${PANEL} pre`, button(EMAIL), button(COPY)], functions: [toggles, closes] },
      interactions: [{ name: 'open the email app', run: press(EMAIL), snapshot: alone({ typed: FULLER, details: [FACTS(1), ERRORS], says: OPENED_SHORT }) }],
    },
    {
      name: 'page-kit-report-dialog-too-long',
      path: path('report-dialog', '&open'),
      setup: setup('dark', bring('copied', async (page) => {
        await page.locator(FIELD).fill(LONG);
        await page.locator(button(EMAIL)).click();
      }, ({ lists, said }) => same(lists, [DETAILS(1)]) && said === TOO_LONG)),
      snapshot: alone({ typed: LONG, says: TOO_LONG }),
      keeps: { content: [...COMMON, ...FIELDS, STATUS, button(EMAIL), button(COPY)], functions: [closes] },
      interactions: [{ name: 'write less', run: ({ page }) => page.locator(FIELD).fill(SHORT), snapshot: alone({ typed: SHORT }) }],
    },
    {
      name: 'page-kit-report-dialog-no-message',
      path: path('report-dialog', '&open&details-alone'),
      setup: setup('dark', bring('copied', (page) => page.locator(button(EMAIL)).click(), ({ value, said }) => value === null && said === OPENED)),
      snapshot: alone({ field: false, says: OPENED }),
      keeps: { content: [...COMMON, STATUS, button(EMAIL), button(COPY)], functions: [toggles, closes] },
      interactions: [{ name: 'copy it', run: press(COPY), snapshot: alone({ field: false, says: COPIED }) }],
    },
    {
      name: 'page-kit-report-dialog-no-address',
      path: path('report-dialog', '&open&copy-alone'),
      setup: setup('light', bring('refused', async (page) => {
        await page.locator(FIELD).fill(SHORT);
        await page.locator(button(COPY)).click();
        await waitToSay(page, NOT_COPIED);
      }, ({ lists, said }) => same(lists, [DETAILS(1)]) && said === NOT_COPIED)),
      snapshot: alone({ typed: SHORT, email: false, says: NOT_COPIED }),
      keeps: { content: [...COMMON, ...FIELDS, STATUS, button(COPY)], functions: [toggles, closes] },
      interactions: [{ name: 'open what goes with it', run: ({ page }) => page.locator(SUMMARY).click(), snapshot: alone({ typed: SHORT, email: false, details: [DETAILS(1)], says: NOT_COPIED }) }],
    },
  ],
  keyboardFunctions: [
    {
      name: 'page-kit-report-dialog-send',
      state: 'page-kit-report-dialog-open',
      steps: [{ focus: FIELD }, { press: 'Tab' }, { press: 'Enter' }, { press: 'Tab' }, { press: 'Enter' }],
      check: async ({ page }) => {
        const { lists, said } = await look(page);
        return (await page.locator(`${PANEL} pre`).isVisible()) && same(lists, [DETAILS(1)]) && said === OPENED && (await links(page)).length === 1;
      },
    },
    {
      name: 'page-kit-report-dialog-put-right',
      state: 'page-kit-report-dialog-refused',
      steps: [{ focus: `${PROBLEM} a` }, { press: 'Enter' }, { type: SHORT }],
      check: async ({ page }) => {
        const { on, value, refused, problem } = await look(page);
        return on === 'field' && value === SHORT && !refused && problem === null;
      },
    },
  ],
  journeys: [
    {
      // An empty message, or one of spaces, sends nothing by either button: each press gives focus to a summary, which
      // links to the field, the page's address as it was; the field says what is wrong and is described by it (3.3.1,
      // 3.3.3), and both go once there is a message.
      name: 'page-kit-report-dialog-empty',
      method: 'j-forms',
      rows: ['1.3.5', '3.3.1', '3.3.2', '3.3.3'],
      run: async ({ page, open, record }) => {
        await open('page-kit-report-dialog');
        await standIn(page, 'copied');
        const address = page.url();
        await page.locator(OPENER).click();
        const opened = { ...(await look(page)), label: await page.locator(FIELD).evaluate((e) => e.labels[0].textContent), purpose: await page.locator(FIELD).evaluate((e) => e.autocomplete) };
        await page.locator(button(EMAIL)).click();
        const byEmail = await look(page);
        await page.locator(FIELD).fill('  ');
        await page.locator(button(COPY)).click();
        const byCopy = await look(page);
        await page.keyboard.press(tabKey(page));
        const onLink = await focused(page);
        await page.keyboard.press('Enter');
        const led = await look(page);
        await page.keyboard.type(SHORT);
        const right = await look(page);
        const handed = [await links(page), await copies(page)];
        const evidence = JSON.stringify({ opened, byEmail, byCopy, onLink, led, right, handed, address: [address, page.url()] });
        const told = [byEmail, byCopy].every((at) => at.on === 'problem' && at.problem === `${FIX_FIRST}${WRITE_FIRST}` && at.refused && at.words === WRITE_FIRST && at.said === '');
        record('1.3.5', opened.purpose === 'off', `the field asks nothing about the person using the page: ${evidence}`);
        record('3.3.1', !opened.refused && told && !right.refused && right.words === null && right.problem === null, `the summary has focus and the field says what is wrong, until there is a message: ${evidence}`);
        record('3.3.2', opened.label === LABEL, `the field has its visible label: ${evidence}`);
        record('3.3.3', told && onLink === WRITE_FIRST && led.on === 'field' && page.url() === address && same(handed, [[], []]), `the summary says what to do and leads to the field, and nothing is sent: ${evidence}`);
      },
    },
    {
      // What is shown is what goes: the email holds the message and the details shown for it, whole or cut as the message
      // grows, and a copy holds them all. The details are gathered once at each opening, not again as the message is typed. The
      // message is kept when the report is closed, by Escape too, and what was said of it is not.
      name: 'page-kit-report-dialog-reviewed',
      method: 'j-forms',
      rows: ['3.3.4', '4.1.3'],
      run: async ({ page, open, record }) => {
        await open('page-kit-report-dialog');
        await standIn(page, 'copied');
        await page.locator(OPENER).click();
        await page.locator(FIELD).pressSequentially(SHORT);
        // An error that comes once the details are gathered is not in the report: nobody was shown it.
        await page.evaluate(() => window.dispatchEvent(new Event('gallery-detail')));
        const short = await look(page);
        await page.locator(button(EMAIL)).click();
        const sent = await look(page);
        await page.locator(FIELD).fill(FULLER);
        const fuller = await look(page);
        await page.locator(button(EMAIL)).click();
        const cut = await look(page);
        await page.locator(button(COPY)).click();
        await waitToSay(page, COPIED);
        await page.locator(FIELD).fill(LONG);
        await page.locator(button(EMAIL)).click();
        const long = await look(page);
        await page.keyboard.press('Escape');
        const left = await look(page);
        await page.locator(OPENER).click();
        const again = await look(page);
        const bodies = (await links(page)).map(bodyOf);
        const copied = await copies(page);
        const evidence = JSON.stringify({ short, sent, fuller, cut, long, left, again, bodies, copied });
        const isShown = same(short.lists, [DETAILS(1)]) && same(fuller.lists, [FACTS(1), ERRORS]) && same(long.lists, [DETAILS(1)]);
        const isSent = same(bodies, [text(SHORT, DETAILS(1)), text(FULLER, FACTS(1))].map(inEmail)) && same(copied, [text(FULLER, DETAILS(1))]);
        const isKept = !left.open && left.on === 'opener' && again.open && again.on === TITLE && again.value === LONG && same(again.lists, [DETAILS(2)]);
        record('3.3.4', isShown && isSent && isKept, `what goes is what was shown, and a message is kept when the report is closed: ${evidence}`);
        record('4.1.3', sent.said === OPENED && fuller.said === '' && cut.said === OPENED_SHORT && long.said === TOO_LONG && again.said === '', `each press says what it came to, focus where it was, until the message changes: ${evidence}`);
      },
    },
    {
      // A clipboard that answers late. Two copies each say how they ended, in the order they end, though they end together,
      // the same words twice read out twice; one whose message has since changed, or whose report has closed, says nothing, in the next opening
      // either; and a refusal, or a browser with no clipboard, is told to the tool by its error's kind alone, open or closed.
      name: 'page-kit-report-dialog-late',
      method: 'j-forms',
      rows: ['4.1.3'],
      run: async ({ page, open, record }) => {
        await open('page-kit-report-dialog');
        await standIn(page, 'late');
        await page.locator(OPENER).click();
        await page.locator(FIELD).fill(SHORT);
        const hear = () => page.evaluate((selector) => {
          window.__heard = [];
          const status = document.querySelector(selector);
          new MutationObserver((changes) => { for (const { addedNodes } of changes) for (const node of addedNodes) window.__heard.push(node.textContent); }).observe(status, { childList: true });
        }, STATUS);
        const answer = async (...ends) => {
          await page.evaluate((each) => { for (const [n, how] of each) window.__copies[n][how](); }, ends);
          await settled(page);
        };
        const failed = () => page.locator('.gallery-report').getAttribute('data-failed');
        await hear();
        for (let i = 0; i < 3; i += 1) await page.locator(button(COPY)).click();
        await answer([1, 'resolve']);
        await answer([2, 'resolve'], [0, 'reject']);
        const inOrder = await page.evaluate(() => window.__heard);
        const refused = await failed();
        await page.locator(button(COPY)).click();
        await page.locator(FIELD).fill(FULLER);
        await answer([3, 'resolve']);
        const edited = await look(page);
        await page.locator(button(COPY)).click();
        await page.locator(button(CLOSE)).click();
        await page.locator(OPENER).click();
        await answer([4, 'reject']);
        const reopened = await look(page);
        await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true }));
        await page.locator(button(COPY)).click();
        await settled(page);
        const without = { said: (await look(page)).said, failed: await failed() };
        const evidence = JSON.stringify({ inOrder, refused, edited, reopened, without });
        record('4.1.3', same(inOrder, [COPIED, COPIED, NOT_COPIED]) && refused === 'NotAllowedError' && edited.said === '' && reopened.open && reopened.said === '' && same(without, { said: NOT_COPIED, failed: 'TypeError' }), `a copy's end is said in the opening and of the words it is about, once each: ${evidence}`);
      },
    },
    {
      // With no message field the details alone go, each one that was shown; and where not one fits, no email is opened,
      // since it would be empty, and the copy is offered.
      name: 'page-kit-report-dialog-details-alone',
      method: 'j-forms',
      rows: ['4.1.3'],
      run: async ({ page, open, record }) => {
        await open('page-kit-report-dialog-no-message');
        const sent = { ...(await look(page)), bodies: (await links(page)).map(bodyOf) };
        await page.goto(path('report-dialog', '&open&details-alone&no-room'));
        await page.locator('.dialog-title').waitFor();
        await standIn(page, 'copied');
        await page.locator(button(EMAIL)).click();
        const noRoom = { ...(await look(page)), bodies: await links(page) };
        await page.locator(button(COPY)).click();
        await waitToSay(page, COPIED);
        const copied = await copies(page);
        const evidence = JSON.stringify({ sent, noRoom, copied });
        record('4.1.3', sent.said === OPENED && same(sent.bodies, [inEmail(text('', DETAILS(1)))]) && noRoom.said === NO_ROOM && same(noRoom.bodies, []) && same(copied, [text('', DETAILS(1))]), `the details go alone, and an email with room for none is not opened: ${evidence}`);
      },
    },
    {
      // On a phone's narrowest window and a short one, what a press by key came to is in view, and the button pressed too.
      // A clipboard that answers once the person has gone on moves nothing: not a tall field Tab has gone back to, nor what is
      // under a press, which then does what it was aimed at.
      name: 'page-kit-report-dialog-said-in-view',
      method: 'keyboard',
      rows: ['2.4.3'],
      run: async ({ page, open, record, expect }) => {
        await page.setViewportSize({ width: 320, height: 256 });
        await open('page-kit-report-dialog');
        await standIn(page, 'copied');
        await page.locator(OPENER).press('Enter');
        await page.locator(FIELD).fill(SHORT);
        const cuts = [];
        for (const name of [EMAIL, COPY]) {
          for (let i = 0; i < 6 && (await focused(page)) !== name; i += 1) await page.keyboard.press(tabKey(page));
          await page.keyboard.press('Enter');
          await waitToSay(page, name === EMAIL ? OPENED : COPIED);
          await settled(page);
          cuts.push(await page.evaluate(([dialog, status]) => {
            const d = document.querySelector(dialog);
            const top = d.getBoundingClientRect().top + d.clientTop;
            return [document.querySelector(status), document.activeElement].map((element) => {
              const r = element.getBoundingClientRect();
              return { is: element.textContent.slice(0, 20), above: Math.max(0, Math.round(top - r.top)), below: Math.max(0, Math.round(r.bottom - top - d.clientHeight)) };
            });
          }, [DIALOG, STATUS]));
        }
        const scrolled = () => page.locator(DIALOG).evaluate((dialog) => dialog.scrollTop);
        const resolve = async () => {
          await page.evaluate(() => window.__copies[0].resolve());
          await settled(page);
        };
        await page.locator(FIELD).evaluate((field) => { field.style.blockSize = '210px'; });
        await standIn(page, 'late');
        await page.keyboard.press('Enter');
        for (let i = 0; i < 6 && (await focused(page)) !== LABEL; i += 1) await page.keyboard.press(`Shift+${tabKey(page)}`);
        await settled(page);
        const byKey = [await focused(page), await scrolled()];
        await resolve();
        byKey.push(await scrolled(), (await copies(page)).length);

        await page.locator(SUMMARY).click();
        await standIn(page, 'late');
        await page.locator(button(COPY)).click();
        await page.locator(SUMMARY).scrollIntoViewIfNeeded();
        await page.locator(SUMMARY).hover();
        const wasOpen = await page.locator(PANEL).evaluate((panel) => panel.open);
        await page.mouse.down();
        const pressedAt = await scrolled();
        await resolve();
        const byPress = [pressedAt, await scrolled(), (await copies(page)).length];
        await page.mouse.up();
        byPress.push(wasOpen, await page.locator(PANEL).evaluate((panel) => panel.open));
        // Nor does what is said move anything by taking room of its own: the dialog and each button stay as they were, the
        // last one too, whatever the window's height, and with a reader's own spacing (1.4.12) as without.
        await page.setViewportSize({ width: 320, height: 800 });
        const places = () => page.locator(`${DIALOG}, .dialog-actions button`).evaluateAll((all) => all.map((each) => { const r = each.getBoundingClientRect(); return [r.top, r.bottom]; }));
        const byRoom = [];
        for (const spacing of ['', '* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important; } p { margin-block-end: 2em !important; }']) {
          if (spacing) await page.addStyleTag({ content: spacing });
          await page.locator(FIELD).fill(spacing === '' ? SHORT : `${SHORT} `);
          await standIn(page, 'late');
          await page.locator(button(COPY)).click();
          await page.locator(button(CLOSE)).focus();
          await settled(page);
          const before = await places();
          await page.evaluate(() => window.__copies[0].reject());
          await waitToSay(page, NOT_COPIED);
          await settled(page);
          byRoom.push([before, await places()]);
        }
        const evidence = JSON.stringify({ cuts, byKey, byPress, byRoom });
        record('2.4.3', cuts.every(([, pressed], i) => pressed.is === [EMAIL, COPY][i].slice(0, 20)) && byKey[0] === LABEL, `focus stays on the button pressed, or where the person has gone on to: ${evidence}`);
        expect(byKey[1] === byKey[2] && byKey[3] === 1 && byPress[0] === byPress[1] && byPress[2] === 1 && byPress[3] && !byPress[4] && byRoom.every(([before, after]) => before.length === 4 && same(before, after)), `a late answer moves nothing, and the press it came under does its work: ${evidence}`).toBe(true);
        expect(cuts.flat().every(({ above, below }) => above + below === 0), `what was said and the button pressed are whole in view: ${evidence}`).toBe(true);
      },
    },
  ],
});
