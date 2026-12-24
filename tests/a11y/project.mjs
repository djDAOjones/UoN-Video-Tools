// The lobbies' declarations for the accessibility gate (UVT-8, UVT-11), the root's own file since the pack wrote its
// starter. The gate's server (scripts/serve-lobby.mjs) serves a fresh build of lobby/Lobby.tsx under the system's
// temporary folder, at the Pages base path, as GitHub Pages serves the preview: the staff lobby for the preview there,
// and beside it, each in its own folder, the staff and the student lobby built for Xerte, so every lobby page that is
// published is checked first. Each page is checked in English and the staff preview and the student lobby in the
// languages its script switches to: the TSX source its lint step reads, the reviewed ARIA snapshots, what the
// adaptations must keep, and a journey for each applicable row a journey method checks. The links that leave the site,
// to Xerte, Teams, Self Service and email, are checked by their attributes and never opened: no key is pressed on a
// link before the check has found it is a tool's in the site, and each state's setup refuses, in the browser, every
// request for a host but the page's server, so whatever a check presses or clicks reaches nothing outside the machine.
// Features live in project/a11y/coverage.json, with their evidence.
import { pageKit } from './page-kit.mjs';

/* global document, window, getComputedStyle, localStorage, navigator, setTimeout -- in the callbacks page.evaluate runs in the browser */
// The gate's own port, or the run's A11Y_PORT, which the runner hands to every child: two checkouts on one machine
// can then run their gates at the same time (UVT-24). Not 4190: browsers refuse it.
const PORT = Number(process.env.A11Y_PORT || 4180);
// The Pages base path, as the deploy workflow derives it from the repository's name; serve-lobby.mjs reads the same.
const base = process.env.BASE_PATH || '/UoN-Video-Tools/';

const XERTE = 'https://xerte.nottingham.ac.uk/';
const TITLE = 'UoN Staff Video Tools';
const STUDENT_TITLE = 'UoN Student Video Tools';
const LEDE = 'Tools for making University of Nottingham videos, each one in your browser. Choose a tool to open it here.';
const STUDENT_LEDE = 'Tools for making videos for your studies, each one in your browser. Choose a tool to open it here.';
const HELP = 'Staff: ask in the Creators team on Teams (new tab)';
const STUDENT_HELP = 'Students: get help through Self Service (new tab)';
const TEAMS = 'https://teams.microsoft.com/l/team/19%3A14c7a4d2bf43456fa0c3c52c851fb097%40thread.tacv2/conversations?groupId=bd942b5f-5389-410c-abf2-9ba087360738&tenantId=67bda7ee-fd80-41ef-ac91-358418290a1e';
const SELF_SERVICE = 'https://selfservice.nottingham.ac.uk';
const ROUTE_PLOTTER = `${XERTE}play_56450`;
const ADDRESS = 'joe.bell@nottingham.ac.uk';
const STUDENT_LOBBY = `${XERTE}play_57303`;

// The switch's languages, each offered by its own name; and, in each, what the page says when it changes, when the
// address is copied and when it is not, as lobby/words.ts has them, reviewed.
const LANGUAGES = ['en-GB', 'zh-Hans', 'ms-MY'];
const LANGUAGE_NAMES = { 'en-GB': 'English', 'zh-Hans': '中文', 'ms-MY': 'Bahasa Malaysia' };
const SWITCHED = { 'en-GB': 'Page language: English.', 'zh-Hans': '页面语言：中文。', 'ms-MY': 'Bahasa halaman: Bahasa Malaysia.' };
const COPIED_IN = { 'en-GB': 'Address copied.', 'zh-Hans': '地址已复制。', 'ms-MY': 'Alamat telah disalin.' };
const COPY_FAILED_IN = {
  'en-GB': 'The address could not be copied. Select it and copy it yourself.',
  'zh-Hans': '无法复制地址。请选中地址后自行复制。',
  'ms-MY': 'Alamat tidak dapat disalin. Pilih alamat itu dan salin sendiri.',
};
const COPIED = COPIED_IN['en-GB'];
const COPY_FAILED = COPY_FAILED_IN['en-GB'];
// A machine-translated page's better-wording link: an email, its subject the lobby's English name and the language.
const feedback = (title, tag) => `mailto:${ADDRESS}?subject=${encodeURIComponent(`${title} translation: ${LANGUAGE_NAMES[tag]}`)}`;

// The staff preview's blocks in reading order, reviewed against lobby/Lobby.tsx: the title, the lede, each tool's tile
// by its name, row by row across the two columns, the sharing panel by its heading, then the footer; and the student
// lobby's. What 1.3.2's journey compares.
const READING = {
  home: [TITLE, LEDE, 'UoN Staff Video Finisher', 'UoN Student Video Finisher', 'Route Plotter', 'UoN Name Graphics Generator', 'Sharing with students', 'Accessibility statement', 'Help and feedback', 'Need help with a tool?', HELP],
  'xerte-student': [STUDENT_TITLE, STUDENT_LEDE, 'UoN Student Video Finisher', 'Route Plotter', 'UoN Name Graphics Generator', 'Accessibility statement', 'Help and feedback', 'Need help with a tool?', STUDENT_HELP],
};
// Everything Tab reaches, in the order it must (2.4.3): the skip link, the language switch's three buttons, each
// tool's link, the copy button on the staff lobby, the accessibility statement's disclosure and the help link. On
// Xerte, Name Graphics has no link until it ships.
const FOCUS = {
  home: ['Skip to main content', 'English', '中文', 'Bahasa Malaysia', 'UoN Staff Video Finisher', 'UoN Student Video Finisher', 'Route Plotter', 'UoN Name Graphics Generator', 'Copy address', 'Accessibility statement', HELP],
  'xerte-student': ['Skip to main content', 'English', '中文', 'Bahasa Malaysia', 'UoN Student Video Finisher', 'Route Plotter', 'Accessibility statement', STUDENT_HELP],
};
// The tools in the preview's site, each with the folder it hands off to: the Finisher's staff and student editions
// each in its own folder (UVT-10), the staff edition first, and Name Graphics.
const TOOLS = [
  { name: 'UoN Staff Video Finisher', target: 'finisher/' },
  { name: 'UoN Student Video Finisher', target: 'finisher-student/' },
  { name: 'UoN Name Graphics Generator', target: 'name-graphics/' },
];
const TOOL_LINKS = 'main .tool-name a';
// The accessibility statement's paragraphs, each shown when it is open, in every language.
const STATEMENT_PARAGRAPHS = 5;
// Anything that takes input, a choice or a value: none on these pages, whose only controls are links, the language
// switch's buttons, the copy button and the statement's disclosure (3.2.2, 3.3.5).
const INPUTS = 'input, select, textarea, [contenteditable]:not([contenteditable="false"]), [role~="textbox"], [role~="searchbox"], [role~="combobox"], [role~="spinbutton"], [role~="slider"], [role~="checkbox"], [role~="radio"], [role~="switch"], [role~="listbox"], [role~="option"]';

