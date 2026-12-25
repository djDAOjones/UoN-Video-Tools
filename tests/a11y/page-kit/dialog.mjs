// Dialog's declarations (UVT-42), which page-kit.mjs joins to its own: shared/gallery/parts/dialog.tsx, closed, with the
// button that opens it, and open. The open states hold the dialog and nothing else, since the gate's walk of a state
// counts every control on the page, those an open dialog keeps from being reached among them (wish PLAN-25.1); focus
// starts on its heading, as it does for a person, which Tab does not stop at. The way in, the way out and what stands
// behind are proved from the closed page: by the gate's own check of a dialog, and by the journeys here.
/* global document, window, getComputedStyle, OffscreenCanvas, createImageBitmap, fetch, MutationObserver -- in the callbacks page.evaluate runs in the browser */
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
// Closed with nothing done: the page's status says nothing.
const isQuiet = async (page) => (await page.locator(STATUS).textContent()) === '';

// Tab, and whether it came to the page's end and stayed there: Playwright's Firefox has no browser controls to go on to,
// so it leaves focus on the last control (`endOfPage` in helpers.ts, which a declaration cannot import). True in Firefox
// alone, on the dialog's last control alone, and only where no script stopped the key and focus never left the control;
// a focus held in any other way is read as the trap it would be.
const tabOn = async (page, key) => {
  await page.evaluate(() => {
    window.__tab = { prevented: null, left: false };
    window.addEventListener('focusout', () => { window.__tab.left = true; }, { capture: true, once: true });
    window.addEventListener('keydown', (e) => window.setTimeout(() => { window.__tab.prevented = e.defaultPrevented; }), { capture: true, once: true });
  });
  await page.keyboard.press(key);
  if (page.context().browser()?.browserType().name() !== 'firefox') return false;
  return page.evaluate(async (last) => {
    await new Promise((resolve) => { window.setTimeout(resolve); });
    return document.activeElement === document.querySelector(last) && window.__tab.prevented === false && !window.__tab.left;
  }, CLOSE_BUTTON);
};

// Where a control stands once the page is still, against the part of the dialog that shows what it holds, inside its
// border: how much of it is cut above and below, in px, none where it is whole.
const cutOf = (page, selector) => page.evaluate(async ([dialog, control]) => {
  for (let i = 0; i < 2; i += 1) await new Promise((resolve) => { window.requestAnimationFrame(resolve); });
  const element = document.querySelector(dialog);
  const top = element.getBoundingClientRect().top + element.clientTop;
  const r = document.querySelector(control).getBoundingClientRect();
  return { isOn: document.activeElement === document.querySelector(control), above: Math.max(0, top - r.top), below: Math.max(0, r.bottom - top - element.clientHeight), top: r.top, left: r.left };
}, [DIALOG, selector]);
const isWhole = ({ isOn, above, below }) => isOn && above < 0.5 && below < 0.5;

