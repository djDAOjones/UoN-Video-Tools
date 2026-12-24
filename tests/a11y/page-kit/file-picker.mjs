// The file picker's declarations (UVT-43), which page-kit.mjs joins to its own: shared/gallery/parts/file-picker.tsx, in
// each language and, between them, each scheme: at rest, with a file held over it, and with a drop refused. Files are
// dragged in from outside the page, as a person drags them. The gate reads neither the button a browser draws in a file
// input nor the box around it, so a state's setup reads both from the page.
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
/* global document, window, matchMedia, getComputedStyle, DataTransfer, DragEvent, Event, File, MutationObserver -- in the callbacks page.evaluate runs in the browser */
const PICKER = '#example-file';
const ZONE = `.file-picker:has(${PICKER})`;
const [HINT, REFUSAL] = [`${ZONE} .file-picker-hint`, '#example-file-error-msg'];
const [ENDING, MORE] = ['#example-ending', '#example-more'];
const IN_USE = '.step [role="status"]';
const button = (n) => `.step > button:nth-of-type(${n})`;
const [SAVE, LET_GO, NEXT_LANGUAGE] = [1, 2, 3].map(button);

// Each form's words, as the section has them. `drops` is what each refused drop is told.
const FORMS = {
  'en-GB': {
    headings: ['Choose or drop a file', 'Chosen, and locked'], steps: ['Choose your notes', 'Add to the example'],
    help: 'One plain text file, its name ending .txt.', hint: 'Or drop it here.', held: 'Let go to read this file.',
    drops: {
      several: 'That was 2 files. Drop one file at a time.',
      wrongKind: 'That is not a text file. Drop a file whose name ends .txt, or choose one above.',
      nothing: 'Nothing was dropped that could be read. Drop a text file.',
      saving: 'The example is being saved. Wait for it to finish, then drop the file again.',
    },
    locked: ['Locked while the example is saved.', 'Locked until the first file has been read.'],
    labels: ['The words to show at the end of the example, beneath its title and the lines you typed', 'More notes'],
    none: 'No file is in use.', has: 'In use: ', buttons: ['Save the example', 'Let go of the file', 'Show this in Chinese'], finish: 'Finish saving', next: 'zh-Hans',
  },
  'zh-Hans': {
    headings: ['选择或拖放文件', '已选择和已锁定'], steps: ['选择您的笔记', '添加到示例'],
    help: '一个纯文本文件，文件名以 .txt 结尾。', hint: '或将其拖放到此处。', held: '松开即可读取此文件。',
    drops: {
      several: '那是 2 个文件。请一次拖放一个文件。',
      wrongKind: '那不是文本文件。请拖放文件名以 .txt 结尾的文件，或在上方选择一个。',
      nothing: '没有拖放任何可读取的内容。请拖放一个文本文件。',
      saving: '示例正在保存。请等待保存完成，然后再次拖放文件。',
    },
    locked: ['保存示例时已锁定。', '读取第一个文件之前保持锁定。'],
    labels: ['在示例结尾处、标题和您输入的几行文字下方显示的文字', '更多笔记'],
    none: '没有正在使用的文件。', has: '正在使用：', buttons: ['保存示例', '移除文件', '以马来语显示'], finish: '完成保存', next: 'ms-MY',
  },
  'ms-MY': {
    headings: ['Pilih atau lepaskan fail', 'Dipilih, dan dikunci'], steps: ['Pilih nota anda', 'Tambah pada contoh'],
    help: 'Satu fail teks biasa, namanya berakhir dengan .txt.', hint: 'Atau lepaskannya di sini.', held: 'Lepaskan untuk membaca fail ini.',
    drops: {
      several: 'Itu 2 fail. Lepaskan satu fail pada satu masa.',
      wrongKind: 'Itu bukan fail teks. Lepaskan fail yang namanya berakhir dengan .txt, atau pilih satu di atas.',
      nothing: 'Tiada apa-apa yang dilepaskan boleh dibaca. Lepaskan fail teks.',
      saving: 'Contoh sedang disimpan. Tunggu sehingga selesai, kemudian lepaskan fail itu sekali lagi.',
    },
    locked: ['Dikunci semasa contoh disimpan.', 'Dikunci sehingga fail pertama dibaca.'],
    labels: ['Perkataan untuk ditunjukkan pada akhir contoh, di bawah tajuknya dan baris yang anda taip', 'Nota lagi'],
    none: 'Tiada fail sedang digunakan.', has: 'Sedang digunakan: ', buttons: ['Simpan contoh', 'Lepaskan fail yang digunakan', 'Tunjukkan dalam bahasa Inggeris'], finish: 'Selesai menyimpan', next: 'en-GB',
  },
};
const LANGUAGES = Object.keys(FORMS);