// Each page the gate checks: its path, its lobby, the language its setup picks (none: English), its title, how many
// tags each tile carries, and the links on it that leave the site, by where they are: each tool's on Xerte and
// Route Plotter's everywhere opening as the whole window, never inside Xerte's frame (UVT-11), the help link in a new
// tab, as its words say, and, on a translated page, the better-wording email.
const STATES = {
  home: { path: base, edition: 'staff', language: null, title: TITLE, tags: [1, 1, 1, 1], outside: [{ at: 'main .tools > li:nth-child(3) .tool-name a', href: ROUTE_PLOTTER, target: '_top' }, { at: '.footer-contact-link', href: TEAMS, target: '_blank', rel: 'noopener' }] },
  'home-zh-hans': { path: base, edition: 'staff', language: 'zh-Hans', title: 'UoN 教职员工视频工具', tags: [1, 1, 1, 1], outside: [{ at: 'main .tools > li:nth-child(3) .tool-name a', href: ROUTE_PLOTTER, target: '_top' }, { at: '.footer-contact-link', href: TEAMS, target: '_blank', rel: 'noopener' }, { at: '#machine-note-link', href: feedback(TITLE, 'zh-Hans') }] },
  'home-ms-my': { path: base, edition: 'staff', language: 'ms-MY', title: 'Alat Video Kakitangan UoN', tags: [1, 1, 1, 1], outside: [{ at: 'main .tools > li:nth-child(3) .tool-name a', href: ROUTE_PLOTTER, target: '_top' }, { at: '.footer-contact-link', href: TEAMS, target: '_blank', rel: 'noopener' }, { at: '#machine-note-link', href: feedback(TITLE, 'ms-MY') }] },
  'xerte-staff': { path: `${base}xerte-staff/`, edition: 'staff', language: null, title: TITLE, tags: [1, 1, 1, 2], outside: [{ at: 'main .tools > li:nth-child(1) .tool-name a', href: `${XERTE}play_56624`, target: '_top' }, { at: 'main .tools > li:nth-child(2) .tool-name a', href: `${XERTE}play_57300`, target: '_top' }, { at: 'main .tools > li:nth-child(3) .tool-name a', href: ROUTE_PLOTTER, target: '_top' }, { at: '.footer-contact-link', href: TEAMS, target: '_blank', rel: 'noopener' }] },
  'xerte-student': { path: `${base}xerte-student/`, edition: 'student', language: null, title: STUDENT_TITLE, tags: [0, 0, 1], outside: [{ at: 'main .tools > li:nth-child(1) .tool-name a', href: `${XERTE}play_57300`, target: '_top' }, { at: 'main .tools > li:nth-child(2) .tool-name a', href: ROUTE_PLOTTER, target: '_top' }, { at: '.footer-contact-link', href: SELF_SERVICE, target: '_blank', rel: 'noopener' }] },
  'xerte-student-ms-my': { path: `${base}xerte-student/`, edition: 'student', language: 'ms-MY', title: 'Alat Video Pelajar UoN', tags: [0, 0, 1], outside: [{ at: 'main .tools > li:nth-child(1) .tool-name a', href: `${XERTE}play_57300`, target: '_top' }, { at: 'main .tools > li:nth-child(2) .tool-name a', href: ROUTE_PLOTTER, target: '_top' }, { at: '.footer-contact-link', href: SELF_SERVICE, target: '_blank', rel: 'noopener' }, { at: '#machine-note-link', href: feedback(STUDENT_TITLE, 'ms-MY') }] },
};

// The name of the focused element, by its words; null on the page itself.
const focused = (page) => page.evaluate(() => {
  const e = document.activeElement;
  if (!e || e === document.body) return null;
  return e.textContent.trim();
});
// The language switch's button for a language, and which language each lobby marks current.
const languageButton = (page, tag) => page.locator(`#language-switcher button[data-language="${tag}"]`);
const currentLanguages = (page) => page.locator('#language-switcher [aria-current="true"]').evaluateAll((els) => els.map((e) => e.dataset.language));
// Whether each language's button, in the switch's order, is underlined, the current language's mark that is not its
// fill: colour, which forced colours take away.
const languageMarks = (page) => page.locator('#language-switcher button').evaluateAll((els) => els.map((e) => getComputedStyle(e).textDecorationLine.includes('underline')));
const pageLanguage = (page) => page.evaluate(() => document.documentElement.lang);
const statusText = (page, id) => page.locator(`#${id}`).evaluate((e) => ({ text: e.textContent, role: e.getAttribute('role') }));
const waitForStatus = (page, id, text) => page.waitForFunction(([i, t]) => document.getElementById(i)?.textContent === t, [id, text], { timeout: 3_000 }).catch(() => undefined);
// Whether each link that leaves the site goes where it should, opening as it should.
const outsideKept = async (page, outside) => {
  const found = await Promise.all(outside.map((o) => page.locator(o.at).evaluate((a) => ({ href: a.getAttribute('href'), target: a.getAttribute('target'), rel: a.getAttribute('rel') }))));
  return { found, kept: found.every((f, i) => f.href === outside[i].href && f.target === (outside[i].target ?? null) && f.rel === (outside[i].rel ?? null)) };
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

// Once for each browser context: every request for a host but the page's server is refused in the browser, a new
// tab's too, so no check reaches Xerte, Teams or Self Service whatever it presses or clicks, the extended run's touch
// probe among them, which clicks the last control, the help link; and the page may write to the clipboard and read
// it back, so copying can be checked. An engine that names no such permission copies and fails, and says so.
const guarded = new WeakSet();
const guard = async (page) => {
  const context = page.context();
  if (guarded.has(context)) return;
  guarded.add(context);
  await context.route((url) => url.origin !== ORIGIN, (route) => route.abort('blockedbyclient'));
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: ORIGIN }).catch(() => undefined);
};
// Each state's setup: the guard, then the page as on a first visit, its language remembered by an earlier check
// forgotten; then, for a translated state, its language chosen on the switch, as a person would, and said, and the
// page opened again, as on their next visit: in that language, unannounced, focus starting at the top.
const prepare = (language) => async ({ page }) => {
  await guard(page);
  if (await page.evaluate(() => localStorage.length > 0)) {
    await page.evaluate(() => localStorage.clear());
    await page.reload();
  }
  if (!language) return;
  await languageButton(page, language).click();
  await waitForStatus(page, 'language-status', SWITCHED[language]);
  await page.reload();
};

// Whether each of a selector's elements shows whole, and there are as many as given: there, inside the viewport's
// width, its text not cut off by the element itself, and unclipped by its containers, as the gate judges a kept
// selector. The open statement's paragraphs; the language status once it speaks.
const shownWhole = (page, selector, count) => page.locator(selector).evaluateAll((ps, n) => ps.length === n && ps.every((p) => {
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
}), count);
const statementShown = (page) => shownWhole(page, 'footer details p', STATEMENT_PARAGRAPHS);

// What the adaptations must keep working on the preview: each tool's link in the site, clicked where it now lies,
// hands off to its tool's address, and Back returns to the lobby with every tool's link, so the next check starts
// from the lobby.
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

