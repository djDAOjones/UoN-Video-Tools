// The help tip's declarations (UVT-41), which page-kit.mjs joins to its own: shared/gallery/parts/help-tip.tsx, both
// tips closed, and each open, in each scheme.
/* global document, window, Element, Event, HTMLElement, getComputedStyle, matchMedia -- in the callbacks page.evaluate runs in the browser */
import { measure } from './mends.mjs';

const TIPS = {
  format: { id: '#example-format', name: 'About the format', words: ['The example is one file, which holds its picture and its sound.'] },
  title: { id: '#example-title-tip', name: 'About the title', words: ['The title is drawn over the first picture, and read out in the list.'] },
};
const BESIDE = 'Saves the example in a format that plays on every computer.';
const LINK = 'opening the example on an older computer';
const button = (tip) => `button[aria-controls="${TIPS[tip].id.slice(1)}"]`;
const SAVE = '#example-save > button';
const FIELD = '#example-title';

// Both closed; the one beside words open; the one beside the field open.
const FORMS = {
  'page-kit-help-tip': { scheme: 'light', open: null },
  'page-kit-help-tip-dark': { scheme: 'dark', open: 'format' },
  'page-kit-help-tip-open': { scheme: 'light', open: 'format' },
  'page-kit-help-tip-field': { scheme: 'dark', open: 'title' },
};

// Captured with Playwright's ariaSnapshot from the gate's own build, 2026-12-24, and reviewed against the section: each
// "?" named for what it explains, whether it is open, and its words after it only when it is.
const expanded = (open, tip) => (open === tip ? ' [expanded]' : '');
const snapshot = ({ open, saved = '' }) => `
- main:
  - heading "Help tip" [level=1]
  - heading "Beside words" [level=2]
  - paragraph: ${BESIDE}
  - button "${TIPS.format.name}"${expanded(open, 'format')}: "?"${open === 'format' ? `
  - paragraph: ${TIPS.format.words[0]}
  - paragraph:
    - text: If it will not open, see
    - link "${LINK}":
      - /url: https://example.org/format
    - text: .` : ''}
  - button "Save the example"
  - status${saved && `: "${saved}"`}
  - heading "Beside a field" [level=2]
  - region "1. Name the example":
    - heading "1. Name the example" [level=3]
    - text: Title
    - textbox "Title"
    - alert
    - button "${TIPS.title.name}"${expanded(open, 'title')}: "?"${open === 'title' ? `
    - paragraph: ${TIPS.title.words[0]}` : ''}`;

// Which tip is open, by its button and by its words, which must agree; the focused control's name, null on the page
// itself; and what the button beneath has said.
const read = (page) => page.evaluate((tips) => {
  const open = Object.entries(tips).filter(([, { id }]) => {
    const [words, mark] = [document.querySelector(id), document.querySelector(`button[aria-controls="${id.slice(1)}"]`)];
    const [shown, said] = [words.getClientRects().length > 0, mark.getAttribute('aria-expanded') === 'true'];
    if (shown !== said) throw new Error(`${id} is ${shown ? '' : 'not '}shown and its button says ${said}`);
    return shown;
  }).map(([name]) => name);
  if (open.length > 1) throw new Error(`${open.join(' and ')} are open at once`);
  const e = document.activeElement;
  return { open: open[0] ?? null, on: !e || e === document.body ? null : (e.getAttribute('aria-label') ?? (e.labels?.[0] ?? e).textContent.trim()), said: document.querySelector('.gallery-status').textContent };
}, TIPS);