// The files dragged and chosen, written outside the checkout and taken away when the run ends.
const [NOTES, OTHER, PICTURE, NOT_TAKEN_UP] = ['week-2-notes.txt', 'week-3-notes.txt', 'picture.png', 'not-taken-up.txt'];
let folder;
const files = (...names) => {
  if (folder === undefined) {
    folder = mkdtempSync(join(tmpdir(), 'page-kit-files-'));
    process.on('exit', () => rmSync(folder, { recursive: true, force: true }));
    for (const name of [NOTES, OTHER, PICTURE, NOT_TAKEN_UP]) writeFileSync(join(folder, name), 'Example');
  }
  return names.map((name) => join(folder, name));
};
const DROPS = { several: [NOTES, OTHER], wrongKind: [PICTURE] };

// The chooser that a press opens. Playwright asks the page to hand its choosers over once something waits for one, and does
// not wait for the answer; a press reaches the page by another way and can overtake it, and then the browser opens the
// chooser itself and no test hears of it (UVT-49). A script run in the page goes the same way as that request and after
// it, so the press waits for the script's answer.
const chooserOf = async (page, press) => (await Promise.all([page.waitForEvent('filechooser'), page.evaluate(() => true).then(press)]))[0];

// One step of a drag of files from outside the page, at the middle of what is under the pointer. In Chromium it is the
// browser's own drag, which finds what is under it itself; the other engines give a test no such drag, so there the
// events are sent to what the page says is under that point, and a drop where the page has said that one does nothing is
// not sent, as a browser sends none.
const sessions = new WeakMap();
const isChromium = (page) => page.context().browser()?.browserType().name() === 'chromium';
const move = async (page, type, names, at) => {
  await page.locator(at).scrollIntoViewIfNeeded();
  const box = await page.locator(at).boundingBox();
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  if (isChromium(page)) {
    if (!sessions.has(page)) sessions.set(page, await page.context().newCDPSession(page));
    const data = { items: [], files: files(...names), dragOperationsMask: 1 };
    await sessions.get(page).send('Input.dispatchDragEvent', { type: { dragenter: 'dragEnter', dragover: 'dragOver', drop: 'drop' }[type], x, y, data });
    return;
  }
  await page.evaluate(([kind, named, px, py]) => {
    const dataTransfer = new DataTransfer();
    // WebKit keeps no answer on one that a script made, so this one keeps its own.
    Object.defineProperty(dataTransfer, 'dropEffect', { value: 'none', writable: true });
    for (const name of named) dataTransfer.items.add(new File(['Example'], name, { type: name.endsWith('.txt') ? 'text/plain' : 'image/png' }));
    if (kind === 'drop' && window.__effect === 'none') return;
    document.elementFromPoint(px, py).dispatchEvent(new DragEvent(kind, { bubbles: true, cancelable: true, composed: true, clientX: px, clientY: py, dataTransfer }));
    if (kind === 'dragover') window.__effect = dataTransfer.dropEffect;
  }, [type, names, x, y]);
};
const hold = async (page, names, at = ZONE) => { for (const type of ['dragenter', 'dragover']) await move(page, type, names, at); };
// The drag taken off the box, to the page's title. Chromium's own `dragCancel` tells the page nothing, so it is no use here.
const leave = (page, names) => (isChromium(page) ? move(page, 'dragover', names, 'h1') : move(page, 'dragleave', names, ZONE));
const drop = async (page, names, at = ZONE) => { await hold(page, names, at); await move(page, 'drop', names, at); };
// A drop that says it carries files and has none to read, as one from another program can: no test can drag that in, so
// its events are sent, and what they carry is a stand-in.
const dropNothing = (page) => page.locator(ZONE).evaluate((zone) => {
  for (const type of ['dragenter', 'dragover', 'drop']) {
    const event = new DragEvent(type, { bubbles: true, cancelable: true });
    Object.defineProperty(event, 'dataTransfer', { value: { types: ['Files'], files: [], dropEffect: 'copy' } });
    zone.dispatchEvent(event);
  }
});
const refuse = (page, kind) => (kind === 'nothing' ? dropNothing(page) : drop(page, DROPS[kind]));

