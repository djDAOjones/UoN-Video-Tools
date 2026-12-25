// The opening panel's declarations (UVT-41), which page-kit.mjs joins to its own: shared/gallery/parts/disclosure.tsx,
// closed and, where the page's address asks for it, open, in each scheme and between them each language.
/* global document, window, Event, getComputedStyle, matchMedia, requestAnimationFrame -- in the callbacks page.evaluate runs in the browser */
import { measure } from './mends.mjs';

const ABOUT = '#example-about';
const ON_STEP = '.step .disclosure';
const summary = (panel) => `${panel} > summary`;
const LEAD = 'main > section > p a';
const HELP = `${ABOUT} a`;
const languageButton = (tag) => `.language-switcher button[lang="${tag}"]`;
const NAMES = { 'en-GB': 'English', 'zh-Hans': '中文', 'ms-MY': 'Bahasa Malaysia' };
const LINES = 'kind: example address: https://example.org/a-long-folder-name/a-long-folder-name/a-long-folder-name/a-long-folder-name/a-long-folder-name/a-long-folder-name/example';

// The section's words in each language, as shared/gallery/parts/disclosure.tsx and words.ts have them.
const WORDS = {
  'en-GB': {
    label: 'Page language', switched: 'Page language: English.', leads: ['Before you start, read', 'what the example keeps', '.'],
    about: 'About this example', first: 'The example is made on this computer. Nothing you type is sent anywhere.',
    second: ['If something is wrong, see', 'the page about getting help with the example', ', which has the answers people ask for most.'],
    heading: 'What it keeps', points: ['The language you chose.', 'Nothing else.'],
    step: 'Make the example', made: 'What is written down about the example while it is being made', text: 'These lines are kept as they were written:',
  },
  'zh-Hans': {
    label: '页面语言', switched: '页面语言：中文。', leads: ['开始之前，请阅读', '示例会保留什么', '。'],
    about: '关于此示例', first: '示例在这台计算机上制作。您输入的内容不会发送到任何地方。',
    second: ['如果出现问题，请参阅', '有关获取示例帮助的页面', '，其中有最常见问题的答案。'],
    heading: '保留的内容', points: ['您选择的语言。', '没有其他内容。'],
    step: '制作示例', made: '制作示例时记录的有关该示例的内容', text: '这些行按原样保留：',
  },
  'ms-MY': {
    label: 'Bahasa halaman', switched: 'Bahasa halaman: Bahasa Malaysia.', leads: ['Sebelum anda bermula, baca', 'apa yang disimpan oleh contoh', '.'],
    about: 'Tentang contoh ini', first: 'Contoh ini dibuat pada komputer ini. Apa yang anda taip tidak dihantar ke mana-mana.',
    second: ['Jika ada yang tidak kena, lihat', 'halaman tentang mendapatkan bantuan untuk contoh', ', yang mempunyai jawapan yang paling kerap ditanya.'],
    heading: 'Apa yang disimpan', points: ['Bahasa yang anda pilih.', 'Tiada yang lain.'],
    step: 'Buat contoh', made: 'Apa yang dicatat tentang contoh semasa ia sedang dibuat', text: 'Baris ini disimpan seperti yang ditulis:',
  },
};

// The states: both panels closed, or the first opened by the address and the second by a press. The closed ones' first
// panel holds no link: Chrome gives what is in a closed panel a size, so the pack's Tab walk counts a link there as one
// to be reached and its label check finds one with no name, though it is rightly neither reached nor named. The order
// journey walks past a closed panel that holds one.
const FORMS = {
  'page-kit-disclosure': { scheme: 'light', lang: 'en-GB', open: false },
  'page-kit-disclosure-dark': { scheme: 'dark', lang: 'ms-MY', open: false },
  'page-kit-disclosure-open': { scheme: 'light', lang: 'en-GB', open: true },
  'page-kit-disclosure-open-dark': { scheme: 'dark', lang: 'zh-Hans', open: true },
};

