// The mends' declarations (UVT-25, stage 5), which page-kit.mjs joins to its own: shared/gallery/parts/mends.tsx, in each
// scheme. The gate measures its live words, targets and focus like any state's. What the gate lets pass, a locked
// control's faint words among it, and what each mend changed, the state's setup proves first.
/* global document, window, getComputedStyle, innerWidth, matchMedia -- in the callbacks page.evaluate runs in the browser */
const KINDS = ['primary', 'secondary', 'tertiary', 'danger'];
const LABELS = { primary: 'Make the example', secondary: 'Save a copy', tertiary: 'Look at it first', danger: 'Delete the example' };

// The contrast of an element's words on the ground behind them, its edge's on the ground around it, both colours whole and
// nothing of it faded; in the page, as it is drawn at that moment.
export const measure = (page, selectors) => page.evaluate((all) => {
  const channels = (colour) => { const [r, g, b, a = 1] = colour.match(/[\d.]+/g).map(Number); return { rgb: [r, g, b], a }; };
  const light = ({ rgb }) => rgb.map((v) => v / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
  const ground = (e) => { for (let p = e; p; p = p.parentElement) { const c = channels(getComputedStyle(p).backgroundColor); if (c.a === 1) return c; } return channels('rgb(255, 255, 255)'); };
  const ratio = (a, b) => { const [hi, lo] = [light(a), light(b)].sort((x, y) => y - x); return a.a === 1 ? (hi + 0.05) / (lo + 0.05) : 0; };
  return all.map((selector) => {
    const e = document.querySelector(selector);
    const style = getComputedStyle(e);
    let whole = true;
    for (let p = e; p; p = p.parentElement) whole &&= getComputedStyle(p).opacity === '1';
    return { selector, ground: ground(e).rgb.join(), words: whole ? ratio(channels(style.color), ground(e)) : 0, edge: whole ? ratio(channels(style.borderTopColor), ground(e.parentElement)) : 0 };
  });
}, selectors);

// What is not as a mend has it, in words; none where all is well.
const faults = async (page) => {
  const out = await page.evaluate((kinds) => {
    const wrong = [];
    const style = (selector) => getComputedStyle(document.querySelector(selector));
    const expect = (ok, what) => { if (!ok) wrong.push(what); };
    const title = style('.step .notification-title');
    const heading = style('.step .notification h4');
    expect(heading.fontSize === title.fontSize && heading.fontWeight === title.fontWeight && heading.fontFamily === title.fontFamily, `a notice's heading is ${heading.fontWeight} ${heading.fontSize}, its title ${title.fontWeight} ${title.fontSize}`);
    const items = [...document.querySelectorAll('.step .notification li')].map((e) => e.getBoundingClientRect());
    expect(style('.step .notification ul').listStyleType === 'none' && items.length === 2 && items[1].top - items[0].bottom >= 8, "a notice's list is not spaced");
    expect(style('#chinese').fontFamily.includes('PingFang SC'), 'the Chinese passage has no Chinese face');
    for (const kind of kinds) expect(style(`#locked-${kind}`).borderTopStyle === 'dashed' && style(`#live-${kind}`).borderTopStyle === 'solid', `the ${kind} button's edge does not show whether it is locked`);
    return wrong;
  }, KINDS);
  // With colours forced the system's own colours stand.
  if (await page.evaluate(() => matchMedia('(forced-colors: active)').matches)) return out;

  const reads = ({ selector, words }, when = '') => { if (words < 7) out.push(`${selector}${when} is ${words.toFixed(2)}:1`); };
  const locked = await measure(page, KINDS.map((kind) => `#locked-${kind}`));
  locked.forEach((button) => { reads(button); if (button.edge < 3) out.push(`${button.selector}'s edge is ${button.edge.toFixed(2)}:1`); });
  (await measure(page, ['#locked-field', 'label[for="locked-field"]', '#locked-field-helper-text'])).forEach((words) => reads(words));
  const [step, notice, question, primary, secondary, danger] = await measure(page, ['.step', '.step .notification', '.step .question', '#live-primary', '#live-secondary', '#live-danger']);
  for (const on of [notice, question]) if (on.ground === step.ground) out.push(`${on.selector} has the step's own ground`);
  if (new Set([primary, secondary, danger].map((button) => button.ground)).size < 3) out.push('the primary, secondary and danger buttons do not have a fill each');
  // The two new buttons as they are drawn at rest, under the pointer and pressed.
  for (const button of [secondary, danger]) {
    reads(button);
    await page.locator(button.selector).hover();
    reads((await measure(page, [button.selector]))[0], ' under the pointer');
    await page.mouse.down();
    reads((await measure(page, [button.selector]))[0], ' pressed');
    await page.mouse.up();
  }
  await page.mouse.move(0, 0);
  return out;
};

// The question takes focus as it appears, so focus is put back at the top, where the gate's walk begins.
const prove = (toTop) => async (page) => {
  await page.locator('.question').waitFor();
  const wrong = await faults(page);
  if (wrong.length) throw new Error(`the mends are not drawn: ${wrong.join('; ')}`);
  await page.evaluate(() => window.scrollTo(0, 0));
  await toTop(page);
};

const buttons = (state) => KINDS.map((kind) => `  - button "${LABELS[kind]}"${state}`).join('\n');
// Written from shared/gallery/parts/mends.tsx and matched by the gate's own build, 2026-12-24: the four buttons, the same locked, the locked field with its help, the step with its
// notice, a region named by its title, its question, a group named by its own, its group with a button, and its status line; and the Chinese passage.
const SNAPSHOT = `- main:
  - heading "Mends" [level=1]
  - heading "Buttons" [level=2]
${buttons('')}
  - heading "Locked controls" [level=2]
${buttons(' [disabled]')}
  - text: Title
  - textbox "Title" [disabled]: Week 1
  - alert
  - text: Locked while the example is made.
  - heading "On a step" [level=2]
  - region "1. Make the example":
    - heading "1. Make the example" [level=3]
    - region "Two things to check first.":
      - paragraph: Two things to check first.
      - paragraph: The example is made without them.
      - heading "What is missing" [level=4]
      - list:
        - listitem: A title, which stands at the top.
        - listitem: An ending, which may be left out.
    - group "Keep the example you made?":
      - paragraph: Keep the example you made?
      - paragraph: Starting again lets go of it.
      - button "Keep it"
      - button "Discard it"
    - group "Ending":
      - text: Ending
      - button "Choose a page"
    - status: The example is ready, and it has not been saved.
  - heading "A passage in Chinese" [level=2]
  - paragraph: 本页面的其余部分为英文。`;

// What UVT-48 mended, as things a person can still do, so that the gate tries each at 320 px (1.4.10) and under every other
// adaptation. The text is doubled as the gate's own check at 200 % doubles it.
const double = (page) => page.evaluate(() => { const root = document.documentElement; root.style.fontSize = `${parseFloat(getComputedStyle(root).fontSize) * 2}px`; });
const answers = {
  name: 'read both answers inside the question, each whole in its button, with the text at twice its size',
  run: async ({ page }) => {
    await double(page);
    return page.evaluate(() => {
      const box = document.querySelector('.question').getBoundingClientRect();
      const buttons = [...document.querySelectorAll('.question-actions button')];
      return buttons.length === 2 && buttons.every((button) => {
        const [edge, words] = [button.getBoundingClientRect(), document.createRange()];
        words.selectNodeContents(button);
        const lines = [...words.getClientRects()];
        return edge.left >= box.left && edge.right <= box.right && lines.length > 0 && lines.every((line) => line.left >= edge.left && line.right <= edge.right && line.top >= edge.top && line.bottom <= edge.bottom);
      });
    });
  },
};
const sideways = {
  name: 'read down the page without scrolling sideways, its hidden status line speaking, with the text at twice its size',
  run: async ({ page }) => {
    await double(page);
    return page.evaluate(() => document.querySelector('.visually-hidden[role="status"]').textContent !== '' && document.documentElement.scrollWidth <= innerWidth);
  },
};
// Reached by the Tab key from the answer before it: a control given focus by a script after a press of the mouse, as the
// state's setup makes one, shows no outline, and then there is nothing here to measure.
const underName = (tabKey) => ({
  name: "see the focus outline of what follows a group's name clear of the name",
  run: async ({ page }) => {
    await page.locator('.question-actions button:nth-child(2)').focus();
    await page.keyboard.press(tabKey(page));
    return page.evaluate(() => {
      const control = document.activeElement;
      const style = getComputedStyle(control);
      const room = parseFloat(style.outlineWidth) + parseFloat(style.outlineOffset);
      const name = control.closest('fieldset').querySelector('legend').getBoundingClientRect();
      return control.id === 'under-a-name' && style.outlineStyle === 'solid' && room >= 2 && control.getBoundingClientRect().top - room >= name.bottom;
    });
  },
});

const keeps = (tabKey) => ({
  content: [
    'h1', ...KINDS.flatMap((kind) => [`#live-${kind}`, `#locked-${kind}`]),
    'label[for="locked-field"]', '#locked-field', '#locked-field-helper-text',
    '#mends-step', '.notification-title', '.notification p:nth-child(2)', '.notification h4', '.notification li:nth-child(1)', '.notification li:nth-child(2)',
    '.question-title', '.question > p:nth-child(2)', '.question-actions button:nth-child(1)', '.question-actions button:nth-child(2)', '.field-group legend', '#under-a-name', '#chinese',
  ],
  functions: [answers, sideways, underName(tabKey)],
});

export const mends = ({ path, setup, toTop, tabKey }) => ({
  states: ['light', 'dark'].map((scheme) => ({
    name: scheme === 'light' ? 'page-kit-mends' : 'page-kit-mends-dark',
    path: path('mends'),
    setup: setup(scheme, prove(toTop)),
    snapshot: SNAPSHOT,
    keeps: keeps(tabKey),
    interactions: [],
  })),
  keyboardFunctions: [],
  journeys: [],
});
