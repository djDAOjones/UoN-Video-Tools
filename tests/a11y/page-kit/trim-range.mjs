// The trim range's declarations (UVT-44), which page-kit.mjs joins to its own: shared/gallery/parts/trim-range.tsx, every
// state of the part on one page, in each scheme. The gate measures no handle or bar, so a state's setup reads both from
// the page as it is drawn, in whatever width, scheme or forced colours that check has, and proves a locked range's
// words, which the gate lets pass. A drag is a real one, by the mouse and by a finger.
import { measure } from './mends.mjs';
/* global document, matchMedia, navigator, window, Event, OffscreenCanvas, createImageBitmap, fetch -- in the callbacks page.evaluate runs in the browser */
const LIVE = '#trim-live';
const [WHOLE, MET, LOCKED] = ['#trim-whole', '#trim-met', '#trim-locked'];
const RANGES = [LIVE, WHOLE, MET, LOCKED];
const [START, END] = [`${LIVE}-start`, `${LIVE}-end`];
const [START_TIME, END_TIME] = ['#trim-start-time', '#trim-end-time'];
const [RESULT, TOLD] = ['#trim-result', '#trim-told'];
const USE_WHOLE = '.step[aria-labelledby="trim-step"] button';

const VIDEO = 130.46;
const KEEP = 3;
const HELP = 'Move a handle, or type a time below.';
const FORM = 'Minutes and seconds, like 1:05.5, or seconds, like 65.5.';
const REASON = 'Locked while the video is made.';
const NOT_A_TIME = `That is not a time. ${FORM}`;

// The target's floor, half of it and a lane's edge, in CSS px: a handle's middle runs from half a target inside one end
// of its lane to half a target inside the other.
const [TARGET, HALF, EDGE] = [44, 22, 1];

// A handle as the page has it: its exact time, the words it says, the length it runs over, and its lane.
const handle = (page, selector) => page.locator(selector).evaluate((e) => {
  const { x, y, width, height } = e.getBoundingClientRect();
  return { seconds: e.valueAsNumber, says: e.getAttribute('aria-valuetext'), length: Number(e.max), locked: e.disabled, box: { x, y, width, height } };
});
const place = ({ box, length }, seconds) => ({ x: box.x + EDGE + HALF + (seconds / length) * (box.width - 2 * (EDGE + HALF)), y: box.y + box.height / 2 });
// What the tool was told: where the preview was last sent, how many changes were made, and the last, its end and exact time.
const told = (page) => page.locator(TOLD).evaluate((e) => { const [, preview, commits, last] = /^Preview: (.*)\. Changes made: (\d+)\. The last: (.*)\.$/.exec(e.textContent); return { preview, commits: Number(commits), last }; });
const near = (a, b, within = 1e-6) => Math.abs(a - b) <= within;