const quoted = (text) => (/[:"]|^[,[\]{}]/.test(text) ? JSON.stringify(text) : text);
const linked = (indent, [before, link, after], url) => `${indent}- paragraph:
${indent}  - text: ${quoted(before)}
${indent}  - link "${link}":
${indent}    - /url: ${url}
${indent}  - text: ${quoted(after)}`;
// The sentence whose link is words alone, a space each side of them where the language has one.
const joined = ([before, link, after], lang) => `${before}${lang === 'zh-Hans' ? '' : ' '}${link}${after}`;
// Captured with Playwright's ariaSnapshot from the gate's own build, 2026-12-24, and reviewed against the section: a
// panel is a group, its heading there open or shut, at the level of its place, and its words only when it is open.
const snapshot = ({ lang, about, made, link, switched = '' }) => {
  const w = WORDS[lang];
  return `
- main:
  - heading "Opening panel" [level=1]
  - group "${w.label}":
    - text: ${w.label}
${Object.values(NAMES).map((name) => `    - button "${name}"`).join('\n')}
    - status${switched && `: ${quoted(switched)}`}
${linked('  ', w.leads, `"${ABOUT}"`)}
  - group:
    - heading "${w.about}" [level=2]${about ? `
    - paragraph: ${w.first}
${link ? linked('    ', w.second, 'https://example.org/help') : `    - paragraph: ${quoted(joined(w.second, lang))}`}
    - heading "${w.heading}" [level=3]
    - list:
${w.points.map((point) => `      - listitem: ${point}`).join('\n')}` : ''}
  - region "1. ${w.step}":
    - heading "1. ${w.step}" [level=3]
    - group:
      - heading "${w.made}" [level=4]${made ? `
      - paragraph: ${quoted(w.text)}
      - text: ${quoted(LINES)}` : ''}`;
};

const isOpen = (page, panel) => page.locator(panel).evaluate((e) => e.open);
// A link followed is done with: the browser takes focus off the page as it follows one, and only then is it known where
// focus ends.
const followed = (page) => page.evaluate(() => new Promise((done) => {
  let frames = 10;
  const next = () => { frames -= 1; if (frames) requestAnimationFrame(next); else done(); };
  requestAnimationFrame(next);
}));
// The focused control: a panel's summary by the panel's place, any other by its words; null on the page itself.
const reached = (page) => page.evaluate(() => {
  const e = document.activeElement;
  if (!e || e === document.body) return null;
  return e.tagName === 'SUMMARY' ? `panel ${[...document.querySelectorAll('summary')].indexOf(e) + 1}` : e.textContent.trim();
});

// What is not as the styles have it, in words, in whatever width, scheme or forced colours that check has: the mark that
// a panel opens is drawn and turns, its summary is a whole target across the panel, a panel on a step is told from it,
// and nothing in an open one is wider than it.
const faults = async (page, open) => {
  const seen = await page.evaluate((panels) => panels.map((selector) => {
    const e = document.querySelector(selector);
    const [bar, mark] = [e.querySelector('summary').getBoundingClientRect(), getComputedStyle(e.querySelector('summary'), '::before')];
    const [a, b] = mark.transform.match(/-?[\d.]+/g)?.map(Number) ?? [];
    return {
      selector, open: e.open, high: bar.height, across: Math.abs(bar.width - e.clientWidth) < 1,
      turned: Math.round((Math.atan2(b, a) * 180) / Math.PI), drawn: mark.content !== 'none' && parseFloat(mark.borderRightWidth) >= 2 && parseFloat(mark.borderBottomWidth) >= 2,
      wide: [...e.querySelectorAll('.disclosure-body *')].filter((x) => x.scrollWidth > x.clientWidth + 1 && x.clientWidth > 0).map((x) => x.tagName),
    };
  }), [ABOUT, ON_STEP]);
  const wrong = seen.filter((p) => p.open !== open || p.high < 44 || !p.across || !p.drawn || p.turned !== (open ? 45 : -45) || p.wide.length).map((p) => JSON.stringify(p));
  if (await page.evaluate(() => matchMedia('(forced-colors: active)').matches)) return wrong;
  const [step, panel] = await measure(page, ['.step', ON_STEP]);
  if (step.ground === panel.ground) wrong.push("a panel on a step has the step's own ground");
  if (panel.edge < 3) wrong.push(`a panel's edge on a step is ${panel.edge.toFixed(2)}:1`);
  return wrong;
};

// An open state is reached by its address, changed once the page is there (the journey opens the page at it), which puts
// focus on the panel; the second panel is pressed open. Focus then goes back to the top, where the gate's walk begins.
const prove = (open, toTop) => async (page) => {
  await page.locator(ABOUT).waitFor();
  if (open) {
    // One look, once the page has heard its address change and drawn since, with no clock of its own (UVT-52). A panel not
    // on the page then has not opened: a locator would wait for it to come back.
    await page.evaluate((hash) => new Promise((done) => {
      window.addEventListener('hashchange', () => done(), { capture: true, once: true });
      window.location.hash = hash;
    }), ABOUT);
    await followed(page);
    if (!(await page.evaluate((selector) => document.querySelector(selector)?.open === true, ABOUT))) throw new Error('the address did not open the panel');
    await page.locator(summary(ON_STEP)).click();
    await page.evaluate(() => window.scrollTo(0, 0));
    await toTop(page);
  }
  const wrong = await faults(page, open);
  if (wrong.length) throw new Error(`the panels are not drawn as they should be: ${wrong.join('; ')}`);
};

const press = (panel, opens) => ({
  name: `${opens ? 'open' : 'close'} the ${panel === ABOUT ? 'first panel' : 'panel on the step'} and put it back, its words shown whole only while it is open`,
  run: async ({ page }) => {
    const words = page.locator(`${panel} .disclosure-body p`).first();
    const seen = [];
    for (let i = 0; i < 2; i += 1) {
      await page.locator(summary(panel)).click();
      const [open, shown] = [await isOpen(page, panel), await words.isVisible()];
      const [inside, around] = open ? [await words.boundingBox(), await page.locator(panel).boundingBox()] : [];
      seen.push({ open, shown, whole: !open || (inside.height > 0 && inside.x >= around.x && inside.x + inside.width <= around.x + around.width) });
    }
    return seen.every((s) => s.open === s.shown && s.whole) && seen[0].open === opens && seen[1].open === !opens;
  },
});
const follow = {
  name: 'be brought to the first panel, open, by the link that leads to it',
  run: async ({ page }) => {
    await page.locator(LEAD).click();
    await followed(page);
    return (await isOpen(page, ABOUT)) && (await reached(page)) === 'panel 1';
  },
};

export const disclosure = ({ path, setup, toTop, same }) => ({
  states: Object.entries(FORMS).map(([name, { scheme, lang, open }]) => {
    const drawn = { lang, about: open, made: open, link: open };
    const other = lang === 'ms-MY' ? 'zh-Hans' : 'ms-MY';
    return {
      name,
      path: path('disclosure', `&lang=${lang}${open ? '' : '&link=none'}`),
      setup: setup(scheme, prove(open, toTop)),
      snapshot: snapshot(drawn),
      keeps: {
        content: [
          'h1', '.language-switcher legend', ...Object.keys(NAMES).map(languageButton), 'main > section > p', LEAD, `${ABOUT} h2`, '.step-title', `${ON_STEP} h4`,
          ...(open ? [`${ABOUT} p:nth-of-type(1)`, `${ABOUT} p:nth-of-type(2)`, HELP, `${ABOUT} h3`, `${ABOUT} li:nth-child(1)`, `${ABOUT} li:nth-child(2)`, `${ON_STEP} p`, `${ON_STEP} pre`] : []),
        ],
        cues: ['.language-switcher [aria-current="true"]'],
        functions: [press(ABOUT, !open), press(ON_STEP, !open), follow],
      },
      interactions: [
        { name: `${open ? 'close' : 'open'} the first panel`, run: ({ page }) => page.locator(summary(ABOUT)).click(), snapshot: snapshot({ ...drawn, about: !open }) },
        { name: `${open ? 'close' : 'open'} the panel on the step`, run: ({ page }) => page.locator(summary(ON_STEP)).click(), snapshot: snapshot({ ...drawn, made: !open }) },
        { name: `choose ${NAMES[other]}`, run: ({ page }) => page.locator(languageButton(other)).click(), snapshot: snapshot({ ...drawn, lang: other, switched: WORDS[other].switched }) },
      ],
    };
  }),
  keyboardFunctions: [
    ...[['Enter', ABOUT, 'panel 1'], ['Space', ON_STEP, 'panel 2']].map(([key, panel, name]) => ({
      name: `page-kit-disclosure-${key.toLowerCase()}`,
      state: 'page-kit-disclosure',
      steps: [{ focus: summary(panel) }, { press: key }],
      check: async ({ page }) => (await isOpen(page, panel)) && (await reached(page)) === name,
    })),
    {
      name: 'page-kit-disclosure-close',
      state: 'page-kit-disclosure-open',
      steps: [{ focus: summary(ABOUT) }, { press: 'Enter' }],
      check: async ({ page }) => !(await isOpen(page, ABOUT)) && (await isOpen(page, ON_STEP)),
    },
  ],
  journeys: [
    {
      // Tab goes down the page, past a closed panel's words and into an open one's (2.4.3). The address opens its panel
      // on loading and when it changes, by a link pressed, pressed again once the panel was closed, or typed; and brings
      // the reader to it, focus on its summary, the outline whole in the window. Another address opens nothing.
      name: 'page-kit-disclosure-order',
      method: 'j-order',
      rows: ['2.4.3'],
      run: async ({ page, open, record, tab }) => {
        const walked = [];
        const walks = [...Object.entries(FORMS), ['a closed panel that holds a link', { lang: 'en-GB', open: false }]];
        for (const [state, form] of walks) {
          if (state in FORMS) await open(state);
          else {
            await page.goto('about:blank');
            await page.goto(path('disclosure', '&lang=en-GB'));
            await page.locator(HELP).waitFor({ state: 'attached' });
          }
          const w = WORDS[form.lang];
          const due = [...Object.values(NAMES), w.leads[1], 'panel 1', ...(form.open ? [w.second[1]] : []), 'panel 2'];
          const got = [];
          for (let i = 0; i < due.length; i += 1) {
            await tab();
            got.push(await reached(page));
          }
          // What Tab passes a screen reader passes too: a link in a closed panel is in neither's way.
          const links = await page.locator(ABOUT).getByRole('link').count();
          walked.push({ state, ok: same(got, due) && links === (form.open ? 1 : 0), got, links });
        }
        const arrived = async () => {
          await followed(page);
          return page.evaluate(landed, ABOUT);
        };
        const landed = (selector) => {
          const panel = document.querySelector(selector);
          const [bar, style] = [panel.querySelector('summary').getBoundingClientRect(), getComputedStyle(panel.querySelector('summary'))];
          const room = parseFloat(style.outlineWidth) + parseFloat(style.outlineOffset);
          return { open: panel.open, focused: document.activeElement === panel.querySelector('summary'), whole: bar.top - room >= 0 && bar.bottom + room <= window.innerHeight };
        };
        const brought = { open: true, focused: true, whole: true };
        // A window too short to show the first panel's summary from the top, so a panel not scrolled to is not whole.
        await page.setViewportSize({ width: 1280, height: 180 });
        const asked = {};
        await page.goto('about:blank');
        await page.goto(path('disclosure', ABOUT));
        await page.locator(ABOUT).waitFor();
        asked.loading = await arrived();
        // As on a page drawn once the browser has looked for the address: nothing but the panel brings the reader to it.
        await toTop(page);
        await page.evaluate(() => { window.scrollTo(0, 0); window.dispatchEvent(new Event('hashchange')); });
        asked.late = await arrived();
        // The same address with a character of it encoded, as a browser writes one that is not English.
        await page.goto('about:blank');
        await page.goto(path('disclosure', ABOUT.replace('-', '%2D')));
        await page.locator(ABOUT).waitFor();
        asked.encoded = await arrived();
        await page.goto('about:blank');
        await page.goto(path('disclosure'));
        await page.locator(ABOUT).waitFor();
        const before = await arrived();
        await page.evaluate(() => { window.location.hash = '#example-step'; });
        await page.waitForFunction(() => window.location.hash === '#example-step');
        const another = await arrived();
        await page.locator(LEAD).focus();
        await page.keyboard.press('Enter');
        await page.waitForFunction((selector) => document.querySelector(selector).open, ABOUT, { timeout: 2_000 }).catch(() => {});
        asked.link = await arrived();
        await page.keyboard.press('Enter');
        const closed = await arrived();
        await page.locator(LEAD).focus();
        await page.keyboard.press('Enter');
        await page.waitForFunction((selector) => document.querySelector(selector).open, ABOUT, { timeout: 2_000 }).catch(() => {});
        asked.again = await arrived();
        // Pressed where what is round it keeps the press from the page, and where it is for the whole window, which this
        // is; a link for another tab, by its own word or the page's, and one refused, leave the panel closed.
        const pressed = async (kind) => {
          await page.locator(ABOUT).evaluate((e) => { e.open = false; });
          await page.locator(LEAD).evaluate((e, how) => {
            if (how === 'kept') e.parentElement.addEventListener('click', (event) => event.stopPropagation(), { once: true });
            if (how === 'refused') e.addEventListener('click', (event) => event.preventDefault(), { once: true });
            e.target = { 'another tab': 'example-tab', 'the whole window': '_top' }[how] ?? '';
            if (how === "the page's own tab") document.head.appendChild(document.createElement('base')).target = 'example-tab';
            e.focus();
          }, kind);
          const tab = kind.endsWith('tab') ? page.context().waitForEvent('page') : null;
          await page.keyboard.press('Enter');
          await (await tab)?.close();
          const seen = await arrived();
          await page.evaluate(() => document.querySelector('base')?.remove());
          return seen;
        };
        asked.kept = await pressed('kept');
        asked.top = await pressed('the whole window');
        const [elsewhere, based, refused] = [await pressed('another tab'), await pressed("the page's own tab"), await pressed('refused')];
        const ok = walked.every((w) => w.ok) && Object.values(asked).every((a) => same(a, brought)) && [before, another, closed, elsewhere, based, refused].every((a) => !a.open);
        record('2.4.3', ok, `Tab reaches each control in order, an open panel's among them, and the address opens its panel and brings the reader to it: ${JSON.stringify({ walked, asked, before, another, closed, elsewhere, based, refused })}`);
      },
    },
    {
      // A change of language leaves each panel as the reader set it, whichever is open, in the same document, focus on the
      // button pressed (3.2.2); and focus passing over a panel opens nothing (3.2.5).
      name: 'page-kit-disclosure-language',
      method: 'keyboard',
      rows: ['3.2.2', '3.2.5'],
      run: async ({ page, open, record, tab }) => {
        await open('page-kit-disclosure');
        const set = async () => [await isOpen(page, ABOUT), await isOpen(page, ON_STEP)];
        for (let i = 0; i < 6; i += 1) await tab();
        const passed = [await reached(page), ...(await set())];
        const changes = [];
        for (const [tag, panel] of [['zh-Hans', ABOUT], ['ms-MY', ON_STEP], ['en-GB', ABOUT]]) {
          await page.locator(summary(panel)).focus();
          await page.keyboard.press('Enter');
          const before = await set();
          await page.locator(languageButton(tag)).focus();
          await page.keyboard.press('Enter');
          changes.push({ tag, before, after: await set(), title: await page.locator(`${ABOUT} h2`).textContent(), on: await reached(page) });
        }
        const kept = changes.every((c) => same(c.after, c.before) && c.title === WORDS[c.tag].about && c.on === NAMES[c.tag]);
        const varied = same(changes.map((c) => c.before), [[true, false], [true, true], [false, true]]);
        record('3.2.2', kept && varied, `each panel is as the reader left it after a change of language: ${JSON.stringify(changes)}`);
        record('3.2.5', same(passed, ['panel 2', false, false]), `focus passing over the panels opened none: ${JSON.stringify(passed)}`);
      },
    },
  ],
});
