// The progress bar's declarations (UVT-39), which page-kit.mjs joins to its own: shared/gallery/parts/progress-bar.tsx,
// in each language and, between them, each scheme. The gate measures no bar's edge or fill, so a state's setup reads
// both from the page as it is drawn, in whatever width, scheme or forced colours that check has.
/* global document, window, getComputedStyle, OffscreenCanvas, createImageBitmap, fetch, MutationObserver -- in the callbacks page.evaluate runs in the browser */
const BAR = '.progress-bar progress';
const MOVING = 'main > section > .progress-bar';
const STATUS = 'main [role="status"]';
const BUTTON = 'main p > button';

// Each form's words, as the section has them: the four bars at rest, in order, then the one a press moves on.
const FORMS = {
  'page-kit-progress-bar': {
    lang: 'en-GB', scheme: 'light', headings: ['Each state', 'A job that moves on'], step: 'Make the example', press: 'Move it on', moving: 'Saving the example',
    bars: [
      ['Getting the example ready', 'This may take a minute.'],
      ['Waiting to make the example', 'Not started yet.'],
      ['Making the example at the size you chose, with its title, the lines beneath it and its ending', '40% done. Keep this page open.'],
      ['The example is made', 'All done.'],
    ],
    points: [['Finding room for it.', ''], ['50% saved.', 'Half of the example is saved.'], ['100% saved.', 'The example is saved.']],
  },
  'page-kit-progress-bar-zh-hans': {
    lang: 'zh-Hans', scheme: 'light', headings: ['各种状态', '逐步进行的任务'], step: '制作示例', press: '继续', moving: '正在保存示例',
    bars: [
      ['正在准备示例', '这可能需要一分钟。'],
      ['等待制作示例', '尚未开始。'],
      ['正在按照您选择的大小制作示例，其中包括标题、标题下方的几行文字以及结尾的最后一行文字', '已完成 40%。请保持此页面打开。'],
      ['示例已制作', '全部完成。'],
    ],
    points: [['正在查找空间。', ''], ['已保存 50%。', '示例已保存一半。'], ['已保存 100%。', '示例已保存。']],
  },
  'page-kit-progress-bar-ms-my': {
    lang: 'ms-MY', scheme: 'dark', headings: ['Setiap keadaan', 'Kerja yang bergerak maju'], step: 'Buat contoh', press: 'Teruskan', moving: 'Menyimpan contoh',
    bars: [
      ['Menyediakan contoh', 'Ini mungkin mengambil masa seminit.'],
      ['Menunggu untuk membuat contoh', 'Belum bermula.'],
      ['Membuat contoh dalam saiz yang anda pilih, dengan tajuknya, baris di bawahnya dan penamatnya', '40% siap. Biarkan halaman ini terbuka.'],
      ['Contoh sudah dibuat', 'Semuanya siap.'],
    ],
    points: [['Mencari ruang untuknya.', ''], ['50% disimpan.', 'Separuh daripada contoh telah disimpan.'], ['100% disimpan.', 'Contoh telah disimpan.']],
  },
};