// What the picker that works shows and says: its line, its box, its refusal, the file it names, and what describes it.
const shows = (page) => page.evaluate(([picker, zone, hint, refusal, inUse]) => {
  const [input, box, alert] = [picker, zone, refusal].map((selector) => document.querySelector(selector));
  const drawn = getComputedStyle(box);
  return {
    line: document.querySelector(hint)?.textContent ?? null,
    held: drawn.borderTopStyle === 'solid' && drawn.outlineStyle === 'solid' && parseFloat(drawn.outlineWidth) >= 2,
    resting: drawn.borderTopStyle === 'dashed' && drawn.outlineStyle === 'none',
    refusal: alert.textContent,
    seen: alert.getBoundingClientRect().height > 0,
    file: input.files[0]?.name ?? null,
    inUse: document.querySelector(inUse).textContent,
    locked: input.disabled,
    described: input.getAttribute('aria-describedby').split(' ').map((id) => document.getElementById(id)?.textContent ?? null).filter(Boolean),
  };
}, [PICKER, ZONE, HINT, REFUSAL, IN_USE]);
const resting = (form, { file = null, refusal = '', saving = false } = {}) => ({
  line: saving ? null : form.hint,
  held: false,
  resting: true,
  refusal,
  seen: refusal !== '',
  file,
  inUse: file === null ? form.none : `${form.has}${file}`,
  locked: saving,
  described: [saving ? form.locked[0] : form.help, ...(refusal === '' ? [] : [refusal])],
});
const holding = (form, more) => ({ ...resting(form, more), line: form.held, held: true, resting: false });

// The words of a browser's own button and of the file beside it, at 7:1 on the ground each is drawn on, locked or not,
// and the button's edge or fill at 3:1. With colours forced the system's own colours stand.
const faint = (page) => page.evaluate((pickers) => {
  if (matchMedia('(forced-colors: active)').matches) return [];
  const channels = (colour) => /^rgba?\(([^)]+)\)$/.exec(colour)?.[1].split(/[\s,/]+/).map(Number) ?? [];
  const light = (rgb) => rgb.slice(0, 3).map((v) => v / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
  const against = (a, b) => { const [hi, lo] = [light(a), light(b)].sort((p, q) => q - p); return (hi + 0.05) / (lo + 0.05); };
  return pickers.map((selector) => {
    const e = document.querySelector(selector);
    const [own, face] = [getComputedStyle(e), getComputedStyle(e, '::file-selector-button')];
    const ground = channels(getComputedStyle(e.closest('.step')).backgroundColor);
    const fill = channels(face.backgroundColor);
    const isClear = fill[3] === 0;
    return { selector, name: against(channels(own.color), ground), words: against(channels(face.color), isClear ? ground : fill), edge: Math.max(against(channels(face.borderTopColor), ground), isClear ? 0 : against(fill, ground)), tall: parseFloat(face.minHeight) >= 44, opaque: own.opacity === '1' && face.opacity === '1' };
  }).filter(({ name, words, edge, tall, opaque }) => !(name >= 7 && words >= 7 && edge >= 3 && tall && opaque));
}, [PICKER, ENDING, MORE]);

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
// The page brought to a state, then that state proved: what the picker shows, and what the gate cannot see of it.
const prove = (toTop, lang, bring, expected) => async (page) => {
  await page.locator(PICKER).waitFor();
  await bring?.(page);
  const shown = await shows(page);
  if (!same(shown, expected)) throw new Error(`the picker shows ${JSON.stringify(shown)}, not ${JSON.stringify(expected)}`);
  const at = await page.evaluate(([ending, more]) => [document.documentElement.lang, document.querySelector(ending).files[0]?.name, document.querySelector(more).disabled], [ENDING, MORE]);
  if (!same(at, [lang, 'week-1-notes.txt', true])) throw new Error(`the pickers at rest are ${JSON.stringify(at)}`);
  const low = await faint(page);
  if (low.length) throw new Error(`a picker's button, or its words, is faint or small: ${JSON.stringify(low)}`);
  await page.evaluate(() => window.scrollTo(0, 0));
  // What brought the page here may have left focus on a button: the walk of the whole page begins at its top.
  await toTop(page);
};