// How much of a focused control's outline is seen: the pixels round and in it that change by 3:1 as focus leaves it, and
// how many 2.4.13 asks for, a 2 px perimeter of the control (`focusStep` in helpers.ts, which a declaration cannot
// import). Focus is put back, with nothing scrolled.
const outlineOf = async (page, selector) => {
  const box = await page.evaluate(async (control) => {
    for (let i = 0; i < 2; i += 1) await new Promise((resolve) => { window.requestAnimationFrame(resolve); });
    const element = document.querySelector(control);
    const { x, y, width, height } = element.getBoundingClientRect();
    return { isOn: document.activeElement === element, offset: parseFloat(getComputedStyle(element).outlineOffset), x, y, width, height };
  }, selector);
  const size = page.viewportSize();
  const [x, y] = [Math.max(0, Math.floor(box.x) - 6), Math.max(0, Math.floor(box.y) - 6)];
  const clip = { x, y, width: Math.min(size.width, Math.ceil(box.x + box.width) + 6) - x, height: Math.min(size.height, Math.ceil(box.y + box.height) + 6) - y };
  const picture = async () => (await page.screenshot({ clip, animations: 'disabled', caret: 'hide', scale: 'css' })).toString('base64');
  const on = await picture();
  await page.locator(selector).evaluate((element) => element.blur());
  const off = await picture();
  await page.locator(selector).evaluate((element) => element.focus({ preventScroll: true }));
  const strong = await page.evaluate(async (pictures) => {
    const [a, b] = await Promise.all(pictures.map(async (base64) => {
      const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${base64}`)).blob());
      const context = new OffscreenCanvas(image.width, image.height).getContext('2d');
      context.drawImage(image, 0, 0);
      return context.getImageData(0, 0, image.width, image.height).data;
    }));
    const light = (data, i) => [0, 1, 2].map((c) => data[i + c] / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((sum, v, c) => sum + v * [0.2126, 0.7152, 0.0722][c], 0);
    let count = 0;
    for (let i = 0; i < a.length; i += 4) {
      const [hi, lo] = [light(a, i), light(b, i)].sort((p, q) => q - p);
      if ((hi + 0.05) / (lo + 0.05) >= 3) count += 1;
    }
    return count;
  }, [on, off]);
  return { isOn: box.isOn, offset: box.offset, strong, needed: 4 * box.width + 4 * box.height - 16 };
};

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
    return isOpen(opened) && isBack(await look(page)) && (await isQuiet(page));
  },
};
const byItsButton = {
  name: 'close it by its button',
  run: async ({ page }) => {
    await page.locator(CLOSE_BUTTON).click();
    return !(await look(page)).open && !(await page.locator(DIALOG).isVisible()) && (await isQuiet(page));
  },
};
// A form of a tool's own can close it without asking (`method="dialog"`). By a real press focus is back at once, and the
// form's answer kept. The browser says `close` only later: an opener pressed before then opens the dialog again, and the
// late `close` does not shut it. The form is put in here, since the kit has none.
const byAForm = {
  name: 'close it by a form in it, open it again before the browser says it closed, and leave it',
  run: async ({ page }) => {
    await page.locator(OPENER).click();
    await page.evaluate((dialog) => {
      const form = Object.assign(document.createElement('form'), { method: 'dialog', id: 'a-form' });
      form.append(Object.assign(document.createElement('button'), { textContent: 'Send', value: 'send' }));
      document.querySelector(dialog).append(form);
    }, DIALOG);
    await page.locator('#a-form button').click();
    const closed = { ...(await look(page)), answer: await page.locator(DIALOG).evaluate((element) => element.returnValue) };

    await page.locator(OPENER).click();
    const between = await page.evaluate(async ([dialog, opener, heading]) => {
      const element = document.querySelector(dialog);
      let heard = false;
      window.__closed = new Promise((resolve) => { element.addEventListener('close', () => { heard = true; resolve(true); }, { once: true }); });
      document.querySelector('#a-form button').click();
      // What there always is between one press and the next: the page's own answer to the first, but no new frame.
      for (let i = 0; i < 5; i += 1) await Promise.resolve();
      const wasClosed = !element.open && document.querySelector(heading) === null;
      const wasHeard = heard;
      document.querySelector('#a-form').remove();
      document.querySelector(opener).click();
      return { wasClosed, wasHeard };
    }, [DIALOG, OPENER, HEADING]);
    const late = await page.evaluate(async () => {
      const came = await Promise.race([window.__closed, new Promise((resolve) => { window.setTimeout(() => resolve(false), 5000); })]);
      await new Promise((resolve) => { window.setTimeout(resolve, 50); });
      return came;
    });
    const again = await look(page);
    await page.locator(CLOSE_BUTTON).click({ timeout: 2000 }).catch(() => undefined);
    const left = await look(page);
    const isRight = isBack(closed) && closed.answer === 'send' && between.wasClosed && !between.wasHeard && late && isOpen(again) && isBack(left);
    if (!isRight) throw new Error(`closed by a form and opened again at once: ${JSON.stringify({ closed, between, late, again, left })}`);
    return true;
  },
};

// Closed by a script as it opens, before focus has settled: the tool hears of it, and the next press opens it.
const asItOpens = {
  name: 'close it as it opens, then open it',
  run: async ({ page }) => {
    await page.evaluate((dialog) => {
      const element = document.querySelector(dialog);
      element.addEventListener('focusin', () => element.close(), { once: true });
    }, DIALOG);
    await page.locator(OPENER).click();
    const closed = await look(page);
    await page.locator(OPENER).click();
    const opened = await look(page);
    await page.locator(CLOSE_BUTTON).click({ timeout: 2000 }).catch(() => undefined);
    if (closed.open || !isOpen(opened)) throw new Error(`closed as it opened, then opened again: ${JSON.stringify({ closed, opened })}`);
    return true;
  },
};

export const dialog = ({ path, setup, tabKey, focused, says, said, same }) => ({
  states: [
    {
      name: 'page-kit-dialog',
      path: path('dialog'),
      setup: setup('light'),
      snapshot: closedPage(''),
      keeps: { content: ['h1', '.gallery-heading', OPENER], functions: [byPointer, byAForm, asItOpens] },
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
    { name: 'page-kit-dialog-escape', state: 'page-kit-dialog', steps: [{ focus: OPENER }, { press: 'Enter' }, { press: 'Tab' }, { press: 'Escape' }], check: async ({ page }) => isBack(await look(page)) && (await isQuiet(page)) },
    { name: 'page-kit-dialog-close', state: 'page-kit-dialog', steps: [{ focus: OPENER }, { press: 'Enter' }, { press: 'Tab' }, { press: 'Tab' }, { press: 'Tab' }, { press: 'Enter' }], check: async ({ page }) => isBack(await look(page)) && (await isQuiet(page)) },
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
        let ends = 0;
        for (let i = 0; i < 3 * (INSIDE.length + 1); i += 1) {
          if (await tabOn(page, tabKey(page)) && reached.at(-1) === CLOSE) {
            // Round again from where it began, as Tab goes by the browser's own controls elsewhere.
            ends += 1;
            await page.locator(HEADING).evaluate((heading) => heading.focus());
            continue;
          }
          const on = await focused(page);
          reached.push(on);
          const cut = await page.evaluate((selector) => {
            const e = document.activeElement;
            if (e === document.body || e.matches(selector)) return null;
            const [r, d] = [e, document.querySelector(selector)].map((x) => x.getBoundingClientRect());
            const isWhole = r.left >= Math.max(0, d.left) && r.right <= Math.min(window.innerWidth, d.right) && r.top >= Math.max(0, d.top) && r.bottom <= Math.min(window.innerHeight, d.bottom);
            return isWhole ? null : { control: [r.left, r.top, r.right, r.bottom], dialog: [d.left, d.top, d.right, d.bottom] };
          }, DIALOG);
          if (cut) obscured.push({ on, ...cut });
        }
        // Between the last control and the first, an engine may stop at the browser's own controls, which the page reads as
        // no control, or at the dialog itself; never at the page behind.
        const behind = reached.filter((name) => name === TITLE || name === AFTER);
        const stops = reached.filter((name) => INSIDE.includes(name));
        const inOrder = stops.length >= 2 * INSIDE.length && stops.every((name, i) => name === INSIDE[i % INSIDE.length]);
        const evidence = JSON.stringify({ opened, reached, ends, obscured });
        await page.keyboard.press('Escape');
        const left = await look(page);
        record('2.1.2', isBack(left), `Escape leaves the dialog: ${JSON.stringify(left)}`);
        record('2.4.3', isOpen(opened) && inOrder && behind.length === 0 && isBack(left), `focus goes to the heading, to each control in turn and to nothing behind, and back to what opened it: ${evidence}`);
        expect(obscured, `each control is whole in view at 320 by 256 px: ${evidence}`).toEqual([]);
      },
    },
    {
      // In the same short window: the dialog opens at its top, its heading whole in view, by a press and by a key, though its
      // field is out of view below; a field pressed while its foot is out of view stays under the pointer, so a double press
      // takes the word it was aimed at; and a field nearly as tall as the dialog is whole in view when Tab comes to it,
      // from above and from below, though a press before was cut short. The tall field is put in here, since the proof page has none.
      name: 'page-kit-dialog-field-in-view',
      method: 'keyboard',
      rows: ['2.4.3'],
      run: async ({ page, open, record, expect }) => {
        await page.setViewportSize({ width: 320, height: 256 });
        await open('page-kit-dialog');
        await page.locator(OPENER).click();
        const byPress = await cutOf(page, HEADING);
        await page.locator(FIELD).fill(TYPED);
        await page.keyboard.press('Escape');
        await page.locator(OPENER).click();
        const byPressAgain = await cutOf(page, HEADING);
        await page.evaluate(([dialog, control]) => {
          const element = document.querySelector(dialog);
          const foot = element.getBoundingClientRect().top + element.clientTop + element.clientHeight;
          element.scrollTop += document.querySelector(control).getBoundingClientRect().bottom - foot - 12;
        }, [DIALOG, FIELD]);
        const before = await cutOf(page, FIELD);
        const [x, y] = [before.left + 28, before.top + 24];
        await page.mouse.move(x, y);
        await page.mouse.down();
        const pressed = await cutOf(page, FIELD);
        await page.mouse.up();
        await page.mouse.down({ clickCount: 2 });
        await page.mouse.up({ clickCount: 2 });
        const taken = await page.locator(FIELD).evaluate((field) => field.value.slice(field.selectionStart, field.selectionEnd));
        // A press on the dialog's own edge that Escape cuts short, let go over the page: the dialog never hears its end.
        await page.mouse.move(20, 128);
        await page.mouse.down();
        await page.keyboard.press('Escape');
        await page.mouse.up();
        const cutShort = await look(page);

        await page.locator(OPENER).press('Enter');
        const byKey = await cutOf(page, HEADING);
        await page.evaluate((heading) => {
          const tall = Object.assign(document.createElement('textarea'), { id: 'a-tall-field' });
          tall.style.cssText = 'display: block; box-sizing: border-box; block-size: 210px; inline-size: 100%; margin: 0';
          document.querySelector(heading).after(tall);
        }, HEADING);
        await page.keyboard.press(tabKey(page));
        const fromAbove = await cutOf(page, '#a-tall-field');
        await page.keyboard.press(tabKey(page));
        const next = await cutOf(page, FIELD);
        await page.keyboard.press(`Shift+${tabKey(page)}`);
        const fromBelow = await cutOf(page, '#a-tall-field');
        const evidence = JSON.stringify({ byPress, byPressAgain, before, pressed, taken, cutShort, byKey, fromAbove, next, fromBelow });
        record('2.4.3', fromAbove.isOn && next.isOn && fromBelow.isOn, `Tab goes to each field in turn, and back: ${evidence}`);
        expect([before.isOn, before.below > 11, isBack(cutShort)], `the field is not on, its foot out of view, to begin with, and Escape closes the dialog during a press: ${evidence}`).toEqual([false, true, true]);
        expect.soft([byPress, byPressAgain, byKey].map(isWhole), `it opens with its heading whole in view: ${evidence}`).toEqual([true, true, true]);
        expect.soft([pressed.isOn, Math.abs(pressed.top - before.top) < 1, taken.trim()], `a pressed field stays under the pointer: ${evidence}`).toEqual([true, true, 'Week']);
        expect.soft([fromAbove, next, fromBelow].map(isWhole), `a field Tab comes to is whole in view: ${evidence}`).toEqual([true, true, true]);
      },
    },
    {
      // In a window that leaves the dialog 210 px to show: a field and a filled button as tall as that, one with a little
      // room and one with just enough, each reached by Tab from above and from below, and pressed and then typed at, when
      // the browser shows its focus with no new focus event. Each has enough of its outline seen: 2.4.13's 2 px perimeter,
      // changed by 3:1, counted from the screen's own pixels; inside where there is no room and outside where there is. In
      // light, in dark and in forced colours. The controls are put in here, since the proof page has none so tall.
      name: 'page-kit-dialog-outline-in-view',
      method: 'keyboard',
      rows: ['2.4.3'],
      run: async ({ page, open, record, expect }) => {
        await page.setViewportSize({ width: 320, height: 244 });
        await open('page-kit-dialog');
        await page.locator(OPENER).press('Enter');
        const shown = await page.locator(DIALOG).evaluate((element) => element.clientHeight);
        const put = (kind, height) => page.evaluate(([heading, button, what, tall]) => {
          document.querySelector('#a-tall-control')?.remove();
          // The button is the dialog's own filled one again, its classes and so its colours.
          const control = what === 'field' ? document.createElement('textarea') : document.querySelector(button).cloneNode(true);
          control.id = 'a-tall-control';
          control.style.cssText = `display: block; box-sizing: border-box; block-size: ${tall}px; max-block-size: none; inline-size: 100%; margin: 0`;
          document.querySelector(heading).after(control);
          document.querySelector(heading).focus();
        }, [HEADING, MAKE_BUTTON, kind, height]);
        const seen = [];
        for (const media of [{ colorScheme: 'light' }, { colorScheme: 'dark' }, { colorScheme: 'light', forcedColors: 'active' }]) {
          await page.emulateMedia(media);
          for (const kind of ['field', 'button']) for (const height of [210, 204, 200]) {
            const at = { ...media, kind, height };
            await put(kind, height);
            await page.keyboard.press(tabKey(page));
            seen.push({ ...at, by: 'Tab from above', ...(await outlineOf(page, '#a-tall-control')) });
            await page.locator(FIELD).focus();
            await page.keyboard.press(`Shift+${tabKey(page)}`);
            seen.push({ ...at, by: 'Tab from below', ...(await outlineOf(page, '#a-tall-control')) });
            await put(kind, height);
            await page.locator('#a-tall-control').click();
            // Safari leaves focus off a button that is pressed.
            if (!(await page.locator('#a-tall-control').evaluate((element) => element === document.activeElement))) continue;
            await page.keyboard.press('a');
            seen.push({ ...at, by: 'a press, then a key', ...(await outlineOf(page, '#a-tall-control')) });
          }
        }
        const evidence = JSON.stringify({ shown, seen });
        record('2.4.3', seen.every(({ isOn }) => isOn), `Tab goes to each tall control, and back: ${evidence}`);
        expect(shown, `the dialog shows 210 px: ${evidence}`).toBe(210);
        expect.soft(seen.filter(({ isOn, strong, needed }) => !isOn || strong < needed), 'enough of each tall control\'s focus outline is seen').toEqual([]);
        expect.soft(seen.filter(({ height, offset }) => (height === 200 ? offset <= 0 : offset >= 0)), 'the outline is inside where there is no room, and outside where there is').toEqual([]);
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