// How a bar is drawn, from its own pixels against the ground around it: whether its edge shows at 3:1 on all four sides;
// how much of its middle row does, and how many times that row changes between fill and ground; whether the row opens
// filled, and is filled somewhere in every tenth of it; and how much of it is a third colour, neither one nor the other.
const drawing = async (page, bar) => {
  await bar.scrollIntoViewIfNeeded();
  const box = await bar.boundingBox();
  const [x, y] = [Math.round(box.x) - 4, Math.round(box.y) - 4];
  const clip = { x, y, width: Math.round(box.x + box.width) + 4 - x, height: Math.round(box.y + box.height) + 4 - y };
  const png = await page.screenshot({ clip, animations: 'disabled', caret: 'hide', scale: 'css' });
  return page.evaluate(async (base64) => {
    const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${base64}`)).blob());
    const { width: w, height: h } = image;
    const context = new OffscreenCanvas(w, h).getContext('2d');
    context.drawImage(image, 0, 0);
    const { data } = context.getImageData(0, 0, w, h);
    const light = (px, py) => [0, 1, 2].map((i) => data[(py * w + px) * 4 + i] / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
    const ground = light(0, 0);
    const against = (px, py) => { const [hi, lo] = [light(px, py), ground].sort((a, b) => b - a); return (hi + 0.05) / (lo + 0.05); };
    const shows = (px, py) => against(px, py) >= 3;
    // The bar's box begins four pixels in; its edge is the first of them.
    const along = (from, to) => Array.from({ length: to - from }, (_, i) => from + i);
    const across = along(5, w - 5);
    const down = along(5, h - 5);
    const row = across.map((px) => shows(px, h >> 1));
    return {
      edge: across.every((px) => shows(px, 4) && shows(px, h - 5)) && down.every((py) => shows(4, py) && shows(w - 5, py)),
      share: row.filter(Boolean).length / row.length,
      changes: row.filter((filled, i) => i > 0 && filled !== row[i - 1]).length,
      opens: row[0],
      throughout: along(0, 10).every((tenth) => row.slice(Math.floor((tenth * row.length) / 10), Math.floor(((tenth + 1) * row.length) / 10)).includes(true)),
      third: across.filter((px, i) => !row[i] && against(px, h >> 1) > 1.05).length,
    };
  }, png.toString('base64'));
};
// A bar drawn as the share it is given: nothing in it, filled from its start to that share, filled whole, or hatched.
// One pixel may be neither fill nor ground, where the fill ends between two; the hatching's slanted edges are such pixels.
const isDrawnAs = ({ edge, share, changes, opens, throughout, third }, value) => edge && (value === null
  ? share > 0.2 && share < 0.8 && changes > 20 && throughout
  : Math.abs(share - value) < 0.02 && changes === (value === 0 || value === 1 ? 0 : 1) && opens === value > 0 && third <= 1);
// The share the browser gives a screen reader, null where it says the length is not known.
const share = (bar) => bar.evaluate((e) => (e.position < 0 ? null : e.position));
// All a bar is given: nothing that would say more than its name, its description and its share.
const GIVEN = ['aria-describedby', 'aria-labelledby', 'class', 'max'];
// The page's live regions: the one status line, polite by its role alone.
const live = (page) => page.locator('[aria-live], [role="status"], [role="alert"], [role="log"], output').evaluateAll((all) => all.map((e) => `${e.getAttribute('role')} ${e.getAttribute('aria-live')}`));
const ONE_STATUS = ['status null'];

const RESTING = [null, 0, 0.4, 1];
const MOVES = [null, 0.5, 1];

// Every bar drawn as it stands; its words the page's own and no others, whole and in view; and its share the browser's.
const prove = ({ lang, bars, moving, points }) => async (page) => {
  await page.locator(BUTTON).waitFor();
  const wrong = [];
  const said = await page.evaluate(() => ({
    lang: document.documentElement.lang,
    bars: [...document.querySelectorAll('.progress-bar')].map((e) => {
      const bar = e.querySelector('progress');
      return {
        words: [...e.children].filter((child) => child !== bar).map((child) => child.textContent),
        named: bar.getAttribute('aria-labelledby') === e.firstElementChild.id,
        described: bar.getAttribute('aria-describedby') === e.lastElementChild.id,
        // Words cut short: wider or taller than the box they are drawn in, or held to one line.
        cut: [...e.children].some((child) => child !== bar && (child.scrollWidth > child.clientWidth + 1 || child.scrollHeight > child.clientHeight + 1 || getComputedStyle(child).whiteSpace !== 'normal')),
        given: bar.getAttributeNames().sort(),
      };
    }),
  }));
  const expected = [...bars, [moving, points[0][0]]].map((words, i) => ({ words, named: true, described: true, cut: false, given: [...RESTING, MOVES[0]][i] === null ? GIVEN : [...GIVEN, 'value'] }));
  if (said.lang !== lang || JSON.stringify(await live(page)) !== JSON.stringify(ONE_STATUS) || JSON.stringify(said.bars) !== JSON.stringify(expected)) wrong.push(`the page is ${JSON.stringify(said)}`);
  for (const [i, value] of [...RESTING, MOVES[0]].entries()) {
    const bar = page.locator(BAR).nth(i);
    const drawn = await drawing(page, bar);
    if (!isDrawnAs(drawn, value) || (await share(bar)) !== value) wrong.push(`bar ${i + 1}, at ${value}, is drawn ${JSON.stringify(drawn)}`);
  }
  if (wrong.length) throw new Error(`the progress bars are not drawn: ${wrong.join('; ')}`);
  await page.evaluate(() => window.scrollTo(0, 0));
};

// Written from shared/gallery/parts/progress-bar.tsx: the bars in their step, each named by its label, then the one that
// moves, its status line and its button.
const barLines = (indent, [label, help]) => `${indent}- paragraph: ${label}
${indent}- progressbar "${label}"
${indent}- paragraph: ${help}`;
const snapshot = ({ headings, step, press, moving, bars, points }, at) => `- main:
  - heading "Progress bar" [level=1]
  - heading "${headings[0]}" [level=2]
  - region "1. ${step}":
    - heading "1. ${step}" [level=3]
${bars.map((bar) => barLines('    ', bar)).join('\n')}
  - heading "${headings[1]}" [level=2]
${barLines('  ', [moving, points[at][0]])}
  - status${points[at][1] && `: ${points[at][1]}`}
  - paragraph:
    - button "${press}"`;

const KEEPS = {
  content: ['h1', 'h2 >> nth=0', 'h2 >> nth=1', '.step-title', ...[1, 2, 3, 4].flatMap((n) => ['p:first-child', 'progress', 'p:last-child'].map((part) => `.step > :nth-child(${n + 1}) > ${part}`)), ...['p:first-child', 'progress', 'p:last-child'].map((part) => `${MOVING} > ${part}`), BUTTON],
  cues: [1, 2, 3, 4].map((n) => `.step > :nth-child(${n + 1}) > progress`).concat(`${MOVING} > progress`),
};

export const progressBar = ({ path, setup, same, focused }) => ({
  states: Object.entries(FORMS).map(([name, form]) => ({
    name,
    path: path('progress-bar', `&lang=${form.lang}`),
    setup: setup(form.scheme, prove(form)),
    snapshot: snapshot(form, 0),
    keeps: KEEPS,
    interactions: [{ name: 'move it on', run: async ({ page }) => { await page.locator(BUTTON).click(); }, snapshot: snapshot(form, 1) }],
  })),
  keyboardFunctions: [
    {
      name: 'page-kit-progress-bar-move-on',
      state: 'page-kit-progress-bar',
      steps: [{ focus: BUTTON }, { press: 'Enter' }],
      check: async ({ page }) => (await page.locator(STATUS).textContent()) === FORMS['page-kit-progress-bar'].points[1][1] && (await focused(page)) === 'Move it on',
    },
  ],
  journeys: [
    {
      // A job from its start to its end and back to its start, in each language: the same bar, drawn as it goes, its words
      // with it, and of unknown length again at the last; and the page's one status line is given each point's words once,
      // the bar none, with focus left on the button.
      name: 'page-kit-progress-bar-moves',
      method: 'j-forms',
      rows: ['4.1.3'],
      run: async ({ page, open, record, expect }) => {
        const seen = [];
        for (const [state, { moving, press, points }] of Object.entries(FORMS)) {
          await open(state);
          const bar = page.getByRole('progressbar', { name: moving, exact: true });
          await page.evaluate(([barAt, statusAt]) => {
            const [node, status] = [document.querySelector(barAt), document.querySelector(statusAt)];
            window.__bar = node;
            window.__heard = [];
            new MutationObserver(() => window.__heard.push(status.textContent)).observe(status, { childList: true, characterData: true, subtree: true });
          }, [`${MOVING} > progress`, STATUS]);
          const at = [];
          for (const [i, [help]] of [...points, points[0]].entries()) {
            const value = [...MOVES, MOVES[0]][i];
            if (i > 0) await page.locator(BUTTON).press('Enter');
            await expect(bar).toHaveAccessibleDescription(help);
            const drawn = await drawing(page, bar);
            at.push({ drawn: isDrawnAs(drawn, value) && (await share(bar)) === value, stayed: await bar.evaluate((e) => e === window.__bar), live: await live(page), on: i === 0 ? press : await focused(page) });
          }
          seen.push({ state, at, heard: await page.evaluate(() => window.__heard), expected: [...points.slice(1), points[0]].map(([, says]) => says), press });
        }
        const ok = seen.every(({ at, heard, expected, press }) => same(heard, expected) && at.every((point) => point.drawn && point.stayed && same(point.live, ONE_STATUS) && point.on === press));
        record('4.1.3', ok, `the page's one status line, polite, is given each point's words once, focus stays, and the bar, the same one throughout, moves without a word: ${JSON.stringify(seen)}`);
      },
    },
  ],
});