// Written from shared/gallery/parts/file-picker.tsx: the picker that works, named by its step's heading, its line, its
// help or its lock's reason and its refusal's place; what the page has; its buttons; then the one with a file and the
// one that is locked. A browser says a file input is a button, and the file it holds is not in the tree.
const quoted = (words) => (/: /.test(words) ? `"${words}"` : words);
const snapshot = (form, { file = null, refusal = '', held = false, saving = false } = {}) => `- main:
  - heading "File picker" [level=1]
  - heading "${form.headings[0]}" [level=2]
  - region "1. ${form.steps[0]}":
    - heading "1. ${form.steps[0]}" [level=3]
    - button "1. ${form.steps[0]}"${saving ? ' [disabled]' : ''}
    - text: ${saving ? form.locked[0] : `${held ? form.held : form.hint} ${form.help}`}
    - alert${refusal && `: ${refusal}`}
    - status: ${file === null ? form.none : quoted(`${form.has}${file}`)}
    - button "${saving ? form.finish : form.buttons[0]}"
    - button "${form.buttons[1]}"
    - button "${form.buttons[2]}"
  - heading "${form.headings[1]}" [level=2]
  - region "2. ${form.steps[1]}":
    - heading "2. ${form.steps[1]}" [level=3]
    - text: ${form.labels[0]}
    - button "${form.labels[0]}"
    - text: ${form.hint}
    - alert
    - text: ${form.labels[1]}
    - button "${form.labels[1]}" [disabled]
    - text: ${form.locked[1]}
    - alert`;

const choose = (page, name) => page.locator(PICKER).setInputFiles(files(name)[0]);
const INTERACTIONS = {
  choose: (form) => ({ name: 'choose a file', run: ({ page }) => choose(page, NOTES), snapshot: snapshot(form, { file: NOTES }) }),
  save: (form) => ({ name: 'save the example', run: ({ page }) => page.locator(SAVE).click(), snapshot: snapshot(form, { saving: true }) }),
  language: (form) => ({ name: 'show the next language', run: ({ page }) => page.locator(NEXT_LANGUAGE).click(), snapshot: snapshot(FORMS[form.next]) }),
  letGo: (form) => ({ name: 'let the file held go on the box', run: ({ page }) => move(page, 'drop', [NOTES], ZONE), snapshot: snapshot(form, { file: NOTES }) }),
  finish: (form) => ({ name: 'finish saving', run: ({ page }) => page.locator(SAVE).click(), snapshot: snapshot(form) }),
};

const STATES = [
  { name: 'page-kit-file-picker', lang: 'en-GB', scheme: 'light', at: {}, interactions: ['choose', 'save', 'language'] },
  { name: 'page-kit-file-picker-held', lang: 'en-GB', scheme: 'dark', at: { held: true }, bring: (page) => hold(page, [NOTES]), interactions: ['letGo'] },
  { name: 'page-kit-file-picker-refused', lang: 'en-GB', scheme: 'light', at: { refusal: FORMS['en-GB'].drops.several }, bring: (page) => refuse(page, 'several'), interactions: ['choose'] },
  { name: 'page-kit-file-picker-zh-hans', lang: 'zh-Hans', scheme: 'light', at: { refusal: FORMS['zh-Hans'].drops.wrongKind }, bring: (page) => refuse(page, 'wrongKind'), interactions: ['choose'] },
  { name: 'page-kit-file-picker-nothing', lang: 'zh-Hans', scheme: 'dark', at: { refusal: FORMS['zh-Hans'].drops.nothing }, bring: (page) => refuse(page, 'nothing'), interactions: ['choose'] },
  {
    name: 'page-kit-file-picker-ms-my', lang: 'ms-MY', scheme: 'dark', at: { saving: true, refusal: FORMS['ms-MY'].drops.saving },
    bring: async (page) => { await page.locator(SAVE).click(); await drop(page, [NOTES]); }, interactions: ['finish'],
  },
];

