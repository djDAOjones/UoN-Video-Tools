// Dialog's declarations (UVT-42), which page-kit.mjs joins to its own: shared/gallery/parts/dialog.tsx, closed, with the
// button that opens it, and open. The open states hold the dialog and nothing else, since the gate's walk of a state
// counts every control on the page, those an open dialog keeps from being reached among them (wish PLAN-25.1); focus
// starts on its heading, as it does for a person, which Tab does not stop at. The way in, the way out and what stands
// behind are proved from the closed page: by the gate's own check of a dialog, and by the journeys here.
/* global document, window, getComputedStyle, MutationObserver -- in the callbacks page.evaluate runs in the browser */
const TITLE = 'How the example is made';
const AFTER = 'After it';
const MAKE = 'Make another example';
const CLOSE = 'Close';
const MADE = 'Another example is made.';
const TYPED = 'Week 1';
const OPENER = '#dialog-opener';
const DIALOG = 'dialog.dialog';
const HEADING = '.dialog-title';
const FIELD = '#dialog-name';
const MAKE_BUTTON = '.dialog-actions button:nth-child(1)';
const CLOSE_BUTTON = '.dialog-actions button:nth-child(2)';
const STATUS = '.gallery-status';
const INSIDE = ['Name', MAKE, CLOSE];

// Whether the dialog is open over the page, and whether focus is on its heading, on what opened it, or on the page.
const look = (page) => page.evaluate(([dialog, heading, opener]) => {
  const on = document.activeElement;
  return {
    open: document.querySelector(dialog).matches(':modal'),
    on: on === document.querySelector(heading) ? 'heading' : on === document.querySelector(opener) ? 'opener' : on === document.body ? 'page' : 'elsewhere',
  };
}, [DIALOG, HEADING, OPENER]);
const isOpen = ({ open, on }) => open && on === 'heading';
const isBack = ({ open, on }) => !open && on === 'opener';

// What is not as the open dialog has it, in words; none where all is well.
const faults = (page) => page.evaluate(([dialog, heading]) => {
  const wrong = [];
  const element = document.querySelector(dialog);
  const box = element.getBoundingClientRect();
  const behind = getComputedStyle(element, '::backdrop').backgroundColor;
  if (!element.matches(':modal')) wrong.push('it is not open over the page');
  if (document.activeElement !== document.querySelector(heading)) wrong.push('focus is not on its heading');
  if (/^(transparent|rgba\(0, 0, 0, 0\))$/.test(behind)) wrong.push('nothing dims the page behind it');
  if (box.left < 0 || box.top < 0 || box.right > window.innerWidth || box.bottom > window.innerHeight) wrong.push(`it is ${JSON.stringify(box)} in ${window.innerWidth} by ${window.innerHeight}`);
  if (element.scrollWidth > element.clientWidth) wrong.push('it scrolls sideways');
  return wrong;
}, [DIALOG, HEADING]);
const prove = async (page) => {
  await page.locator(HEADING).waitFor();
  const wrong = await faults(page);
  if (wrong.length) throw new Error(`the dialog is not drawn as it should be: ${wrong.join('; ')}`);
};

// Written from shared/gallery/parts/dialog.tsx: closed, the page's own; the dialog, its heading a level below its section's;
// and the page that holds it alone, whose name and status the pack reads though the browser keeps them from a person.
const closedPage = (says) => `- main:
  - heading "Dialog" [level=1]
  - heading "Opened by a button" [level=2]
  - button "${TITLE}"
  - paragraph:
    - button "${AFTER}"
  - status${says && `: ${says}`}`;
const openDialog = `- dialog "${TITLE}":
  - heading "${TITLE}" [level=3]
  - paragraph: The example is made in your browser. Nothing you choose leaves this computer, and nothing is kept once the page is closed.
  - paragraph: It takes the picture first, then the words, then the sound. Each is checked before the next is begun, so a part that cannot be used is found early.
  - text: Name
  - textbox "Name"
  - paragraph: A long example takes longer. You can go on with something else while it is made, as long as this page stays open.
  - button "${MAKE}"
  - button "${CLOSE}"`;

const alone = `- main:
  - heading "Dialog" [level=1]
${openDialog.replace(/^/gm, '  ')}
  - status`;

// Opened and closed by the pointer, where Safari and Firefox on a Mac leave focus off a button that is pressed.
const byPointer = {
  name: 'open it with the pointer, then close it by its button, focus back on what opened it',
  run: async ({ page }) => {
    await page.locator(OPENER).click();
    const opened = await look(page);
    await page.locator(CLOSE_BUTTON).click();
    return isOpen(opened) && isBack(await look(page)) && (await page.locator(STATUS).textContent()) === '';
  },
};
const byItsButton = {
  name: 'close it by its button',
  run: async ({ page }) => {
    await page.locator(CLOSE_BUTTON).click();
    return !(await look(page)).open && !(await page.locator(DIALOG).isVisible());
  },
};