// Whether this browser gives focus to a button that is pressed: Safari does not, nor need Firefox on a Mac
// (shared/ui/dialog.tsx). Asked once of each, on a plain button in a page of its own, where no script of ours can answer.
const giving = new WeakMap();
const givesFocus = (browser) => {
  if (!giving.has(browser)) {
    giving.set(browser, (async () => {
      const blank = await browser.newPage();
      try {
        await blank.goto('data:text/html,<button>Press</button>');
        await blank.locator('button').click();
        return await blank.evaluate(() => document.activeElement?.matches('button') ?? false);
      } finally {
        await blank.close();
      }
    })());
  }
  return giving.get(browser);
};
// Whether a button that is pressed may be without focus here: on a Mac alone, in a Safari or Firefox that gives it none.
const mayHaveNone = async (page) => {
  const browser = page.context().browser();
  return process.platform === 'darwin' && ['webkit', 'firefox'].includes(browser?.browserType().name()) && !(await givesFocus(browser));
};
// Where it may be, watches the button of this selector from before the pointer presses it, for `onByPress`: whether it has
// had focus, and each press of the browser's own on it. A script that keeps its focus from being heard counts as focus.
const watch = async (page, selector) => (await mayHaveNone(page)) && page.evaluate((selector) => {
  const isIt = (e) => e instanceof Element && e.matches(selector);
  const seen = { focused: isIt(document.activeElement), pointerdown: [], mousedown: [] };
  window.addEventListener('focus', (event) => { seen.focused ||= isIt(event.target); }, true);
  const stop = Event.prototype.stopImmediatePropagation;
  Event.prototype.stopImmediatePropagation = function () { seen.focused ||= this.type.startsWith('focus') && isIt(this.target); return stop.call(this); };
  const focus = HTMLElement.prototype.focus;
  HTMLElement.prototype.focus = function (...how) { seen.focused ||= isIt(this); return focus.apply(this, how); };
  for (const type of ['pointerdown', 'mousedown']) window.addEventListener(type, (event) => { if (event.isTrusted && event.target.closest?.(selector)) seen[type].push(event); }, true);
  window.helpTipPress = seen;
}, selector);
// Where focus may be once the pointer has pressed the watched button, of this name: on it. Where a pressed button may be
// without focus, it may be nowhere too, never elsewhere; but only where the button has had none at all, and this one press
// was heard whole and prevented by no script: one that prevents it, or keeps it from being heard, is the page's doing.
const onByPress = async (page, name) => {
  const isNeverGiven = (await mayHaveNone(page)) && await page.evaluate(() => {
    const { focused, pointerdown, mousedown } = window.helpTipPress, presses = [...pointerdown.splice(0), ...mousedown.splice(0)];
    return !focused && presses.map((e) => e.type).join() === 'pointerdown,mousedown' && !presses.some((e) => e.defaultPrevented);
  });
  return isNeverGiven ? [name, null] : [name];
};

// The most characters on a line of an open tip, had it a paragraph as long as any (1.4.8). The section's own are short:
// the pack's check takes a closed tip's paragraph, which has no lines, for one line of all its characters.
const longestLine = (page, id) => page.evaluate((selector) => {
  const words = document.querySelector(selector);
  const long = words.appendChild(document.createElement('p'));
  long.textContent = 'The example is one file, which holds its picture and its sound. '.repeat(8);
  const range = document.createRange();
  const lines = new Map();
  for (let i = 0; i < long.firstChild.length; i += 1) {
    range.setStart(long.firstChild, i);
    range.setEnd(long.firstChild, i + 1);
    const top = Math.round(range.getBoundingClientRect().top);
    lines.set(top, (lines.get(top) ?? 0) + 1);
  }
  long.remove();
  return lines.size > 1 ? Math.max(...lines.values()) : Infinity;
}, id);