// The line that invites a drop is in view, but for a touch screen's, whose finger cannot drag a file in; what it says
// while a file is held over the box is in view on every one.
const invited = (held) => ({
  name: held ? 'read what to do with the file held' : 'be invited to drop a file, where one can be dragged',
  run: ({ page }) => page.locator(HINT).evaluate((e, always) => (e.getBoundingClientRect().height > 0) === (always || !matchMedia('(pointer: coarse)').matches), held),
});
const keeps = ({ at }) => ({
  content: [
    'h1', 'h2 >> nth=0', 'h2 >> nth=1', '#step-file', '#step-more', PICKER, '#example-file-helper-text', ...(at.refusal ? [REFUSAL] : []), IN_USE, SAVE, LET_GO, NEXT_LANGUAGE,
    'label[for="example-ending"]', ENDING, 'label[for="example-more"]', MORE, '#example-more-helper-text',
  ],
  // The box's own line, which goes with colours forced only if nothing is drawn there.
  cues: [ZONE, ...(at.refusal ? [REFUSAL] : [])],
  functions: at.saving ? [] : [invited(at.held === true)],
});

export const filePicker = ({ path, setup, toTop }) => ({
  states: STATES.map((state) => {
    const form = FORMS[state.lang];
    return {
      name: state.name,
      path: path('file-picker', `&lang=${state.lang}`),
      setup: setup(state.scheme, prove(toTop, state.lang, state.bring, state.at.held ? holding(form) : resting(form, state.at))),
      snapshot: snapshot(form, state.at),
      keeps: keeps(state),
      interactions: state.interactions.map((each) => INTERACTIONS[each](form)),
    };
  }),
  keyboardFunctions: ['Enter', 'Space'].map((key) => ({
    name: `page-kit-file-picker-choose-${key.toLowerCase()}`,
    state: 'page-kit-file-picker',
    steps: [{ focus: PICKER }],
    check: async ({ page }) => {
      const chooser = await chooserOf(page, () => page.keyboard.press(key));
      await chooser.setFiles(files(NOTES));
      return !chooser.isMultiple() && same(await shows(page), resting(FORMS['en-GB'], { file: NOTES })) && (await page.evaluate((selector) => document.activeElement === document.querySelector(selector), PICKER));
    },
  })),
  journeys: [
    {
      // A drag and its alternative, one press on the control, come to the same thing: the file in use, named by the
      // control itself. A drag taken away again does nothing, and a file let go of anywhere else leaves the page as it was.
      name: 'page-kit-file-picker-drop',
      method: 'j-pointer',
      rows: ['2.5.1', '2.5.2', '2.5.7'],
      run: async ({ page, open, record, pointer }) => {
        const form = FORMS['en-GB'];
        await open('page-kit-file-picker');
        // Added after the page's own listeners, so it hears what they made of each drag. A browser told that a drop there
        // does nothing sends none: it neither opens the file nor says that it was let go.
        await page.evaluate(() => {
          window.__drops = [];
          for (const type of ['dragover', 'drop']) window.addEventListener(type, (event) => window.__drops.push([type, event.defaultPrevented, type === 'dragover' ? event.dataTransfer.dropEffect : null]));
        });
        await hold(page, [NOTES]);
        const over = await shows(page);
        await leave(page, [NOTES]);
        const away = await shows(page);
        await page.evaluate(() => window.__drops.splice(0));
        await drop(page, [NOTES], 'h1');
        await drop(page, [NOTES], button(1));
        const elsewhere = { ...(await shows(page)), heard: await page.evaluate(() => window.__drops), url: page.url().includes('part=file-picker') };
        await drop(page, [NOTES]);
        const dropped = await shows(page);
        const press = async (at, across) => {
          await page.locator(at).scrollIntoViewIfNeeded();
          const box = await page.locator(at).boundingBox();
          await pointer.tap(box.x + Math.min(across, box.width / 2), box.y + box.height / 2);
        };
        await press(LET_GO, 60);
        const gone = await shows(page);
        const chooser = await chooserOf(page, () => press(PICKER, 20));
        await chooser.setFiles(files(NOTES));
        const pressed = await shows(page);
        // Each of two pickers takes its own drop, the pointer showing that it would, and the other is left as it was.
        await page.evaluate(() => window.__drops.splice(0));
        await drop(page, [OTHER], ENDING);
        const other = { first: await shows(page), second: await page.locator(ENDING).evaluate((e) => e.files[0].name), heard: await page.evaluate(() => window.__drops.splice(0)) };
        await press(LET_GO, 60);
        await drop(page, [NOTES]);
        other.back = [(await shows(page)).file, await page.locator(ENDING).evaluate((e) => e.files[0].name), ...(await page.evaluate(() => window.__drops))];
        const apart = same(other.first, pressed) && other.second === OTHER && [other.heard, other.back.slice(2)].every((heard) => same(heard.at(-1), ['drop', true, null]) && heard.length > 1 && heard.slice(0, -1).every((each) => same(each, ['dragover', true, 'copy']))) && same(other.back.slice(0, 2), [NOTES, OTHER]);
        const { heard, url, ...left } = elsewhere;
        const isLeft = same(left, resting(form)) && url && heard.length > 0 && heard.every((each) => same(each, ['dragover', true, 'none']));
        const evidence = JSON.stringify({ over, away, elsewhere, dropped, gone, pressed, other });
        const ok = same(over, holding(form)) && same(dropped, resting(form, { file: NOTES })) && same(gone, resting(form)) && same(pressed, dropped) && apart;
        record('2.5.7', ok, `one press on the control and a file chosen does what the drag does: ${evidence}`);
        record('2.5.1', ok, `nothing needs a path or two pointers: ${evidence}`);
        record('2.5.2', same(away, resting(form)) && isLeft, `a drag taken away, or let go of elsewhere, does nothing, and the page stays: ${evidence}`);
      },
    },
    {
      // Every refusal, in every language: beside the control and describing it, what is wrong and what to do, said once
      // in a place that was there and empty; the file the page has is kept. One for the drop itself stays through a job
      // and its end, is said again when the language changes, and goes at the next drag or choice; one for the job goes
      // with the job, said again too while it stands. The picker locked for a reason of its own gives that reason, once.
      name: 'page-kit-file-picker-refusals',
      method: 'j-forms',
      rows: ['3.3.1', '3.3.3', '4.1.3'],
      run: async ({ page, open, record }) => {
        const seen = [];
        const note = (what, got, due) => seen.push({ what, ok: same(got, due), ...(same(got, due) ? {} : { got, due }) });
        const press = (at) => page.locator(at).press('Enter');
        const heard = () => page.evaluate(() => window.__heard.splice(0));
        for (const [i, lang] of LANGUAGES.entries()) {
          const [form, later] = [FORMS[lang], FORMS[FORMS[lang].next]];
          await open('page-kit-file-picker');
          for (let n = 0; n < i; n += 1) await press(NEXT_LANGUAGE);
          await choose(page, OTHER);
          await page.evaluate((selector) => {
            const alert = document.querySelector(selector);
            window.__alert = alert;
            window.__heard = [];
            new MutationObserver(() => window.__heard.push(alert.textContent)).observe(alert, { childList: true, characterData: true, subtree: true });
          }, REFUSAL);
          for (const kind of ['several', 'wrongKind', 'nothing']) {
            await page.locator(SAVE).focus();
            await refuse(page, kind);
            const refused = resting(form, { file: OTHER, refusal: form.drops[kind] });
            note(`${lang}, ${kind}`, await shows(page), refused);
            note(`${lang}, ${kind}, focus`, await page.evaluate((selector) => document.activeElement === document.querySelector(selector), SAVE), true);
            await press(SAVE);
            note(`${lang}, ${kind}, while saving`, await shows(page), { ...refused, line: null, locked: true, described: [form.locked[0], form.drops[kind]] });
            await press(SAVE);
            note(`${lang}, ${kind}, said`, await heard(), [form.drops[kind]]);
            await press(NEXT_LANGUAGE);
            note(`${lang}, ${kind}, in ${form.next}`, await shows(page), resting(later, { file: OTHER, refusal: later.drops[kind] }));
            note(`${lang}, ${kind}, said again`, await heard(), [later.drops[kind]]);
            for (let n = 0; n < 2; n += 1) await press(NEXT_LANGUAGE);
            await heard();
            if (kind === 'several') {
              await hold(page, [NOTES]);
              note(`${lang}, a new drag`, await shows(page), holding(form, { file: OTHER }));
              await leave(page, [NOTES]);
            } else {
              await choose(page, kind === 'nothing' ? OTHER : NOTES);
              note(`${lang}, a choice`, await shows(page), resting(form, { file: kind === 'nothing' ? OTHER : NOTES }));
              await choose(page, OTHER);
            }
            note(`${lang}, ${kind}, gone`, await heard(), ['']);
          }
          await press(SAVE);
          await hold(page, [NOTES]);
          note(`${lang}, held while saving`, await shows(page), resting(form, { file: OTHER, saving: true }));
          await press(SAVE);
          note(`${lang}, held as saving ends`, await shows(page), holding(form, { file: OTHER }));
          await press(SAVE);
          note(`${lang}, held as saving begins`, await shows(page), resting(form, { file: OTHER, saving: true }));
          // A drag held still goes on being told of, which finds what is under it now that the line there has gone.
          await move(page, 'dragover', [NOTES], ZONE);
          await leave(page, [NOTES]);
          await press(SAVE);
          note(`${lang}, no longer held`, await shows(page), resting(form, { file: OTHER }));
          await press(SAVE);
          // Over the control itself, which is off and may keep a drop from the page.
          await drop(page, [NOTES], PICKER);
          note(`${lang}, saving`, await shows(page), resting(form, { file: OTHER, saving: true, refusal: form.drops.saving }));
          await press(NEXT_LANGUAGE);
          note(`${lang}, saving, in ${form.next}`, await shows(page), resting(later, { file: OTHER, saving: true, refusal: later.drops.saving }));
          await press(SAVE);
          note(`${lang}, saved`, await shows(page), resting(later, { file: OTHER }));
          note(`${lang}, saving, said`, await heard(), [form.drops.saving, later.drops.saving, '']);
          note(`${lang}, the same place`, await page.evaluate((selector) => document.querySelector(selector) === window.__alert && window.__alert.getAttribute('role') === 'alert', REFUSAL), true);
          const locked = () => page.evaluate((selector) => { const zone = document.querySelector(selector).closest('.file-picker'); return [zone.querySelector('.file-picker-help')?.textContent ?? null, zone.querySelector('[role="alert"]').textContent, zone.querySelector('input').getAttribute('aria-describedby').split(' ').map((id) => document.getElementById(id)?.textContent ?? `no ${id}`).join('')]; }, MORE);
          note(`${lang}, locked`, await locked(), [later.locked[1], '', later.locked[1]]);
          await drop(page, [NOTES], MORE);
          note(`${lang}, locked, a drop`, await locked(), [null, later.locked[1], later.locked[1]]);
        }
        const wrong = seen.filter(({ ok }) => !ok);
        const evidence = wrong.length ? JSON.stringify(wrong) : `${seen.length} readings in ${LANGUAGES.length} languages`;
        record('3.3.1', wrong.length === 0, `each refused drop is told what was wrong with it, beside the control and describing it: ${evidence}`);
        record('3.3.3', wrong.length === 0, `and what to do: ${evidence}`);
        record('4.1.3', wrong.length === 0, `announced once, in a place that was there and empty, focus left where it was: ${evidence}`);
      },
    },
    {
      // The control names the file the page has and no other: one it does not take up gives way to the one before, which
      // may then be chosen again, and one let go of is no longer named. The same file chosen again, which Chrome says with
      // `cancel` and a new object for it, answers a refusal as any choice does; a chooser closed with nothing chosen,
      // `cancel` too, leaves it. No test can have the browser's own chooser do either, so both are sent.
      name: 'page-kit-file-picker-names',
      method: 'j-forms',
      rows: ['SUP05'],
      run: async ({ page, open, record }) => {
        const form = FORMS['en-GB'];
        await open('page-kit-file-picker');
        const at = [];
        const act = async (what) => { await what(); at.push(await shows(page)); };
        await act(() => choose(page, NOT_TAKEN_UP));
        await act(() => choose(page, NOTES));
        await act(() => choose(page, NOT_TAKEN_UP));
        await act(() => drop(page, [NOT_TAKEN_UP]));
        await act(() => drop(page, [OTHER]));
        await act(() => page.locator(LET_GO).click());
        await act(() => choose(page, OTHER));
        const due = [null, NOTES, NOTES, NOTES, OTHER, null, OTHER].map((file) => resting(form, { file }));
        const closed = (picks) => page.locator(PICKER).evaluate((e, isPick) => {
          if (isPick) {
            const again = new DataTransfer();
            again.items.add(new File(['Example'], e.files[0].name, { type: 'text/plain' }));
            e.files = again.files;
          }
          e.dispatchEvent(new Event('cancel', { bubbles: true }));
        }, picks);
        await refuse(page, 'wrongKind');
        for (const picks of [false, true]) await act(() => closed(picks));
        due.push(resting(form, { file: OTHER, refusal: form.drops.wrongKind }), resting(form, { file: OTHER }));
        record('SUP05', same(at, due), `the control names the file in use, whatever was offered since, and the same one can be chosen again: ${JSON.stringify(at)}`);
      },
    },
  ],
});