export const dialog = ({ path, setup, tabKey, focused, says, said, same }) => ({
  states: [
    {
      name: 'page-kit-dialog',
      path: path('dialog'),
      setup: setup('light'),
      snapshot: closedPage(''),
      keeps: { content: ['h1', '.gallery-heading', OPENER], functions: [byPointer] },
      interactions: [{ name: 'open it', run: ({ page }) => page.locator(OPENER).click(), snapshot: openDialog }],
      dialogs: [{ name: 'how the example is made', opener: OPENER, dialog: DIALOG }],
    },
    ...['light', 'dark'].map((scheme) => ({
      name: scheme === 'light' ? 'page-kit-dialog-open' : 'page-kit-dialog-open-dark',
      path: path('dialog', '&open'),
      setup: setup(scheme, prove),
      snapshot: alone,
      keeps: { content: [HEADING, ...[2, 3, 5].map((n) => `${DIALOG} > :nth-child(${n})`), `label[for="${FIELD.slice(1)}"]`, FIELD, MAKE_BUTTON, CLOSE_BUTTON], functions: [byItsButton] },
      interactions: [],
    })),
  ],
  keyboardFunctions: [
    { name: 'page-kit-dialog-escape', state: 'page-kit-dialog', steps: [{ focus: OPENER }, { press: 'Enter' }, { press: 'Tab' }, { press: 'Escape' }], check: async ({ page }) => isBack(await look(page)) },
    { name: 'page-kit-dialog-close', state: 'page-kit-dialog', steps: [{ focus: OPENER }, { press: 'Enter' }, { press: 'Tab' }, { press: 'Tab' }, { press: 'Tab' }, { press: 'Enter' }], check: async ({ page }) => isBack(await look(page)) },
  ],
  journeys: [
    {
      // From the page's button, on a phone's narrowest window and a short one: focus goes to the heading, and Tab, three
      // times round, to every control in the dialog in its order, each whole in view, and to nothing behind it.
      name: 'page-kit-dialog-focus-stays',
      method: 'keyboard',
      rows: ['2.1.2', '2.4.3'],
      run: async ({ page, open, record, expect }) => {
        await page.setViewportSize({ width: 320, height: 256 });
        await open('page-kit-dialog');
        await page.locator(OPENER).press('Enter');
        const opened = await look(page);
        const reached = [];
        const obscured = [];
        for (let i = 0; i < 3 * (INSIDE.length + 1); i += 1) {
          await page.keyboard.press(tabKey(page));
          const on = await focused(page);
          reached.push(on);
          const whole = await page.evaluate((selector) => {
            const e = document.activeElement;
            if (e === document.body || e.matches(selector)) return true;
            const [r, d] = [e, document.querySelector(selector)].map((x) => x.getBoundingClientRect());
            return r.left >= Math.max(0, d.left) && r.right <= Math.min(window.innerWidth, d.right) && r.top >= Math.max(0, d.top) && r.bottom <= Math.min(window.innerHeight, d.bottom);
          }, DIALOG);
          if (!whole) obscured.push(on);
        }
        // Between the last control and the first, an engine may stop at the browser's own controls, which the page reads as
        // no control, or at the dialog itself; never at the page behind.
        const behind = reached.filter((name) => name === TITLE || name === AFTER);
        const stops = reached.filter((name) => INSIDE.includes(name));
        const inOrder = stops.length >= 2 * INSIDE.length && stops.every((name, i) => name === INSIDE[i % INSIDE.length]);
        const evidence = JSON.stringify({ opened, reached, obscured });
        await page.keyboard.press('Escape');
        const left = await look(page);
        record('2.1.2', isBack(left), `Escape leaves the dialog: ${JSON.stringify(left)}`);
        record('2.4.3', isOpen(opened) && inOrder && behind.length === 0 && isBack(left), `focus goes to the heading, to each control in turn and to nothing behind, and back to what opened it: ${evidence}`);
        expect(obscured, `each control is whole in view at 320 by 256 px: ${evidence}`).toEqual([]);
      },
    },
    {
      // Closed by Escape and opened again, it still has what was typed; closed by the tool's own button, focus is back on
      // what opened it, and the page's status says what was done, once.
      name: 'page-kit-dialog-answer',
      method: 'j-forms',
      rows: ['3.3.4', '4.1.3'],
      run: async ({ page, open, record }) => {
        await open('page-kit-dialog');
        await page.evaluate((selector) => {
          const status = document.querySelector(selector);
          window.__heard = [];
          new MutationObserver(() => window.__heard.push(status.textContent)).observe(status, { childList: true, characterData: true, subtree: true });
        }, STATUS);
        await page.locator(OPENER).click();
        await page.locator(FIELD).fill(TYPED);
        await page.keyboard.press('Escape');
        const left = await look(page);
        await page.locator(OPENER).click();
        const again = { ...(await look(page)), typed: await page.locator(FIELD).inputValue() };
        await page.locator(MAKE_BUTTON).click();
        const made = await look(page);
        const status = await says(page, STATUS);
        const heard = await page.evaluate(() => window.__heard);
        const evidence = JSON.stringify({ left, again, made, status, heard });
        record('3.3.4', isBack(left) && isOpen(again) && again.typed === TYPED, `what was typed is kept when the dialog is closed: ${evidence}`);
        record('4.1.3', isBack(made) && said(status, MADE) && same(heard, [MADE]), `what was done is said once in the page's status, focus back on what opened the dialog: ${evidence}`);
      },
    },
  ],
});