// What is not as the styles have it, in words: each "?" a square target beside what it explains, never under it; the
// open words beneath both, inside the page, over nothing, with what follows below them, no line of them over 80
// characters; the open "?" filled.
const faults = async (page, open) => {
  const boxes = await page.evaluate((tips) => Object.entries(tips).map(([name, { id }]) => {
    const words = document.querySelector(id);
    const tip = words.closest('.help-tip');
    const box = (e) => { const r = e.getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top, bottom: r.bottom }; };
    const next = name === 'format' ? document.querySelector('#example-save > button') : null;
    return { name, beside: box(tip.querySelector('.help-tip-beside')), mark: box(tip.querySelector('button')), words: box(words), next: next && box(next), position: getComputedStyle(words).position, wide: document.documentElement.clientWidth };
  }), TIPS);
  const wrong = [];
  for (const { name, beside, mark, words, next, position, wide } of boxes) {
    if (mark.right - mark.left < 44 || mark.bottom - mark.top < 44 || mark.left < beside.right || mark.top >= beside.bottom || mark.bottom <= beside.top || mark.right > wide) wrong.push(`the "?" of ${name} is not beside what it explains`);
    if (name === open && (position !== 'static' || words.top < Math.max(mark.bottom, beside.bottom) || words.right > wide || (next && next.top < words.bottom))) wrong.push(`the words of ${name} do not stand in the page's flow`);
  }
  const longest = open ? await longestLine(page, TIPS[open].id) : 0;
  if (longest > 80) wrong.push(`the words of ${open} run to ${longest} characters a line`);
  if (await page.evaluate(() => matchMedia('(forced-colors: active)').matches)) return wrong;
  const marks = await measure(page, Object.keys(TIPS).map(button));
  const grounds = await measure(page, ['main', '.step']);
  marks.forEach((mark, i) => {
    const name = Object.keys(TIPS)[i];
    if (mark.words < 7 || mark.edge < 3) wrong.push(`the "?" of ${name} is ${mark.words.toFixed(2)}:1, its edge ${mark.edge.toFixed(2)}:1`);
    if ((mark.ground !== grounds[i].ground) !== (name === open)) wrong.push(`the "?" of ${name} does not show whether it is open`);
  });
  if (open) {
    const [words] = await measure(page, [TIPS[open].id]);
    if (words.words < 7 || words.edge < 3) wrong.push(`the words of ${open} are ${words.words.toFixed(2)}:1, their edge ${words.edge.toFixed(2)}:1`);
  }
  return wrong;
};

// The "?" under the pointer and held down, whose colours no resting state shows; the press is let go elsewhere.
const pressed = async (page) => {
  if (await page.evaluate(() => matchMedia('(forced-colors: active)').matches)) return [];
  const faint = [];
  const look = async (when) => { const [mark] = await measure(page, [button('format')]); if (mark.words < 7) faint.push(`the "?" ${when} is ${mark.words.toFixed(2)}:1`); };
  await page.locator(button('format')).hover();
  await look('under the pointer');
  await page.mouse.down();
  await look('held down');
  await page.mouse.move(0, 0);
  await page.mouse.up();
  return faint;
};

// A tip closes as focus lands elsewhere, so an open one is reached by the walk only where nothing focusable stands
// before it: the words' own, whose "?" is the page's first control. The field's holds nothing to reach. It is opened by
// a press the page makes, not the pointer, so focus stays at the top: put back there by hand, it would close the tip.
const prove = (open, toTop) => async (page) => {
  await page.locator(button('format')).waitFor();
  await page.mouse.move(0, 0); // A check before this one can leave the pointer where a "?" is drawn, filled under it.
  const wrong = open ? [] : await pressed(page);
  if (open) await page.locator(button(open)).evaluate((e) => e.click());
  else await toTop(page);
  wrong.push(...(await faults(page, open)));
  if ((await read(page)).open !== open) wrong.push(`the tip open is not ${open}`);
  if (wrong.length) throw new Error(`the tips are not drawn as they should be: ${wrong.join('; ')}`);
};

const openAndShut = (tip) => ({
  name: `open ${TIPS[tip].name} and shut it again by its button`,
  run: async ({ page }) => {
    const seen = [];
    await watch(page, button(tip));
    if ((await read(page)).open === tip) {
      await page.locator(button(tip)).click();
      await onByPress(page, TIPS[tip].name); // this press is not judged
    }
    for (let i = 0; i < 2; i += 1) {
      await page.locator(button(tip)).click();
      seen.push({ ...(await read(page)), due: await onByPress(page, TIPS[tip].name) });
    }
    return seen[0].open === tip && seen[1].open === null && seen.every((s) => s.due.includes(s.on));
  },
});
// What stands under an open tip moves up as the tip closes: a press on it must reach it all the same.
const pressBeneath = {
  name: 'press the button beneath an open tip once, which does its work and closes the tip',
  run: async ({ page }) => {
    if ((await read(page)).open !== 'format') await page.locator(button('format')).click();
    const before = (await read(page)).open;
    await page.locator(SAVE).click();
    const after = await read(page);
    return before === 'format' && after.open === null && after.said === 'Saved: 1.';
  },
};