// How a range is drawn, from its own pixels against the ground around it, at the places its times put them.
const drawing = async (page, id) => {
  const range = page.locator(`.trim-range:has(${id}-start)`);
  await range.scrollIntoViewIfNeeded();
  const [start, end] = [await handle(page, `${id}-start`), await handle(page, `${id}-end`)];
  const bar = await range.locator('.trim-range-bar').evaluate((e) => { const { x, y, width, height } = e.getBoundingClientRect(); return { x, y, width, height }; });
  const clip = { x: Math.floor(start.box.x), y: Math.floor(start.box.y) - 4, width: Math.ceil(start.box.width) + 1, height: Math.ceil(end.box.y + end.box.height - start.box.y) + 8 };
  const png = await page.screenshot({ clip, animations: 'disabled', caret: 'hide', scale: 'css' });
  const at = { start: place(start, start.seconds), end: place(end, end.seconds) };
  // The disc's middle, its rim, looked for from 8 to 12 pixels out, since a locked handle is a ring no wider, the stem
  // where it meets its lane's edge, and the tick between the lane and the bar.
  const points = {
    startMiddle: [at.start.x, at.start.y], startRim: [at.start.x - 12, at.start.y, 4], startStem: [at.start.x, start.box.y + start.box.height - 4], startTick: [at.start.x, bar.y - 3],
    endMiddle: [at.end.x, at.end.y], endRim: [at.end.x + 8, at.end.y, 4], endStem: [at.end.x, end.box.y + 4], endTick: [at.end.x, bar.y + bar.height + 3],
  };
  const row = { y: bar.y + bar.height / 2, from: bar.x, start: at.start.x, end: at.end.x, to: bar.x + bar.width };
  const seen = await page.evaluate(async ({ base64, clip: c, points: p, row: r }) => {
    const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${base64}`)).blob());
    const context = new OffscreenCanvas(image.width, image.height).getContext('2d');
    context.drawImage(image, 0, 0);
    const { data } = context.getImageData(0, 0, image.width, image.height);
    const light = (x, y) => [0, 1, 2].map((i) => data[(y * image.width + x) * 4 + i] / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
    const ground = light(0, 0);
    const shows = (x, y) => { const [hi, lo] = [light(Math.floor(x - c.x), Math.floor(y - c.y)), ground].sort((a, b) => b - a); return (hi + 0.05) / (lo + 0.05) >= 3; };
    // The share of the bar's middle row that shows between two places, a few pixels in from each; null where there is no room.
    const filled = (from, to) => { const all = []; for (let x = from + 4; x < to - 4; x += 1) all.push(shows(x, r.y)); return all.length < 4 ? null : all.filter(Boolean).length / all.length; };
    return { ...Object.fromEntries(Object.entries(p).map(([name, [x, y, across = 1]]) => [name, Array.from({ length: across }, (_, i) => shows(x + i, y)).some(Boolean)])), before: filled(r.from, r.start), kept: filled(r.start, r.end), after: filled(r.end, r.to) };
  }, { base64: png.toString('base64'), clip, points, row });
  return { start, end, bar, seen };
};

// What is not as the part has it, in words; none where all is well.
const faults = async (page) => {
  const out = [];
  for (const id of RANGES) {
    const { start, end, bar, seen } = await drawing(page, id);
    const { startMiddle, endMiddle, before, kept, after, ...marks } = seen;
    const wrong = [
      ...Object.entries(marks).filter(([, shows]) => !shows).map(([mark]) => `no ${mark}`),
      ...(startMiddle !== start.locked && endMiddle !== end.locked ? [] : ['the handles do not show whether they are locked']),
      ...(kept === null || kept === 1 ? [] : [`${kept} of the part kept is filled`]),
      ...[before, after].filter((cut) => cut !== null && (cut < 0.15 || cut > 0.75)).map((cut) => `${cut} of a part cut is filled, so it is not hatched`),
      ...(start.box.y + start.box.height <= bar.y - 5 && bar.y + bar.height <= end.box.y - 5 ? [] : ['a lane has no room for its focus outline beside the bar']),
      ...[start, end].filter(({ box }) => box.height < TARGET + 2 * EDGE || box.width < 4 * TARGET).map(({ box }) => `a lane is ${box.width} by ${box.height}`),
    ];
    // A press at a handle's middle, or near any corner of its target, is that handle's own, the two at their nearest too.
    for (const which of start.locked ? [] : ['start', 'end']) {
      const own = await handle(page, `${id}-${which}`);
      const { x, y } = place(own, own.seconds);
      const missed = await page.evaluate(([all, selector]) => all.filter(([px, py]) => document.elementFromPoint(px, py) !== document.querySelector(selector)).length, [[[x, y], ...[-1, 1].flatMap((dx) => [-1, 1].map((dy) => [x + dx * (HALF - 2), y + dy * (HALF - 2)]))], `${id}-${which}`]);
      if (missed) wrong.push(`${missed} presses in 5 miss the ${which} handle`);
    }
    if (wrong.length) out.push(`${id}: ${wrong.join(', ')}`);
  }
  // With colours forced the system's own colours stand.
  if (!(await page.evaluate(() => matchMedia('(forced-colors: active)').matches))) {
    for (const { selector, words } of await measure(page, [`label[for="${LOCKED.slice(1)}-start"]`, `label[for="${LOCKED.slice(1)}-end"]`, `${LOCKED}-helper-text`])) if (words < 7) out.push(`${selector} is ${words.toFixed(2)}:1`);
  }
  return out;
};
const prove = (toTop) => async (page) => {
  await page.locator(`${LOCKED}-end`).waitFor();
  const wrong = await faults(page);
  if (wrong.length) throw new Error(`the trim ranges are not drawn as they should be: ${wrong.join('; ')}`);
  await page.evaluate(() => document.documentElement.scrollTo(0, 0));
  await toTop(page);
};

// Two ways to press and drag: the mouse; and, in Chromium, a finger, by the browser's own touch events.
const MOUSE = (page) => ({ down: async (x, y) => { await page.mouse.move(x, y); await page.mouse.down(); }, move: (x, y) => page.mouse.move(x, y), up: () => page.mouse.up() });
const finger = async (page) => {
  const session = await page.context().newCDPSession(page);
  await session.send('Emulation.setTouchEmulationEnabled', { enabled: true });
  const send = (type, touchPoints) => session.send('Input.dispatchTouchEvent', { type, touchPoints });
  return { down: (x, y) => send('touchStart', [{ x, y }]), move: (x, y) => send('touchMove', [{ x, y }]), up: () => send('touchEnd', []), cancel: () => send('touchCancel', []) };
};
// A handle taken from where it stands towards a time in steps, and held there.
const pull = async (page, pointer, selector, seconds) => {
  await page.locator(selector).scrollIntoViewIfNeeded();
  const from = await handle(page, selector);
  const [a, b] = [place(from, from.seconds), place(from, seconds)];
  await pointer.down(a.x, a.y);
  for (const step of [0.25, 0.5, 0.75, 1]) await pointer.move(a.x + (b.x - a.x) * step, a.y);
};
// Let go: where the browser says no more of a drag than that its pointer is up, the change is told in the page's next
// turn, and drawn by the second frame after it.
const release = async (page, end) => { await end(); await page.evaluate(() => new Promise((done) => { window.setTimeout(() => window.requestAnimationFrame(() => window.requestAnimationFrame(done))); })); };
const drag = async (page, pointer, selector, seconds) => { await pull(page, pointer, selector, seconds); await release(page, () => pointer.up()); };
// How far off a time a drag to it may rest: two pixels' worth.
const slack = ({ box, length }) => (2 * length) / (box.width - 2 * (EDGE + HALF));

const byKey = {
  name: 'move a handle by its keys, no nearer the other than the shortest keep',
  run: async ({ page }) => {
    await page.locator(START).press('ArrowRight');
    const step = (await handle(page, START)).seconds;
    await page.locator(START).press('End');
    return near(step, 13.3) && (await handle(page, START)).seconds === 40 - KEEP && (await told(page)).commits === 2;
  },
};
const byDrag = {
  name: 'drag a handle, no nearer the other than the shortest keep',
  run: async ({ page }) => {
    await drag(page, MOUSE(page), START, 100);
    return (await handle(page, START)).seconds === 40 - KEEP && (await told(page)).commits === 1;
  },
};
const useWhole = {
  name: 'keep the whole video again by one button',
  run: async ({ page }) => {
    await page.locator(USE_WHOLE).click();
    return (await handle(page, START)).seconds === 0 && (await handle(page, END)).seconds === VIDEO;
  },
};
const KEEPS = {
  content: [
    'h1', '.gallery-heading', '#trim-step', '#trim-states', `${LIVE}-helper-text`, START_TIME, END_TIME, USE_WHOLE, RESULT, TOLD, `${LOCKED}-helper-text`,
    ...RANGES.flatMap((id) => ['start', 'end'].flatMap((which) => [`label[for="${id.slice(1)}-${which}"]`, `${id}-${which}`])),
  ],
  cues: RANGES.flatMap((id) => [`${id}-start`, `.trim-range:has(${id}-start) .trim-range-bar`, `${id}-end`]),
  functions: [byKey, byDrag, useWhole],
};

// Written from shared/gallery/parts/trim-range.tsx: each step a region named by its heading; in the first the live
// range, its two handles named by their labels, and the tool's own fields, button and lines; in the second a group for
// each state at rest.
const range = (indent, start, end, state = '', legend = '') => `${indent}- text: ${legend}Start
${indent}- slider "Start"${state}: "${start}"
${indent}- text: End
${indent}- slider "End"${state}: "${end}"`;
const snapshot = ({ start, end, times, preview = 'not moved', commits = 0, last = 'none' }) => `- main:
  - heading "Trim range" [level=1]
  - heading "Trimming on a step" [level=2]
  - region "1. Choose the part to keep":
    - heading "1. Choose the part to keep" [level=3]
${range('    ', start, end)}
    - paragraph: ${HELP}
    - text: Start time
    - textbox "Start time": ${times[0]}
    - alert
    - text: ${FORM} End time
    - textbox "End time": ${times[1]}
    - alert
    - text: ${FORM}
    - paragraph: Keeping ${times[0]} to ${times[1]} of 2:10.5.
    - button "Use the whole video"
    - paragraph: "Preview: ${preview}. Changes made: ${commits}. The last: ${last}."
  - region "2. Each state at rest":
    - heading "2. Each state at rest" [level=3]
    - group "The whole length":
${range('      ', 0, VIDEO, '', 'The whole length ')}
    - group "Both handles at one end":
${range('      ', 3597, 3600, '', 'Both handles at one end ')}
    - group "Locked":
${range('      ', 30, 90, ' [disabled]', 'Locked ')}
      - paragraph: ${REASON}`;
const AT_REST = { start: 12.3, end: 40, times: ['0:12.3', '0:40.0'] };

export const trimRange = ({ path, setup, toTop, same }) => ({
  states: ['light', 'dark'].map((scheme) => ({
    name: scheme === 'light' ? 'page-kit-trim-range' : 'page-kit-trim-range-dark',
    path: path('trim-range'),
    setup: setup(scheme, prove(toTop)),
    snapshot: snapshot(AT_REST),
    keeps: KEEPS,
    interactions: [{ name: 'take the start as far as it goes', run: ({ page }) => page.locator(START).press('End'), snapshot: snapshot({ start: 37, end: 40, times: ['0:37.0', '0:40.0'], preview: '0:37.0', commits: 1, last: 'start at 37' }) }],
  })),
  keyboardFunctions: [
    // Each key moves a known distance and is a change made: an arrow a second, a page ten on a video this short.
    {
      name: 'page-kit-trim-range-steps',
      state: 'page-kit-trim-range',
      steps: [{ focus: START }, ...['ArrowRight', 'ArrowUp', 'ArrowLeft', 'PageUp', 'ArrowDown', 'PageDown', 'PageUp'].map((press) => ({ press }))],
      check: async ({ page }) => {
        const { seconds } = await handle(page, START);
        return near(seconds, 22.3) && same(await told(page), { preview: '0:22.3', commits: 7, last: `start at ${seconds}` });
      },
    },
    // Home and End go to each end of a handle's own reach, the video's exact end among them.
    {
      name: 'page-kit-trim-range-start-reach',
      state: 'page-kit-trim-range',
      steps: [{ focus: START }, { press: 'Home' }, { press: 'End' }],
      check: async ({ page }) => (await handle(page, START)).seconds === 40 - KEEP && same(await told(page), { preview: '0:37.0', commits: 2, last: 'start at 37' }),
    },
    {
      name: 'page-kit-trim-range-end-reach',
      state: 'page-kit-trim-range',
      steps: [{ focus: END }, { press: 'Home' }, { press: 'End' }],
      check: async ({ page }) => (await handle(page, END)).seconds === VIDEO && (await handle(page, END)).says === 'the end' && same(await told(page), { preview: '2:10.5', commits: 2, last: `end at ${VIDEO}` }),
    },
    // On an hour's video a page is a hundredth of it; and from where they meet each handle is reached and moved.
    {
      name: 'page-kit-trim-range-met',
      state: 'page-kit-trim-range',
      steps: [{ focus: `${MET}-start` }, { press: 'PageDown' }, { press: 'Tab' }, { press: 'PageDown' }],
      check: async ({ page }) => (await handle(page, `${MET}-start`)).seconds === 3561 && (await handle(page, `${MET}-end`)).seconds === 3564,
    },
  ],
  journeys: [
    {
      // Each handle dragged, by the pointer the run has and by a finger: a press moves nothing; the handle's time follows
      // the drag and is told as it goes; pushed past the other it stops the shortest keep short, and is told there; and
      // one change is made, when it is let go, when the browser takes the finger's drag away, or when the page locks it.
      // From where the two meet
      // each is taken away again. A press on a lane or the bar does nothing. And all of it is done again with no drag, by
      // one press on the tool's field and a time typed, never corrected, and by one press on its button.
      name: 'page-kit-trim-range-drag',
      method: 'j-pointer',
      rows: ['2.5.1', '2.5.7'],
      run: async ({ page, open, record, pointer }) => {
        const isTouch = await page.evaluate(() => navigator.maxTouchPoints > 0);
        const [isChromium, isFirefox] = ['chromium', 'firefox'].map((name) => page.context().browser()?.browserType().name() === name);
        const seen = [];
        const ways = [['the run\'s pointer', () => pointer], ...(isChromium ? [['a finger', () => finger(page)]] : [])];
        for (const [way, make] of ways) {
          await open('page-kit-trim-range');
          const by = await make();
          const note = (what, ok, got) => seen.push({ way, what, ok, ...(ok ? {} : { got }) });
          const now = async () => ({ start: (await handle(page, START)).seconds, end: (await handle(page, END)).seconds, ...(await told(page)) });
          const lane = await handle(page, START);
          const within = slack(lane);

          await page.locator(START).scrollIntoViewIfNeeded();
          const rest = place(await handle(page, START), 12.3);
          for (const aside of [0, 15]) { await by.down(rest.x + aside, rest.y); await release(page, () => by.up()); }
          let got = await now();
          note('a press moves nothing', got.start === 12.3 && got.end === 40 && got.commits === 0, got);

          await pull(page, by, START, 25);
          const held = await now();
          await release(page, () => by.up());
          got = await now();
          note('told as it goes', near(held.start, 25, within) && held.preview !== 'not moved' && held.commits === 0, held);
          note('one change when let go', got.start === held.start && got.preview === held.preview && got.commits === 1 && got.last === `start at ${held.start}`, got);

          await pull(page, by, START, 100);
          const past = await now();
          await release(page, () => by.up());
          got = await now();
          note('the start stops the shortest keep short', past.start === 37 && past.preview === '0:37.0' && past.commits === 1 && got.start === 37 && got.commits === 2 && got.last === 'start at 37', { past, got });

          await drag(page, by, END, 90);
          got = await now();
          note('the end goes the other way', near(got.end, 90, within) && got.start === 37 && got.commits === 3, got);
          await drag(page, by, END, 5);
          got = await now();
          note('the end stops short too', got.end === 40 && got.preview === '0:40.0' && got.commits === 4 && got.last === 'end at 40', got);

          if (by.cancel) {
            await pull(page, by, END, 70);
            await release(page, () => by.cancel());
            got = await now();
            note('a drag taken away is one change too', near(got.end, 70, within) && got.commits === 5 && got.last === `end at ${got.end}`, got);
          }

          // The page puts other times in place of the one being dragged, as a new video does; what it is told then is the
          // time it holds. And locked part-way, it is told of the change there and then, and once.
          const { commits: made } = await now();
          await pull(page, by, START, 20);
          await page.evaluate((at) => document.querySelector(at).click(), USE_WHOLE);
          await release(page, () => (by.cancel ?? by.up)());
          got = await now();
          note('a drag whose time was replaced is not put back', got.start === 0 && got.commits === made + 1 && got.last === 'start at 0', got);
          const { commits } = got;
          await pull(page, by, START, 20);
          await page.evaluate(() => window.dispatchEvent(new Event('gallery-lock')));
          await page.waitForFunction((at) => document.querySelector(at).disabled, START);
          got = await now();
          note('a drag locked part-way is one change', near(got.start, 20, within) && got.commits === commits + 1 && got.last === `start at ${got.start}`, got);
          await release(page, () => by.up());
          const after = await now();
          note('and moves no more', same(after, got), after);

          // A page that holds whole seconds, and takes the focus each time it is told of a move: a key is one change, a drag
          // of one move another and a drag of two moves a third, none before it is let go, each told by the time the page
          // holds. Firefox moves a handle no further once its focus is gone, so its drag of two rests where the first took it.
          await open('page-kit-trim-range');
          await page.evaluate(() => window.dispatchEvent(new Event('gallery-round')));
          await page.locator(START).press('ArrowRight');
          got = await now();
          note('a key the page rounds is told as the page holds it', got.start === 13 && got.commits === 1 && got.last === 'start at 13', got);
          for (const [count, moves] of [[2, [20.4]], [3, [26.4, 30.4]]]) {
            await page.locator(START).scrollIntoViewIfNeeded();
            const whole = await handle(page, START);
            const from = place(whole, whole.seconds);
            await by.down(from.x, from.y);
            for (const seconds of moves) await by.move(place(whole, seconds).x, from.y);
            const before = await now();
            await release(page, () => by.up());
            got = await now();
            const ends = Math.floor(isFirefox ? moves[0] : moves.at(-1));
            note(`and a drag of ${moves.length}, once`, before.commits === count - 1 && Number.isInteger(got.start) && near(got.start, ends, 1 + within) && got.commits === count && got.last === `start at ${got.start}`, { before, got });
          }
          await open('page-kit-trim-range');

          const before = await now();
          const own = await handle(page, START);
          for (const spot of [place(own, 110), { x: place(own, 60).x, y: own.box.y + own.box.height + 12 }]) { await by.down(spot.x, spot.y); await release(page, () => by.up()); }
          got = await now();
          note('a press away from a handle does nothing', same(got, before), got);

          for (const [which, to] of [['start', 1000], ['end', 2000]]) {
            await drag(page, by, `${MET}-${which}`, to);
            const met = await handle(page, `${MET}-${which}`);
            note(`the ${which} is taken from where they meet`, near(met.seconds, to, slack(met)), met.seconds);
          }
        }

        await open('page-kit-trim-range');
        const tap = async (at) => { await page.locator(at).scrollIntoViewIfNeeded(); const box = await page.locator(at).boundingBox(); await pointer.tap(box.x + box.width / 2, box.y + box.height / 2); };
        const type = async (at, time) => { await tap(at); await page.keyboard.press('ControlOrMeta+A'); await page.keyboard.type(time); await tap('h1'); };
        await type(START_TIME, '39');
        const typed = [(await handle(page, START)).seconds];
        await type(START_TIME, '50.05');
        typed.push((await handle(page, START)).seconds, (await handle(page, END)).seconds);
        await tap(USE_WHOLE);
        typed.push((await handle(page, START)).seconds, (await handle(page, END)).seconds);
        const alternatives = same(typed, [39, 50.05, 40, 0, VIDEO]);

        const ok = seen.every((each) => each.ok);
        const evidence = JSON.stringify({ isTouch, seen, typed });
        record('2.5.7', ok && alternatives, `a press on the tool's field and a time typed, or a press on its button, do what each drag does: ${evidence}`);
        record('2.5.1', ok && alternatives, `nothing needs a path or two pointers: ${evidence}`);
      },
    },
    {
      // Each handle named by its label in view, described by its help and the tool's own line, all in view; what it says
      // is its time in words, never the bare number, and changes as it moves; the locked pair say why, in view, and Tab
      // passes them. A time that is none is refused in words beside its field, and the handle stays.
      name: 'page-kit-trim-range-words',
      method: 'j-forms',
      rows: ['3.3.1', '3.3.2', '3.3.3', '3.3.5'],
      run: async ({ page, open, record, tab }) => {
        await open('page-kit-trim-range');
        const read = (selector) => page.locator(selector).evaluate((e) => {
          const words = (e.getAttribute('aria-describedby') ?? '').split(' ').filter(Boolean).map((id) => document.getElementById(id));
          const inView = (each) => each !== null && each.getBoundingClientRect().height > 0;
          return { label: e.labels[0].textContent, says: e.getAttribute('aria-valuetext'), words: words.map((w) => w?.textContent ?? null), drawn: [e.labels[0], ...words].every(inView) };
        });
        const line = 'Keeping 0:12.3 to 0:40.0 of 2:10.5.';
        const fields = {};
        for (const id of RANGES) fields[id] = [await read(`${id}-start`), await read(`${id}-end`)];
        const due = {
          [LIVE]: [['12.3 sec', [HELP, line]], ['40 sec', [HELP, line]]], [WHOLE]: [['the beginning', []], ['the end', []]],
          [MET]: [['59 min 57 sec', []], ['the end', []]], [LOCKED]: [['30 sec', [REASON]], ['1 min 30 sec', [REASON]]],
        };
        const labelled = Object.values(fields).every(([start, end]) => start.label === 'Start' && end.label === 'End' && start.drawn && end.drawn);
        const helped = RANGES.every((id) => fields[id].every(({ says, words }, i) => same([says, words], due[id][i])));
        const walked = [];
        for (let i = 0; i < 9; i += 1) { await tab(); walked.push(await page.evaluate(() => document.activeElement?.id ?? '')); }
        const order = same(walked.filter((id) => /-(start|end)$/.test(id)), [LIVE, WHOLE, MET].flatMap((id) => [`${id.slice(1)}-start`, `${id.slice(1)}-end`]));
        await page.locator(START).press('Home');
        const moved = (await read(START)).says;
        await page.locator(START_TIME).fill('soon');
        await page.locator(END_TIME).focus();
        const refused = { ...(await read(START_TIME)), invalid: await page.locator(START_TIME).getAttribute('aria-invalid'), stays: (await handle(page, START)).seconds };
        await page.locator(START).press('ArrowRight');
        const right = { invalid: await page.locator(START_TIME).getAttribute('aria-invalid'), reads: await page.locator(START_TIME).inputValue() };
        const isTold = refused.invalid === 'true' && same(refused.words, [NOT_A_TIME]) && refused.drawn && refused.stays === 0 && right.invalid !== 'true' && right.reads === '0:01.0';
        const evidence = JSON.stringify({ fields, walked, moved, refused, right });
        record('3.3.1', isTold, `a time that is none is refused in words beside its field, the handle left where it was: ${evidence}`);
        record('3.3.2', labelled, `each handle has its visible label: ${evidence}`);
        record('3.3.3', isTold, `the words say how to write one: ${evidence}`);
        record('3.3.5', helped && order && moved === 'the beginning', `each handle says its time in words and is described by every line it is given, in view, the locked pair by why they are locked: ${evidence}`);
      },
    },
  ],
});