// What every page must keep under the adaptations: the logo, the switch, the title and lede, each tile's name, line
// and every tag, one selector each, so an adaptation that loses any one of them fails (1.4.10, 1.4.12), the
// translation note on a translated page, the staff lobby's sharing panel and its button, and the footer; the checked
// language's mark as a cue; and as functions, the current language underlined, it alone, wherever focus is on the
// switch, the statement opening with every paragraph whole, the switch choosing
// another language and saying so, the copy saying it copied and, refused, what to do, each shown whole, in the page's
// language, the links that leave the site as they should be, and on
// the preview the handoff to each tool in the site.
const keeps = (name) => {
  const s = STATES[name];
  const tiles = s.tags.flatMap((count, i) => {
    const tile = `main .tools > li:nth-child(${i + 1})`;
    return [`${tile} .tool-name`, `${tile} .tool-text`, ...Array.from({ length: count }, (_, k) => `${tile} .tool-tags > li:nth-child(${k + 1})`)];
  });
  const other = s.language ? 'en-GB' : 'ms-MY';
  return {
    content: [
      '.brand-logo', '#language-switcher', 'h1', 'main .lede',
      ...(s.language ? ['#machine-note-title', '#machine-note p:nth-child(2)', '#machine-note-link'] : []),
      ...tiles,
      ...(s.edition === 'staff' ? ['main .panel h2', 'main .panel p', '#student-lobby-address', '#copy-address'] : []),
      'footer summary', '.footer-help h2', '.footer-help h3', '.footer-contact-link',
    ],
    cues: ['#language-switcher [aria-current="true"]'],
    functions: [
      ...(name === 'home' ? TOOLS.map(handoff) : []),
      {
        name: 'the links that leave the site go where they should, as they should',
        run: async ({ page }) => (await outsideKept(page, s.outside)).kept,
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
      {
        name: `choose ${LANGUAGE_NAMES[other]} on the switch, said in its status, shown whole`,
        run: async ({ page }) => {
          await languageButton(page, other).click();
          await waitForStatus(page, 'language-status', SWITCHED[other]);
          return (await pageLanguage(page)) === other && (await statusText(page, 'language-status')).text === SWITCHED[other]
            && JSON.stringify(await currentLanguages(page)) === JSON.stringify([other]) && (await shownWhole(page, '#language-status', 1));
        },
      },
      {
        name: 'the current language marked by more than its fill, and by that mark alone, wherever focus is on the switch',
        run: async ({ page }) => {
          const current = s.language ?? 'en-GB';
          const marks = [];
          for (const tag of LANGUAGES) {
            await languageButton(page, tag).focus();
            marks.push(await languageMarks(page));
          }
          return marks.every((m) => JSON.stringify(m) === JSON.stringify(LANGUAGES.map((tag) => tag === current)));
        },
      },
      ...(s.edition === 'staff' ? [{
        name: 'copy the student lobby\'s address, then copy it refused, each said in its status and shown whole',
        run: async ({ page }) => {
          const tag = s.language ?? 'en-GB';
          await page.locator('#copy-address').click();
          await waitForStatus(page, 'copy-status', COPIED_IN[tag]);
          const copied = (await statusText(page, 'copy-status')).text === COPIED_IN[tag] && (await shownWhole(page, '#copy-status', 1));
          await page.evaluate(() => { navigator.clipboard.writeText = () => Promise.reject(new Error('refused')); });
          await page.locator('#copy-address').click();
          await waitForStatus(page, 'copy-status', COPY_FAILED_IN[tag]);
          return copied && (await statusText(page, 'copy-status')).text === COPY_FAILED_IN[tag] && (await shownWhole(page, '#copy-status', 1));
        },
      }] : []),
    ],
  };
};

// After each change of state, in each language: the statement opened, and the staff lobby's sharing panel once the
// address is copied, captured from serve-lobby.mjs's build at 1280 × 800, 2026-12-04, and reviewed against
// lobby/words.ts (UVT-11); the student lobby's statement is the staff lobby's, word for word. What 4.1.2's
// interactions compare.
const STATEMENT_SNAPSHOTS = {
  'en-GB': `- contentinfo:
  - group:
    - heading "Accessibility statement" [level=2]
    - paragraph: This statement covers this page alone, not the tools it lists.
    - paragraph: We want everyone to be able to use this page, and we aim for it to meet the Web Content Accessibility Guidelines (WCAG) 2.2 at level AAA.
    - paragraph: "Before this page is published, automated checks test it against those guidelines: its contrast, its use by keyboard alone, where focus goes and how it shows, its text when enlarged or spaced out, and its layout on a narrow screen. No one has yet tested it with a screen reader."
    - paragraph: If something on this page does not work for you, tell us through the help link below.
    - paragraph: This statement was last updated on 4 December 2026.`,
  'zh-Hans': `- contentinfo:
  - group:
    - heading "无障碍声明" [level=2]
    - paragraph: 本声明仅适用于本页面，不适用于页面中列出的工具。
    - paragraph: 我们希望每个人都能使用本页面，并力求使其符合《Web 内容无障碍指南》（WCAG）2.2 的 AAA 级标准。
    - paragraph: 本页面发布前，会经过自动检查，按照这些指南对其进行测试：对比度、仅用键盘的操作、焦点的位置和显示方式、放大或加大间距后的文字，以及在窄屏幕上的布局。目前尚未有人使用屏幕阅读器对其进行测试。
    - paragraph: 如果本页面上的某些内容对您不适用，请通过下方的帮助链接告诉我们。
    - paragraph: 本声明最后更新于 2026年12月4日。`,
  'ms-MY': `- contentinfo:
  - group:
    - heading "Kenyataan kebolehcapaian" [level=2]
    - paragraph: Kenyataan ini meliputi halaman ini sahaja, bukan alat yang disenaraikannya.
    - paragraph: Kami mahu semua orang dapat menggunakan halaman ini, dan kami menyasarkan agar ia memenuhi Garis Panduan Kebolehcapaian Kandungan Web (WCAG) 2.2 pada tahap AAA.
    - paragraph: "Sebelum halaman ini diterbitkan, semakan automatik mengujinya berdasarkan garis panduan tersebut: kontrasnya, penggunaannya dengan papan kekunci sahaja, ke mana fokus bergerak dan cara ia ditunjukkan, teksnya apabila dibesarkan atau dijarakkan, dan susun aturnya pada skrin yang sempit. Belum ada sesiapa yang mengujinya dengan pembaca skrin."
    - paragraph: Jika sesuatu di halaman ini tidak berfungsi untuk anda, beritahu kami melalui pautan bantuan di bawah.
    - paragraph: Kenyataan ini kali terakhir dikemas kini pada 4 Disember 2026.`,
};
const COPY_SNAPSHOTS = {
  'en-GB': `- main:
  - region "Sharing with students":
    - heading "Sharing with students" [level=2]
    - paragraph: "Students have their own lobby, which lists only the tools marked Everyone. Send them this address:"
    - paragraph:
      - text: https://xerte.nottingham.ac.uk/play_57303
      - button "Copy address"
    - status: Address copied.`,
  'zh-Hans': `- main:
  - region "与学生分享":
    - heading "与学生分享" [level=2]
    - paragraph: 学生有自己的工具页面，只列出标记为“所有人”的工具。请将此地址发送给他们：
    - paragraph:
      - text: https://xerte.nottingham.ac.uk/play_57303
      - button "复制地址"
    - status: 地址已复制。`,
  'ms-MY': `- main:
  - region "Berkongsi dengan pelajar":
    - heading "Berkongsi dengan pelajar" [level=2]
    - paragraph: "Pelajar mempunyai lobi mereka sendiri, yang hanya menyenaraikan alat bertanda Semua orang. Hantar alamat ini kepada mereka:"
    - paragraph:
      - text: https://xerte.nottingham.ac.uk/play_57303
      - button "Salin alamat"
    - status: Alamat telah disalin.`,
};

// Each state's reviewed ARIA snapshot, captured with Playwright's ariaSnapshot from serve-lobby.mjs's build at
// 1280 × 800, 2026-12-04, its language chosen on the switch as the state's setup chooses it, and reviewed against
// lobby/Lobby.tsx and lobby/words.ts (UVT-11): the banner's skip link, logo and the language group with its three
// buttons and status, which the snapshot shows without the current mark (the keeps and journeys check it); on a translated page the machine-translation note as a region with its email link; the title,
// the lede and each tool's tile, a name, a line and its tags, Name Graphics unlinked on Xerte; on the staff lobby the
// sharing panel, the address, the copy button and its status; and the footer.
const SNAPSHOTS = {
  'home': `- banner:
  - link "Skip to main content":
    - /url: "#main"
  - img "University of Nottingham"
  - group "Page language":
    - text: Page language
    - button "English"
    - button "中文"
    - button "Bahasa Malaysia"
    - status
- main:
  - heading "UoN Staff Video Tools" [level=1]
  - paragraph: Tools for making University of Nottingham videos, each one in your browser. Choose a tool to open it here.
  - list:
    - listitem:
      - heading "UoN Staff Video Finisher" [level=2]:
        - link "UoN Staff Video Finisher":
          - /url: finisher/
      - paragraph: Add the University's approved branding to a video, level its audio, and save it the right size for where it's going. Nothing is uploaded.
      - list:
        - listitem: Staff only
    - listitem:
      - heading "UoN Student Video Finisher" [level=2]:
        - link "UoN Student Video Finisher":
          - /url: finisher-student/
      - paragraph: The students' version, for videos that students make. Use it when you make a video with students.
      - list:
        - listitem: Everyone
    - listitem:
      - heading "Route Plotter" [level=2]:
        - link "Route Plotter":
          - /url: https://xerte.nottingham.ac.uk/play_56450
      - paragraph: Draw a route over a map or picture and save it as a video.
      - list:
        - listitem: Everyone
    - listitem:
      - heading "UoN Name Graphics Generator" [level=2]:
        - link "UoN Name Graphics Generator":
          - /url: name-graphics/
      - paragraph: Make a name caption, a lower third, to lay over your video. Nothing you type leaves your computer.
      - list:
        - listitem: Everyone
  - region "Sharing with students":
    - heading "Sharing with students" [level=2]
    - paragraph: "Students have their own lobby, which lists only the tools marked Everyone. Send them this address:"
    - paragraph:
      - text: https://xerte.nottingham.ac.uk/play_57303
      - button "Copy address"
    - status
- contentinfo:
  - group:
    - heading "Accessibility statement" [level=2]
  - heading "Help and feedback" [level=2]
  - heading "Need help with a tool?" [level=3]
  - list:
    - listitem:
      - 'link "Staff: ask in the Creators team on Teams (new tab)"':
        - /url: ${TEAMS}`,
  'home-zh-hans': `- banner:
  - link "跳至内容":
    - /url: "#main"
  - img "University of Nottingham"
  - group "页面语言":
    - text: 页面语言
    - button "English"
    - button "中文"
    - button "Bahasa Malaysia"
    - status
- main:
  - region "机器翻译":
    - paragraph: 机器翻译
    - paragraph: 本页面由机器从英文翻译而来，部分措辞可能有误。
    - paragraph:
      - link "发送电子邮件至 joe.bell@nottingham.ac.uk，提出更好的措辞":
        - /url: mailto:joe.bell@nottingham.ac.uk?subject=UoN%20Staff%20Video%20Tools%20translation%3A%20%E4%B8%AD%E6%96%87
  - heading "UoN 教职员工视频工具" [level=1]
  - paragraph: 用于制作诺丁汉大学视频的工具，均在您的浏览器中运行。选择一个工具即可在此打开。
  - list:
    - listitem:
      - heading "UoN 教职员工视频成片工具" [level=2]:
        - link "UoN 教职员工视频成片工具":
          - /url: finisher/
      - paragraph: 为视频添加大学批准的品牌标识，调整音频电平，并按用途保存为合适的大小。不会上传任何内容。
      - list:
        - listitem: 仅限教职员工
    - listitem:
      - heading "UoN 学生视频成片工具" [level=2]:
        - link "UoN 学生视频成片工具":
          - /url: finisher-student/
      - paragraph: 学生版本，用于学生制作的视频。与学生一起制作视频时请使用它。
      - list:
        - listitem: 所有人
    - listitem:
      - heading "Route Plotter" [level=2]:
        - link "Route Plotter":
          - /url: https://xerte.nottingham.ac.uk/play_56450
      - paragraph: 在地图或图片上绘制路线，并保存为视频。
      - list:
        - listitem: 所有人
    - listitem:
      - heading "UoN 姓名字幕生成器" [level=2]:
        - link "UoN 姓名字幕生成器":
          - /url: name-graphics/
      - paragraph: 制作姓名字幕（下三分之一字幕），叠加在您的视频上。您输入的内容不会离开您的电脑。
      - list:
        - listitem: 所有人
  - region "与学生分享":
    - heading "与学生分享" [level=2]
    - paragraph: 学生有自己的工具页面，只列出标记为“所有人”的工具。请将此地址发送给他们：
    - paragraph:
      - text: https://xerte.nottingham.ac.uk/play_57303
      - button "复制地址"
    - status
- contentinfo:
  - group:
    - heading "无障碍声明" [level=2]
  - heading "帮助和反馈" [level=2]
  - heading "需要工具使用方面的帮助？" [level=3]
  - list:
    - listitem:
      - link "教职员工：在 Teams 上的创作团队中提问（在新标签页中打开）":
        - /url: ${TEAMS}`,
  'home-ms-my': `- banner:
  - link "Langkau ke kandungan utama":
    - /url: "#main"
  - img "University of Nottingham"
  - group "Bahasa halaman":
    - text: Bahasa halaman
    - button "English"
    - button "中文"
    - button "Bahasa Malaysia"
    - status
- main:
  - region "Terjemahan mesin":
    - paragraph: Terjemahan mesin
    - paragraph: Halaman ini diterjemahkan daripada bahasa Inggeris oleh komputer, jadi beberapa perkataan mungkin tidak tepat.
    - paragraph:
      - link "Cadangkan perkataan yang lebih baik melalui e-mel ke joe.bell@nottingham.ac.uk":
        - /url: mailto:joe.bell@nottingham.ac.uk?subject=UoN%20Staff%20Video%20Tools%20translation%3A%20Bahasa%20Malaysia
  - heading "Alat Video Kakitangan UoN" [level=1]
  - paragraph: Alat untuk membuat video Universiti Nottingham, setiap satunya berjalan dalam pelayar anda. Pilih alat untuk membukanya di sini.
  - list:
    - listitem:
      - heading "Penyiap Video Kakitangan UoN" [level=2]:
        - link "Penyiap Video Kakitangan UoN":
          - /url: finisher/
      - paragraph: Tambahkan penjenamaan Universiti yang diluluskan pada video, seimbangkan audionya dan simpan dalam saiz yang sesuai untuk tujuannya. Tiada apa-apa dimuat naik.
      - list:
        - listitem: Kakitangan sahaja
    - listitem:
      - heading "Penyiap Video Pelajar UoN" [level=2]:
        - link "Penyiap Video Pelajar UoN":
          - /url: finisher-student/
      - paragraph: Versi pelajar, untuk video yang dibuat oleh pelajar. Gunakannya apabila anda membuat video bersama pelajar.
      - list:
        - listitem: Semua orang
    - listitem:
      - heading "Route Plotter" [level=2]:
        - link "Route Plotter":
          - /url: https://xerte.nottingham.ac.uk/play_56450
      - paragraph: Lukis laluan di atas peta atau gambar dan simpan sebagai video.
      - list:
        - listitem: Semua orang
    - listitem:
      - heading "Penjana Grafik Nama UoN" [level=2]:
        - link "Penjana Grafik Nama UoN":
          - /url: name-graphics/
      - paragraph: Buat kapsyen nama, iaitu grafik sepertiga bawah, untuk diletakkan di atas video anda. Apa-apa yang anda taip tidak meninggalkan komputer anda.
      - list:
        - listitem: Semua orang
  - region "Berkongsi dengan pelajar":
    - heading "Berkongsi dengan pelajar" [level=2]
    - paragraph: "Pelajar mempunyai lobi mereka sendiri, yang hanya menyenaraikan alat bertanda Semua orang. Hantar alamat ini kepada mereka:"
    - paragraph:
      - text: https://xerte.nottingham.ac.uk/play_57303
      - button "Salin alamat"
    - status
- contentinfo:
  - group:
    - heading "Kenyataan kebolehcapaian" [level=2]
  - heading "Bantuan dan maklum balas" [level=2]
  - heading "Perlukan bantuan dengan alat?" [level=3]
  - list:
    - listitem:
      - 'link "Kakitangan: tanya dalam pasukan pencipta di Teams (dibuka dalam tab baharu)"':
        - /url: ${TEAMS}`,
  'xerte-staff': `- banner:
  - link "Skip to main content":
    - /url: "#main"
  - img "University of Nottingham"
  - group "Page language":
    - text: Page language
    - button "English"
    - button "中文"
    - button "Bahasa Malaysia"
    - status
- main:
  - heading "UoN Staff Video Tools" [level=1]
  - paragraph: Tools for making University of Nottingham videos, each one in your browser. Choose a tool to open it here.
  - list:
    - listitem:
      - heading "UoN Staff Video Finisher" [level=2]:
        - link "UoN Staff Video Finisher":
          - /url: https://xerte.nottingham.ac.uk/play_56624
      - paragraph: Add the University's approved branding to a video, level its audio, and save it the right size for where it's going. Nothing is uploaded.
      - list:
        - listitem: Staff only
    - listitem:
      - heading "UoN Student Video Finisher" [level=2]:
        - link "UoN Student Video Finisher":
          - /url: https://xerte.nottingham.ac.uk/play_57300
      - paragraph: The students' version, for videos that students make. Use it when you make a video with students.
      - list:
        - listitem: Everyone
    - listitem:
      - heading "Route Plotter" [level=2]:
        - link "Route Plotter":
          - /url: https://xerte.nottingham.ac.uk/play_56450
      - paragraph: Draw a route over a map or picture and save it as a video.
      - list:
        - listitem: Everyone
    - listitem:
      - heading "UoN Name Graphics Generator" [level=2]
      - paragraph: Make a name caption, a lower third, to lay over your video. Nothing you type leaves your computer.
      - list:
        - listitem: Everyone
        - listitem: Coming soon
  - region "Sharing with students":
    - heading "Sharing with students" [level=2]
    - paragraph: "Students have their own lobby, which lists only the tools marked Everyone. Send them this address:"
    - paragraph:
      - text: https://xerte.nottingham.ac.uk/play_57303
      - button "Copy address"
    - status
- contentinfo:
  - group:
    - heading "Accessibility statement" [level=2]
  - heading "Help and feedback" [level=2]
  - heading "Need help with a tool?" [level=3]
  - list:
    - listitem:
      - 'link "Staff: ask in the Creators team on Teams (new tab)"':
        - /url: ${TEAMS}`,
  'xerte-student': `- banner:
  - link "Skip to main content":
    - /url: "#main"
  - img "University of Nottingham"
  - group "Page language":
    - text: Page language
    - button "English"
    - button "中文"
    - button "Bahasa Malaysia"
    - status
- main:
  - heading "UoN Student Video Tools" [level=1]
  - paragraph: Tools for making videos for your studies, each one in your browser. Choose a tool to open it here.
  - list:
    - listitem:
      - heading "UoN Student Video Finisher" [level=2]:
        - link "UoN Student Video Finisher":
          - /url: https://xerte.nottingham.ac.uk/play_57300
      - paragraph: Add the University's approved branding to your video, level its audio, and save it the right size for where it's going. Nothing is uploaded.
    - listitem:
      - heading "Route Plotter" [level=2]:
        - link "Route Plotter":
          - /url: https://xerte.nottingham.ac.uk/play_56450
      - paragraph: Draw a route over a map or picture and save it as a video.
    - listitem:
      - heading "UoN Name Graphics Generator" [level=2]
      - paragraph: Make a name caption, a lower third, to lay over your video. Nothing you type leaves your computer.
      - list:
        - listitem: Coming soon
- contentinfo:
  - group:
    - heading "Accessibility statement" [level=2]
  - heading "Help and feedback" [level=2]
  - heading "Need help with a tool?" [level=3]
  - list:
    - listitem:
      - 'link "Students: get help through Self Service (new tab)"':
        - /url: https://selfservice.nottingham.ac.uk`,
  'xerte-student-ms-my': `- banner:
  - link "Langkau ke kandungan utama":
    - /url: "#main"
  - img "University of Nottingham"
  - group "Bahasa halaman":
    - text: Bahasa halaman
    - button "English"
    - button "中文"
    - button "Bahasa Malaysia"
    - status
- main:
  - region "Terjemahan mesin":
    - paragraph: Terjemahan mesin
    - paragraph: Halaman ini diterjemahkan daripada bahasa Inggeris oleh komputer, jadi beberapa perkataan mungkin tidak tepat.
    - paragraph:
      - link "Cadangkan perkataan yang lebih baik melalui e-mel ke joe.bell@nottingham.ac.uk":
        - /url: mailto:joe.bell@nottingham.ac.uk?subject=UoN%20Student%20Video%20Tools%20translation%3A%20Bahasa%20Malaysia
  - heading "Alat Video Pelajar UoN" [level=1]
  - paragraph: Alat untuk membuat video bagi pengajian anda, setiap satunya berjalan dalam pelayar anda. Pilih alat untuk membukanya di sini.
  - list:
    - listitem:
      - heading "Penyiap Video Pelajar UoN" [level=2]:
        - link "Penyiap Video Pelajar UoN":
          - /url: https://xerte.nottingham.ac.uk/play_57300
      - paragraph: Tambahkan penjenamaan Universiti yang diluluskan pada video anda, seimbangkan audionya dan simpan dalam saiz yang sesuai untuk tujuannya. Tiada apa-apa dimuat naik.
    - listitem:
      - heading "Route Plotter" [level=2]:
        - link "Route Plotter":
          - /url: https://xerte.nottingham.ac.uk/play_56450
      - paragraph: Lukis laluan di atas peta atau gambar dan simpan sebagai video.
    - listitem:
      - heading "Penjana Grafik Nama UoN" [level=2]
      - paragraph: Buat kapsyen nama, iaitu grafik sepertiga bawah, untuk diletakkan di atas video anda. Apa-apa yang anda taip tidak meninggalkan komputer anda.
      - list:
        - listitem: Akan datang
- contentinfo:
  - group:
    - heading "Kenyataan kebolehcapaian" [level=2]
  - heading "Bantuan dan maklum balas" [level=2]
  - heading "Perlukan bantuan dengan alat?" [level=3]
  - list:
    - listitem:
      - 'link "Pelajar: dapatkan bantuan melalui Self Service (dibuka dalam tab baharu)"':
        - /url: https://selfservice.nottingham.ac.uk`,
};

// The page kit's proof page, served beside the lobbies for this gate alone (UVT-25): its declarations are its own file's.
const kit = pageKit({ base, guard });

export default {
  baseURL: ORIGIN,
  server: { command: `node scripts/serve-lobby.mjs --port ${PORT}`, url: ORIGIN },
  // The pages' sources: the credited jsx-a11y rules judge the markup each page is rendered from.
  lint: ['lobby', 'shared/ui', 'shared/gallery'],
  houseTarget: 44,
  states: [...Object.entries(STATES).map(([name, s]) => ({
    name,
    path: s.path,
    setup: prepare(s.language),
    snapshot: SNAPSHOTS[name],
    keeps: keeps(name),
    // On every page, the things that change state: the statement's disclosure, opened, its words then shown (4.1.2),
    // and on the staff lobby the copy button, its status then saying the address was copied. Nothing moves on its own
    // (the coverage file's moving-content, absent).
    interactions: [
      {
        name: 'open the accessibility statement',
        run: async ({ page }) => {
          await page.locator('footer summary').click();
        },
        snapshot: STATEMENT_SNAPSHOTS[s.language ?? 'en-GB'],
      },
      ...(s.edition === 'staff' ? [{
        name: 'copy the student lobby\'s address',
        run: async ({ page }) => {
          await page.locator('#copy-address').click();
          await page.waitForFunction(() => document.getElementById('copy-status')?.textContent !== '', null, { timeout: 3_000 }).catch(() => undefined);
        },
        snapshot: COPY_SNAPSHOTS[s.language ?? 'en-GB'],
      }] : []),
    ],
  })), ...kit.states],
  // The pages' functions by real keys, at no delay and with the runner's long gap after every key (2.1.1, 2.1.3),
  // each on the control it names, focused by its selector, so a change in the order Tab takes never sends Enter to a
  // link that leaves the site; that order is the journeys' (2.4.3), which press Enter only on a tool's own link. The
  // skip link, Enter, moves focus to the main content; each tool in the preview's site opens by Enter on its link, the
  // check waiting for the handoff to its address, so the next run starts from a settled page; the statement opens by
  // Enter; Enter on a language's button puts the page in that language, on either lobby; and Enter on the copy button
  // copies the address and says so.
  keyboardFunctions: [
    ...kit.keyboardFunctions,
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
    ...['home', 'xerte-student'].map((state) => ({
      name: `switch-language-${state}`,
      state,
      steps: [{ focus: '#language-switcher button[data-language="zh-Hans"]' }, { press: 'Enter' }],
      check: async ({ page }) => {
        await waitForStatus(page, 'language-status', SWITCHED['zh-Hans']);
        return (await pageLanguage(page)) === 'zh-Hans' && (await statusText(page, 'language-status')).text === SWITCHED['zh-Hans']
          && JSON.stringify(await currentLanguages(page)) === JSON.stringify(['zh-Hans']);
      },
    })),
    {
      name: 'copy-address',
      state: 'home',
      steps: [{ focus: '#copy-address' }, { press: 'Enter' }],
      check: async ({ page }) => {
        await waitForStatus(page, 'copy-status', COPIED);
        return (await statusText(page, 'copy-status')).text === COPIED;
      },
    },
  ],
  journeys: [
    ...kit.journeys,
    {
      name: 'reading-and-focus-order',
      method: 'j-order',
      rows: ['1.3.2', '2.4.3'],
      run: async ({ page, open, record, tab }) => {
        const order = [];
        const focus = [];
        for (const state of Object.keys(READING)) {
          await open(state);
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
          const rows = blocks.every((b, i) => i === 0 || b.top > blocks[i - 1].top + 1 || (Math.abs(b.top - blocks[i - 1].top) <= 1 && b.left > blocks[i - 1].left));
          // Within each tile, its name, its line and its tags, top to bottom.
          const tiles = await page.locator('main .tools > li').evaluateAll((els) => els.every((e) => {
            const tops = ['.tool-name', '.tool-text', '.tool-foot'].map((s) => e.querySelector(s).getBoundingClientRect().top);
            return tops.every((t, i) => i === 0 || t > tops[i - 1]);
          }));
          order.push({ state, ok: JSON.stringify(texts) === JSON.stringify(READING[state]) && rows && tiles, texts, rows, tiles });
          const reached = [];
          for (let i = 0; i < FOCUS[state].length; i += 1) {
            await tab();
            reached.push(await focused(page));
          }
          focus.push({ state, ok: JSON.stringify(reached) === JSON.stringify(FOCUS[state]), reached });
        }
        record('1.3.2', order.every((o) => o.ok), `reading order, row by row across the columns, each tile's name, line and tags top to bottom: ${JSON.stringify(order)}`);
        record('2.4.3', focus.every((f) => f.ok), `Tab from the top reached ${JSON.stringify(focus)}; focus opens and closes nothing, the statement opening only when asked`);
      },
    },
    {
      // The lobby's one task, choosing a tool, by keyboard alone, end to end and back (P06, CONF03): focus walks the
      // page in the reviewed order (2.4.3) and changes nothing on its own (3.2.5); only Enter hands off to a tool's
      // address under the base path; Back returns to the lobby whole, checked after each tool in the site. Route
      // Plotter, on Xerte, is checked by its attributes when focused, never opened. The page's one setting, its
      // language, changes only when a language's button is pressed, never as focus passes it, and then changes no
      // context: focus stays on the button, the address and the tabs stay as they were, and the page says its new
      // language (3.2.2). Enter is pressed only once focus is found
      // on the tool's own link, so a change in the order never sends it to a link that leaves the site. The lobby's
      // task ends at the handoff: the gate's server serves the lobbies alone, the tools' pages are their own ledgers'
      // gates, and scripts/deploy-workflow.test.mjs proves CI builds and gathers each tool in the site into it.
      name: 'choose-a-tool-by-keyboard',
      method: 'keyboard',
      rows: ['2.4.3', '3.2.2', '3.2.5', 'P06', 'CONF03'],
      run: async ({ page, open, record, tab }) => {
        const order = FOCUS.home;
        await open('home');
        const start = page.url();
        const pages = page.context().pages().length;
        const reached = [];
        let outside = null;
        // After every step, whether focus alone opened the statement or changed the language.
        let moved = false;
        for (let i = 0; i < order.length; i += 1) {
          await tab();
          reached.push(await focused(page));
          if (reached[i] === 'Route Plotter') outside = await page.evaluate(() => ({ href: document.activeElement.getAttribute('href'), target: document.activeElement.getAttribute('target') }));
          moved = moved || (await statementOpen(page)) || (await pageLanguage(page)) !== 'en-GB';
        }
        await page.waitForTimeout(1_000);
        const unchanged = !moved && page.url() === start && page.context().pages().length === pages && !(await statementOpen(page)) && (await pageLanguage(page)) === 'en-GB';
        record('2.4.3', JSON.stringify(reached) === JSON.stringify(order), `Tab reached ${JSON.stringify(reached)}, the reviewed order`);
        // The setting: from English, Enter on 中文's button, then Space on English's, each reached by Tab.
        await open('home');
        const inputs = await page.locator(INPUTS).count();
        const press = async (name, key) => {
          for (let k = 0; k <= order.indexOf(name); k += 1) await tab();
          const on = await focused(page);
          if (on !== name) return { on, lang: await pageLanguage(page) };
          await page.keyboard.press(key);
          return { on, key };
        };
        const toChinese = await press('中文', 'Enter');
        await waitForStatus(page, 'language-status', SWITCHED['zh-Hans']);
        const chose = { ...toChinese, lang: await pageLanguage(page), still: await focused(page), said: (await statusText(page, 'language-status')).text, current: await currentLanguages(page) };
        await page.locator('#language-switcher button[data-language="en-GB"]').focus();
        await page.keyboard.press('Space');
        await waitForStatus(page, 'language-status', SWITCHED['en-GB']);
        const back = { lang: await pageLanguage(page), still: await focused(page), current: await currentLanguages(page) };
        const stayed = page.url() === start && page.context().pages().length === pages;
        const setting = inputs === 0 && chose.lang === 'zh-Hans' && chose.still === '中文' && chose.said === SWITCHED['zh-Hans'] && JSON.stringify(chose.current) === '["zh-Hans"]'
          && back.lang === 'en-GB' && back.still === 'English' && JSON.stringify(back.current) === '["en-GB"]' && unchanged && stayed;
        record('3.2.2', setting, `no input changes anything as it is set (${inputs} input(s)); the page language, its one setting, stayed English while focus walked the switch (${unchanged}) and changed only when a button was pressed: ${JSON.stringify(chose)}, then ${JSON.stringify(back)}; the address and the tab count stayed (${stayed}); no form, nothing submitted`);
        const handed = [];
        for (const { name, target } of TOOLS) {
          await open('home');
          for (let k = 0; k <= order.indexOf(name); k += 1) await tab();
          const on = await focused(page);
          const own = await page.evaluate((t) => document.activeElement?.getAttribute('href') === t, target);
          if (on !== name || !own) {
            handed.push({ on, to: null, back: false });
            continue;
          }
          await Promise.all([reach(page, target), page.keyboard.press('Enter')]);
          const to = page.url();
          await page.goBack();
          handed.push({ on, to, back: page.url() === start && (await page.locator(TOOL_LINKS).count()) === 4 });
        }
        const targets = handed.every((h, i) => h.on === TOOLS[i].name && h.to === address(TOOLS[i].target));
        const returned = handed.every((h) => h.back);
        const plotter = outside !== null && outside.href === ROUTE_PLOTTER && outside.target === '_top';
        record('3.2.5', unchanged && targets, `focus alone changed nothing (${unchanged}); each tool in the site handed off to its address only on Enter: ${JSON.stringify(handed)}`);
        record('P06', targets && returned && plotter, `each tool in the site handed off by keyboard to its address under the base path, and Back returned to the lobby whole after each: ${JSON.stringify(handed)}; Route Plotter, reached by Tab, goes to ${outside?.href} as the whole window (${outside?.target}), not opened; the tools' pages are their own gates`);
        record('CONF03', targets && returned && plotter && setting, 'the one process, choosing a tool, ran every step by keyboard to its handoff, the language chosen on the way: no third-party step');
      },
    },
    {
      // Each page's title is its heading, in every language the switch shows it in.
      name: 'page-title',
      method: 'j-routes',
      rows: ['2.4.2'],
      run: async ({ page, open, record }) => {
        const seen = [];
        for (const [name, s] of Object.entries(STATES)) {
          await open(name);
          const title = await page.title();
          const heading = (await page.locator('h1').textContent())?.trim();
          seen.push({ name, title, ok: title === s.title && title === heading });
        }
        record('2.4.2', seen.every((s) => s.ok), `each page's title is its reviewed title and its heading: ${JSON.stringify(seen)}`);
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
      // What the pages say back: the language switch, on both lobbies, and the staff lobby's copy button. Nothing takes
      // input or collects anything about the person, and nothing is submitted; each language is chosen by its button,
      // at once, and reversed by pressing another. The one thing that can fail, the copy, says so in text and says
      // what to do, the clipboard's refusal made in the page, and its answers, made to come out of order, never
      // overwrite a newer one. Each change is said in a status, shown and heard, and leaves focus on the button
      // pressed; the language survives a reload, unannounced, under the key every tool shares.
      name: 'language-and-copy',
      method: 'j-forms',
      rows: ['3.3.5', '4.1.3', 'SUP05'],
      run: async ({ page, open, record }) => {
        const lobbies = [];
        for (const state of ['home', 'xerte-student']) {
          await open(state);
          const inputs = await page.locator(INPUTS).count();
          const forms = await page.locator('form').count();
          const legend = (await page.locator('#language-switcher legend').textContent())?.trim();
          const named = (await page.getByRole('group', { name: 'Page language' }).count()) === 1
            && (await Promise.all(LANGUAGES.map((tag) => page.getByRole('group', { name: 'Page language' }).getByRole('button', { name: LANGUAGE_NAMES[tag], exact: true }).count()))).every((c) => c === 1);
          const chosen = [];
          for (const tag of ['zh-Hans', 'ms-MY', 'en-GB']) {
            await languageButton(page, tag).focus();
            await page.keyboard.press('Enter');
            await waitForStatus(page, 'language-status', SWITCHED[tag]);
            const status = await statusText(page, 'language-status');
            const shown = await page.locator('#language-status').isVisible();
            chosen.push({ tag, lang: await pageLanguage(page), said: status.text, role: status.role, shown, on: await page.evaluate(() => document.activeElement?.dataset.language), current: await currentLanguages(page) });
          }
          // Remembered: chosen, then the page reloaded.
          await languageButton(page, 'ms-MY').click();
          await page.reload();
          const kept = { lang: await pageLanguage(page), said: (await statusText(page, 'language-status')).text, current: await currentLanguages(page), stored: await page.evaluate(() => localStorage.getItem('uon-video-helper:language')) };
          lobbies.push({ state, inputs, forms, legend, named, chosen, kept });
        }
        const switched = lobbies.every((l) => l.chosen.every((c) => c.lang === c.tag && c.said === SWITCHED[c.tag] && c.role === 'status' && c.shown && c.on === c.tag && JSON.stringify(c.current) === JSON.stringify([c.tag])));
        const remembered = lobbies.every((l) => l.kept.lang === 'ms-MY' && l.kept.said === '' && JSON.stringify(l.kept.current) === '["ms-MY"]' && l.kept.stored === 'ms-MY');
        const nothingEntered = lobbies.every((l) => l.inputs === 0 && l.forms === 0);
        const labelled = lobbies.every((l) => l.named && l.legend === 'Page language');
        // The copy, on the staff lobby: by keyboard, said and shown, the address on the clipboard, focus kept on the
        // button.
        await open('home');
        await page.locator('#copy-address').focus();
        await page.keyboard.press('Enter');
        await waitForStatus(page, 'copy-status', COPIED);
        const copied = { ...(await statusText(page, 'copy-status')), shown: await page.locator('#copy-status').isVisible() };
        const clipboard = await page.evaluate(() => navigator.clipboard.readText()).catch(() => null);
        const copyFocus = await page.evaluate(() => document.activeElement?.id);
        // Refused: the clipboard refuses in the page, as a browser may, and the status says what to do instead.
        await page.evaluate(() => { navigator.clipboard.writeText = () => Promise.reject(new Error('refused')); });
        await page.keyboard.press('Enter');
        await waitForStatus(page, 'copy-status', COPY_FAILED);
        const refused = { ...(await statusText(page, 'copy-status')), shown: await page.locator('#copy-status').isVisible() };
        const refusedFocus = await page.evaluate(() => document.activeElement?.id);
        // Answers out of order: the clipboard answers each copy only when the check says, so an earlier copy's refusal
        // comes after a later one's success, and a copy still waiting when a language is chosen answers after it. Only
        // the latest copy may speak, and choosing a language forgets one still waiting.
        await open('home');
        await page.evaluate(() => {
          const waiting = [];
          window.__answer = (i, ok) => (ok ? waiting[i].resolve() : waiting[i].reject(new Error('refused')));
          navigator.clipboard.writeText = () => new Promise((resolve, reject) => { waiting.push({ resolve, reject }); });
        });
        const settled = async () => { await page.evaluate(() => new Promise((r) => setTimeout(r, 50))); return (await statusText(page, 'copy-status')).text; };
        await page.locator('#copy-address').click();
        await page.locator('#copy-address').click();
        await page.evaluate(() => window.__answer(1, true));
        const later = await settled();
        await page.evaluate(() => window.__answer(0, false));
        const earlier = await settled();
        await page.locator('#copy-address').click();
        await languageButton(page, 'zh-Hans').click();
        await page.evaluate(() => window.__answer(2, true));
        const afterSwitch = await settled();
        const ordered = { later, earlier, afterSwitch };
        const inOrder = later === COPIED && earlier === COPIED && afterSwitch === '';
        const copyWorks = copied.text === COPIED && copied.role === 'status' && copied.shown && clipboard === STUDENT_LOBBY && copyFocus === 'copy-address';
        const failureSaid = refused.text === COPY_FAILED && refused.role === 'status' && refused.shown && refusedFocus === 'copy-address';
        const evidence = JSON.stringify({ lobbies, copied, clipboard, copyFocus, refused, refusedFocus, ordered });
        record('3.3.5', nothingEntered && labelled && switched && failureSaid, `nothing takes input that would need help; the switch, the group "Page language" under its visible legend, names each language in that language and says the new language when it changes; the copy says what happened and, refused, what to do (${evidence})`);
        record('4.1.3', switched && copyWorks && failureSaid && inOrder, `each change is said in role=status, shown on the page, focus left on the button pressed: the language on both lobbies, the copy and its refusal; answers out of order never overwrite a newer one (${evidence})`);
        record('SUP05', remembered && copyWorks && failureSaid && inOrder, `the chosen language survives a reload under the shared key, unannounced, on both lobbies; the copy reports its own result, the latest, and a refusal what to do (${evidence})`);
      },
    },
  ],
  // The records the report cannot compute; each grounded in a note.
  records: {
    date: '2026-12-04',
    rows: {
      P09: { state: 'pass', note: 'the lobby shares no component with the tools; its first run (UVT-8) ran every state and journey, and when its third link, the Finisher\'s student edition, changed what it offers (UVT-10), the standard AAA run passed again; when the real lobby replaced the placeholder (UVT-11), the standard AAA run passed again for its one state, its statement\'s disclosure and every journey, a keyboard handoff for each tool in the site among them; when its script added the language switch and the copy button (UVT-11), it passed again for six states, the staff lobby for the preview in all three languages and for Xerte, and the student lobby for Xerte in English and Malay' },
      P10: { state: 'pass', note: 'no open finding from the standard run: the first run failed 2.5.5 and SUP03, the links 18 px high, fixed in lobby/Lobby.tsx as 44 px targets; it left the keyboard rows only a journey checks not run, and the journeys here were written; all retested and passing (UVT-8); on the real lobby (UVT-11) the first runs failed 2.4.7, 2.4.13 and forced colours on the tools\' links, their ring drawn round the tile, 2.5.3 on the statement\'s summary, unnamed, and 1.4.8 on paragraphs 16 px apart, and could not measure the logo, an image, nor the tiles\' arrow glyphs: fixed in lobby/ as each link\'s own ring, a heading in the summary, paragraphs 1.5 lines apart and the logo and arrows drawn inline, all retested and passing; when its script came (UVT-11), the first run of the six states failed 2.1.1 on the language switch\'s radios, which Tab reaches as one stop, 2.4.11 and 2.4.12 on a focused radio covered by its own face, 1.4.10 and 1.4.12 on the switch\'s status, hidden from sight, and timed out measuring the radios\' state cues: fixed in lobby/ as three buttons, the current one marked and its focus ring its own, and the status shown as well as said, all retested and passing; the extended run\'s, the VoiceOver journeys and the touch probe on links, are UVT-9\'s (UVT-8.4, UVT-8.5)' },
    },
  },
  // The sampling, by hand through `npm run a11y:sample`: the three lobbies, the page kit's page and each of its parts'
  // (page-kit.mjs lists them, a new one joining by itself), listed, so nothing is walked; the links lead
  // out of the lobby to the tools' pages, which the lobby's server does not serve, or to other sites.
  sample: { routes: [base, `${base}xerte-staff/`, `${base}xerte-student/`, ...kit.routes], engines: ['chromium'], cap: 280 },
};