export const helpTip = ({ path, setup, toTop, same }) => ({
  states: Object.entries(FORMS).map(([name, { scheme, open }]) => ({
    name,
    path: path('help-tip'),
    setup: setup(scheme, prove(open, toTop)),
    snapshot: snapshot({ open }),
    keeps: {
      content: [
        'h1', 'h2:nth-of-type(1)', '.help-tip-beside > p', button('format'), SAVE, 'h2:nth-of-type(2)', '.step-title', 'label[for="example-title"]', FIELD, button('title'),
        ...(open ? [`${TIPS[open].id} p:nth-child(1)`] : []), ...(open === 'format' ? [`${TIPS.format.id} p:nth-child(2)`, `${TIPS.format.id} a`] : []),
      ],
      functions: [openAndShut('format'), openAndShut('title'), pressBeneath],
    },
    interactions: [
      ...Object.keys(TIPS).filter((tip) => tip !== open).map((tip) => ({ name: `open ${TIPS[tip].name}`, run: ({ page }) => page.locator(button(tip)).click(), snapshot: snapshot({ open: tip }) })),
      ...(open ? [{ name: `close ${TIPS[open].name}`, run: ({ page }) => page.locator(button(open)).click(), snapshot: snapshot({ open: null }) }] : []),
      { name: 'press the button beneath', run: ({ page }) => page.locator(SAVE).click(), snapshot: snapshot({ open: null, saved: 'Saved: 1.' }) },
    ],
  })),
  keyboardFunctions: [
    ...['Enter', 'Space'].map((key) => ({
      name: `page-kit-help-tip-${key.toLowerCase()}`,
      state: 'page-kit-help-tip',
      steps: [{ focus: button('format') }, { press: key }],
      check: async ({ page }) => same(await read(page), { open: 'format', on: TIPS.format.name, said: '' }),
    })),
    {
      name: 'page-kit-help-tip-escape',
      state: 'page-kit-help-tip',
      steps: [{ focus: button('format') }, { press: 'Enter' }, { press: 'Tab' }, { press: 'Escape' }],
      check: async ({ page }) => same(await read(page), { open: null, on: TIPS.format.name, said: '' }),
    },
  ],
  journeys: [
    {
      // Focus and the tip (2.4.3). Opening leaves focus on the "?"; its link comes next; focus going on past it, or back
      // before it, closes it and stays where it went. Escape closes it from the "?", from its words or with focus nowhere,
      // each time giving focus to the "?"; and where another control has focus, closes it and leaves focus there. A press
      // on its own words leaves it open; one outside both closes it, whether or not what is pressed takes focus or lets
      // the page hear of its click. Nothing opens on hover or focus alone.
      name: 'page-kit-help-tip-order',
      method: 'j-order',
      rows: ['2.4.3'],
      run: async ({ page, open, record, tab }) => {
        const [mark, words] = [button('title'), TIPS.format.id];
        const steps = {};
        // The tip due to be open, and where focus is due: a list where it may be in one of several places.
        const see = async (what, [due, ...ons]) => { const { open: tip, on } = await read(page); steps[what] = { tip, on, ok: tip === due && ons.flat().includes(on) }; return on; };
        const [name, titleName] = [TIPS.format.name, TIPS.title.name];
        const fresh = async () => { await open('page-kit-help-tip'); await page.locator(button('format')).focus(); await page.keyboard.press('Enter'); };

        await open('page-kit-help-tip');
        await page.locator(button('format')).hover();
        await see('hover', [null, null]);
        await tab();
        await see('focus alone', [null, name]);
        await page.keyboard.press('Enter');
        await see('opened', ['format', name]);
        await tab();
        await see('on to its link', ['format', LINK]);
        await tab();
        await see('on past it', [null, 'Save the example']);
        await open('page-kit-help-tip');
        await page.locator(mark).focus();
        await page.keyboard.press('Enter');
        await see('the other opened', ['title', titleName]);
        await tab(true);
        await see('back before it', [null, 'Title']);

        await fresh();
        await page.keyboard.press('Escape');
        await see('Escape on the "?"', [null, name]);
        await fresh();
        await tab();
        await page.keyboard.press('Escape');
        await see('Escape on its link', [null, name]);
        await fresh();
        await page.locator(`${words} p`).first().click();
        await see('a press on its words', ['format', null]);
        await page.keyboard.press('Escape');
        await see('Escape with focus nowhere', [null, name]);
        // Focus on another control with the tip still open is what a press not yet let go gives.
        await fresh();
        const save = await page.locator(SAVE).boundingBox();
        await page.mouse.move(save.x + save.width / 2, save.y + save.height / 2);
        await watch(page, SAVE);
        await page.mouse.down();
        const held = await see('a press held on another control', ['format', await onByPress(page, 'Save the example')]);
        await page.keyboard.press('Escape');
        // Where the press gave the control no focus, there is none to leave there, and the "?" has it.
        await see('Escape on another control', [null, held === null ? name : 'Save the example']);
        await page.mouse.up();
        await fresh();
        await page.locator('h1').click();
        await see('a press outside', [null, null]);
        // Presses whose click never comes to the page: one kept by the control it was on, one kept by a control that takes no
        // focus either, as every button in Safari, and one that became a drag.
        await fresh();
        await page.locator(SAVE).evaluate((e) => e.addEventListener('click', (event) => event.stopPropagation()));
        await watch(page, SAVE);
        await page.locator(SAVE).click();
        await page.waitForFunction((id) => document.querySelector(id).hidden, words, { timeout: 2_000 }).catch(() => {});
        await see('a press kept from the page', [null, await onByPress(page, 'Save the example')]);
        await fresh();
        await page.locator(SAVE).evaluate((e) => { e.addEventListener('mousedown', (event) => event.preventDefault()); e.addEventListener('click', (event) => event.stopPropagation()); });
        await page.locator(SAVE).click();
        await page.waitForFunction((id) => document.querySelector(id).hidden, words, { timeout: 2_000 }).catch(() => {});
        await see('a press kept from the page that moves no focus', [null, name]);
        await fresh();
        await page.locator('h1').evaluate((e) => { e.tabIndex = -1; e.draggable = true; });
        await page.locator('h1').hover();
        await page.mouse.down();
        await see('a drag not yet begun', ['format', 'Help tip']);
        await page.mouse.move(400, 300, { steps: 5 });
        await page.mouse.up();
        await page.waitForFunction((id) => document.querySelector(id).hidden, words, { timeout: 2_000 }).catch(() => {});
        await see('a drag', [null, 'Help tip']);
        record('2.4.3', Object.values(steps).every((s) => s.ok), `the tip opens by a press alone, keeps focus on its button, and closes as focus, Escape or a press leaves it: ${JSON.stringify(steps)}`);
      },
    },
    {
      // What a tip opens is read out (4.1.3): in a polite live region that is there, and empty, before the press, the same
      // element after it, holding the words, with focus left where it was; empty again once it is closed.
      name: 'page-kit-help-tip-announced',
      method: 'j-forms',
      rows: ['4.1.3'],
      run: async ({ page, open, record }) => {
        const seen = [];
        for (const [tip, { id, name, words }] of Object.entries(TIPS)) {
          await open('page-kit-help-tip');
          const region = () => page.evaluate((selector) => {
            const live = document.querySelector(selector).parentElement;
            const same = (window.__live ??= live) === live;
            return { same, live: live.getAttribute('aria-live'), says: live.innerText.trim() };
          }, id);
          const before = await region();
          await page.locator(button(tip)).focus();
          await page.keyboard.press('Enter');
          const [after, { on }] = [await region(), await read(page)];
          await page.keyboard.press('Enter');
          const closed = await region();
          seen.push({ tip, before, after, on, closed, ok: [before, after, closed].every((r) => r.same && r.live === 'polite') && before.says === '' && after.says.startsWith(words[0]) && on === name && closed.says === '' });
        }
        record('4.1.3', seen.every((s) => s.ok), `each tip's words come in a live region that was there and empty, focus staying on its button: ${JSON.stringify(seen)}`);
      },
    },
  ],
});
