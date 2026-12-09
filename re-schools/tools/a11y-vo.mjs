#!/usr/bin/env node
// V31-A11Y stage 4: the VoiceOver journeys through Guidepup, with WebKit and Chromium headed, run serially in the
// owner's attended session (VoiceOver takes the keyboard and speech; nothing else should run). Each declared journey,
// per engine, opens its state, moves VoiceOver into the web content, runs its steps and writes a speech log the report
// judges — the expected phrases against what VoiceOver spoke, in order; the log's own state never stands alone. When
// VoiceOver does not start, or an engine does not launch, every log for it reads blocked with the reason; a step that
// throws reads error. Run by a11y-extended.mjs when the doctor reads vo ready; it starts no server itself. The log is
// Guidepup's capture, not a transcript: the first phrase after a move, every phrase until speech settles after a press
// or the entry, phrases an action spoke joined into one entry, nothing captured during a wait; entry retries clear what
// came before, and a journey that errors keeps no speech. The log also records the phrases per step (V31-A11Y-POLISH),
// so an expected phrase bound to the step that must produce it is judged there.
import { mkdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { baseURL, InputError, loadProject, playwrightLib, rowsOf, toolMain, writeJSON } from './a11y-extended.mjs';
import { pkgInfo } from './a11y-doctor.mjs';

// An error's first line, and its cause's last: Guidepup wraps osascript's error, whose last line names what macOS
// refused, as "Not authorized to send Apple events to Chromium. (-1743)", or a timeout, (-1712), while its own says only
// "Unable to activate application" (Name Graphics, VNG-15: seven journeys so, 2026-11-30, the cause unrecorded).
const lines = (x) => String(x?.message ?? x).split('\n').map((l) => l.trim()).filter(Boolean);
export const msg = (e) => [lines(e)[0] ?? '', ...(e?.cause ? [lines(e.cause).at(-1) ?? ''] : [])].filter(Boolean).join(' — ').slice(0, 300);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// Guidepup keeps the first phrase after a navigation step, so its hints stay out of the log, and every phrase until the
// speech settles after an action, so a status spoken after the first is logged (heard 2026-10-29).
const FULL = { capture: true };
async function step(vo, s) {
  const [k, v] = Object.entries(s)[0];
  if (k === 'next') return vo.next();
  if (k === 'previous') return vo.previous();
  if (k === 'act') return vo.act(FULL);
  if (k === 'interact') return vo.interact();
  if (k === 'stopInteracting') return vo.stopInteracting();
  if (k === 'press') return vo.press(String(v), FULL);
  if (k === 'type') return vo.type(String(v));
  if (k === 'wait') return sleep(Math.min(Number(v) || 0, 5000));
  if (k === 'perform') { const c = vo.keyboardCommands?.[v]; if (!c) throw new InputError(`no VoiceOver keyboard command named ${v}`); return vo.perform(c); }
  throw new InputError(`unknown step ${k}`);
}
// Into the web content, as @guidepup/playwright's navigateToWebContent does, which core Guidepup 0.36 does not carry
// (heard 2026-10-29): the engine's app activated by its Playwright name, the page's body focused, VoiceOver interacting
// with the content from its left edge, both logged in full. VoiceOver is in the page when its item is the page's text,
// or an item of the page by its name and role, or its entry named the page's web content by the title; the jump itself speaks nothing (heard 2026-10-30). A new
// window can leave VoiceOver in the browser's toolbar (heard 2026-10-29); then it steps out of the toolbar once and
// across, at most four times, entering where it reaches the page, the log cleared of the toolbar first. The tries go
// in the log's reason. At most four recovery moves; window confinement is not verified, here or in the steps after.
// Chromium can leave VoiceOver's cursor on the page's first item already, so the entry's interaction goes one level
// deeper, into that item: "In link Skip to main content Skip to main content. You are currently on a selectable text,
// inside a link.", after which moves never left the link and its press spoke nothing (Name Graphics, VNG-15, the
// owner's second run, 2026-11-30, every Chromium journey; WebKit's hint reads "inside web content"). So an entry whose
// own hint puts VoiceOver inside an item of the page steps out once, and must land on that item: the step heard
// leaving it, "Out of" something that is not the web content, with no "Out of" the web content nor a hint still
// inside an item, and the cursor on the item the entry was inside: its text the text read inside followed by the role
// the "Out of" named, and not the title; anything else, a silent step included, is an error saying where
// VoiceOver was and what it was inside. VoiceOver's cursor text on an item is its name and then its role, "skip to main
// content link", and its step out names the role and then the item, "Out of link Skip to main content" (the owner's
// third run, 2026-11-30, every Chromium journey). Step 0 keeps the entry's speech alone; the step out's goes under the log's recovery, which the report
// does not judge, and the log's reason says so.
const INSIDE = /you are currently on .+, inside (?!web content|html content)\S/;
const APP = { webkit: 'Playwright', chromium: 'Chromium' };
/** The ARIA role for each role VoiceOver names an item by, as it ends the cursor's text ("heading level 1" a heading). */
const ROLES = { link: 'link', button: 'button', heading: 'heading', 'check box': 'checkbox', 'radio button': 'radio', 'text field': 'textbox', 'pop-up button': 'combobox', tab: 'tab', 'menu item': 'menuitem' };
const flat = (t) => String(t ?? '').replace(/\s+/g, ' ').trim().toLowerCase();
const words = (t) => t.split(' ').map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('\\s+');
/** How many items of the page have this ARIA role and accessible name, the whole name or a run of its words. */
const countRole = (page, aria, name, whole) => page.getByRole(aria, { name: new RegExp(whole ? `^\\s*${words(name)}\\s*$` : `(?:^|\\s)${words(name)}(?:\\s|$)`, 'i') }).count();
/** A cursor's text that ends in a role VoiceOver names an item by, "skip to main content link": its name and that role. */
const ROLE_END = new RegExp(` (${Object.keys(ROLES).join('|')})(?: level \\d)?$`);
/** The error for an entry that never reached the page, so a journey may try once more in a new browser. */
export class NotReached extends Error {}
export async function toWebContent(activate, vo, page, engine) {
  const title = flat(await page.title()), text = flat(await page.locator('body').innerText());
  // Each check records the cursor it judged, so the error says where VoiceOver was at each try and after entering.
  let found = false, judged = '';
  const inPage = async () => {
    judged = String(await vo.itemText()).replace(/\s+/g, ' ').trim();
    const item = judged.toLowerCase();
    if ((item && text.includes(item.slice(0, 24))) || (await vo.spokenPhraseLog()).map(flat).some((p) => !!title && p.includes(title) && /web content|html content/.test(p) && !p.startsWith('out of'))) {
      found = true;
      return true;
    }
    // The cursor on an item of the page reads its name and then its role, "skip to main content link", which the page's
    // text does not hold; once canon's own test above has found this entry in the page, before entering, it is in the
    // page when the page has an item of that role and that whole name, so a browser control of the same role and name,
    // before the page was found, is not (the owner's fourth run, 2026-11-30: Chromium's first journey found the page on
    // its second try, entered, reached the skip link so and was refused).
    const m = item.match(ROLE_END), name = m ? item.slice(0, m.index).trim() : '';
    return found && !!name && (await countRole(page, ROLES[m[1]], name, true)) > 0;
  };
  const enter = async () => {
    await vo.interact(FULL);
    await vo.perform(vo.keyboardCommands.jumpToLeftEdge, FULL);
  };
  await activate(APP[engine]);
  await page.bringToFront();
  await page.locator('body').waitFor();
  await page.locator('body').focus();
  await vo.clearSpokenPhraseLog();
  await enter();
  let tries = 1, reached = await inPage(), entered = false, after = '';
  const path = [judged];
  if (!reached) {
    await vo.stopInteracting();
    while (tries < 5) {
      tries++;
      await vo.clearSpokenPhraseLog();
      await vo.next(FULL);
      const there = await inPage();
      path.push(judged);
      if (there) {
        await vo.clearSpokenPhraseLog();
        await enter();
        reached = await inPage();
        entered = true;
        after = judged;
        break;
      }
    }
  }
  if (!reached) {
    // Where VoiceOver was instead, so the log says what held it (the owner's fourth run, 2026-11-30: two WebKit journeys
    // ended in the address field, the way there unlogged): the cursor each try judged, by its end, where VoiceOver
    // names the item's role ("…Location edit text"), a run of one place counted, then where entering left it; the last
    // phrase fills what the 300 characters of a reason leave.
    const runs = [];
    for (const p of path) { const last = runs.at(-1); if (last && last.p === p) last.n++; else runs.push({ p, n: 1 }); }
    // Each place by its last `w` characters, `w` shrinking from 24 until the quoted places, and the phrase's quotes, fit;
    // at one character a place is "…" alone, which always fits.
    const end = (t, w) => (t.length <= w ? t : w > 1 ? `…${t.slice(1 - w)}` : '…');
    const head = (w) => `VoiceOver did not reach the page's content in ${tries} tries; its cursor at each try ${JSON.stringify(runs.map(({ p, n }) => (n > 1 ? `${end(p, w)} ×${n}` : end(p, w))).join(' / '))}${entered ? `, after entering ${JSON.stringify(end(after, w))}` : ''}`;
    const LAST = ', its last phrase ';
    const full = String(await vo.lastSpokenPhrase().catch(() => '')).replace(/\s+/g, ' ').trim();
    const whole = (w, said) => `${head(w)}${LAST}${JSON.stringify(said)}`;
    // The phrase whole at the widest places down to eight characters that let it fit; otherwise the places shrink until
    // they fit with an empty phrase, and the phrase is cut, from a prefix no longer than the room left, until the whole
    // reason, quoted as JSON, fits in 300 characters, and left out when fewer than eight of its characters would be left.
    let w = 24;
    while (w > 8 && full.length <= 300 && whole(w, full).length > 300) w--;
    let said = full;
    if (whole(w, full).length > 300) {
      w = 24;
      while (w > 1 && head(w).length + LAST.length + 2 > 300) w--;
      said = full.slice(0, Math.max(0, 300 - head(w).length - LAST.length - 2));
      while (said && whole(w, said).length > 300) said = said.slice(0, -1);
    }
    const reason = whole(w, said).length <= 300 && (said === full || said.length >= 8) ? whole(w, said) : head(w);
    throw new NotReached(reason.length <= 300 ? reason : reason.slice(0, 300));
  }
  const phrases = async () => (await vo.spokenPhraseLog()).map((p) => String(p).trim()).filter(Boolean);
  const entry = await phrases();
  if (!entry.map(flat).some((p) => INSIDE.test(p))) return { tries, entry: null, recovery: [] };
  const inner = flat(await vo.itemText());
  await vo.stopInteracting(FULL);
  const recovery = (await phrases()).slice(entry.length);
  const item = flat(await vo.itemText());
  // Guidepup joins one command's speech with ". ", so each "Out of" is read as its own clause, up to the next sentence
  // or hint, the name read inside kept whole ("Dr. Smith"), and only what it says was left is tested for the web content.
  const said = recovery.map(flat), area = /web content|html content/, KEEP = '\u0000';
  const clauses = (p) => (inner ? p.split(inner).join(KEEP) : p).split(/\.\s+|\s+(?=you are currently on\b)/).map((c) => c.split(KEEP).join(inner));
  const all = said.flatMap(clauses);
  // Each "Out of" with the clause VoiceOver spoke next, where it may announce the landing, "link Skip to main content".
  const pairs = all.map((c, i) => [c, all[i + 1] ?? '']).filter(([c]) => /^out of\b/.test(c));
  const exits = pairs.map(([c]) => c);
  // Each way an "Out of" clause reads as a role and then the item's name, the role said once or run on with the
  // landing's own ("Out of link link Skip to main content"); a clause of a role alone names the item the next clause
  // announces with that role ("Out of link", then "link Download the annual report (PDF)"), or the text read inside. The
  // landing is the reading whose name holds the text read inside and whose name and role are the cursor's text,
  // "skip to main content link"; the name may be longer than the text inside ("Download the annual report (PDF)").
  const readings = ([c, next]) => {
    const w = c.slice('out of '.length).split(' ').filter(Boolean), out = [];
    for (let k = 1; k < w.length; k++) {
      const name = w.slice(k).join(' ');
      out.push({ role: w.slice(0, k).join(' '), name });
      if (k % 2 === 0 && w.slice(0, k / 2).join(' ') === w.slice(k / 2, k).join(' ')) out.push({ role: w.slice(0, k / 2).join(' '), name });
    }
    const alone = w.join(' ');
    if (w.length && next.startsWith(`${alone} `)) out.push({ role: alone, name: next.slice(alone.length + 1) });
    if (w.length) out.push({ role: alone, name: inner });
    return out;
  };
  const at = (pair) => readings(pair).find(({ role, name }) => !!inner && name.includes(inner) && item === `${name} ${role}`);
  const landing = pairs.map(at).find(Boolean);
  const onItem = !!landing;
  // What an "Out of" says was left is its role where it reads as the landing, so a name such as "Web Content
  // Accessibility Guidelines" is not read as the web area, and the whole clause otherwise.
  const part = (pair) => at(pair)?.role ?? pair[0].slice('out of '.length);
  const left = pairs.some((p) => !area.test(part(p))) && !pairs.some((p) => area.test(part(p))) && !said.some((p) => INSIDE.test(p));
  // Two items of the page with the same role and name cannot be told apart by what VoiceOver says, so the page must
  // expose one item alone of that role and name, counted by ARIA role and accessible name; otherwise, or for a role
  // this tool cannot count, the landing is ambiguous, an error. The name's words are matched across any white space.
  const role = landing?.role ?? '';
  const aria = Object.entries(ROLES).filter(([said]) => role === said || role.startsWith(`${said} `)).sort(([a], [b]) => b.length - a.length)[0]?.[1];
  const count = (name, whole) => countRole(page, aria, name, whole);
  // The entry may name the item it went inside, its role, its name and then the text inside ("In link Skip to main
  // content Skip to main content", the owner's second and third runs); where it does, the landing must be that item,
  // and where it does not, the text read inside must belong to one item alone of the landing's role.
  const opening = landing ? `in ${landing.role} ` : '';
  const named = landing ? entry.map(flat).flatMap(clauses).find((c) => c.startsWith(opening) && c.endsWith(` ${inner}`) && c.length > opening.length + inner.length) : undefined;
  const same = named ? named.slice(opening.length, -inner.length - 1) === landing.name : onItem && !!aria && (await count(inner, false)) === 1;
  const one = onItem && !!aria && same && (await count(landing.name, true)) === 1;
  const landed = left && item !== title && onItem && one;
  if (!landed) throw new Error(`VoiceOver entered inside an item of the page, and stepping out did not land on that item; its cursor was on ${JSON.stringify(item.slice(0, 80))}, inside on ${JSON.stringify(inner.slice(0, 80))}${onItem && !one ? ', not one item alone of that role and name' : ''}, the step out spoke ${JSON.stringify(recovery.join(' / ').slice(0, 120))}`);
  await vo.clearSpokenPhraseLog();
  return { tries, entry, recovery };
}

/**
 * A journey in a browser `launch` opens, closed after; an entry that never reached the page tries once more in a new
 * browser, and `first` keeps the first browser's error: the owner's fourth run (2026-11-30) left two WebKit journeys in
 * the address field, where the third run's five reached the page. Any other error, or a second miss, ends the journey.
 */
export async function inBrowsers(launch, run) {
  let first = '';
  for (let attempt = 1; ; attempt++) {
    let browser;
    try { browser = await launch(); } catch (error) { return { state: 'blocked', error, first }; }
    try { return { state: 'pass', value: await run(browser), first }; }
    catch (error) {
      if (error instanceof NotReached && attempt === 1) { first = msg(error); continue; }
      return { state: 'error', error, first };
    } finally { await browser.close().catch(() => {}); }
  }
}

export async function voJourneys({ root, run, date }) {
  const project = await loadProject(root);
  const journeys = project.extended?.voJourneys ?? [];
  const states = Object.fromEntries(project.states.map((s) => [s.name, s]));
  const base = baseURL(project);
  const gp = pkgInfo(root, '@guidepup/guidepup');
  if (!gp) throw new InputError('@guidepup/guidepup is not installed');
  const mod = await import(pathToFileURL(join(gp.dir, gp.main)).href);
  const vo = mod.voiceOver ?? mod.default?.voiceOver;
  if (!vo) throw new InputError('Guidepup exports no voiceOver');
  const activate = mod.macOSActivate ?? mod.default?.macOSActivate;
  if (!activate) throw new InputError('Guidepup exports no macOSActivate');
  const pw = await playwrightLib(root);
  mkdirSync(join(run, 'speech'), { recursive: true });
  let n = 0;
  const log = (j, engine, body) => writeJSON(run, `speech/${String(++n).padStart(2, '0')}-${j.name}-${engine}.json`, { journey: j.name, engine, rows: rowsOf(j.rows), expected: j.expected, heard: [], state: 'error', date, ...body });
  const pairs = ['webkit', 'chromium'].flatMap((engine) => journeys.filter((j) => (j.engines ?? ['webkit', 'chromium']).includes(engine)).map((j) => [engine, j]));
  let started = false;
  try { await vo.start(); started = true; } catch (e) { for (const [engine, j] of pairs) log(j, engine, { state: 'blocked', reason: `VoiceOver did not start through Guidepup ${gp.version}: ${msg(e)}` }); return 0; }
  try {
    // One browser per journey: a second window in WebKit left VoiceOver in the toolbar (heard 2026-10-29).
    for (const [engine, j] of pairs) {
      const out = await inBrowsers(() => pw[engine].launch({ headless: false }), async (browser) => {
        const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
        const st = states[j.state];
        await page.goto(base + st.path);
        if (st.setup) await st.setup({ page });
        const { tries, entry, recovery } = await toWebContent(activate, vo, page, engine);
        // What each step made VoiceOver say, so an expected phrase bound to a step is judged in that step's phrases alone:
        // step 0 is the entry into the page, step n the nth step; the log grows as commands return, so a step's phrases
        // are what the log gained, and a phrase spoken after its step returned belongs to no step.
        const spoken = async () => (await vo.spokenPhraseLog()).map((p) => String(p).trim()).filter(Boolean);
        let seen = await spoken();
        const steps = [{ step: 0, kind: 'entry', heard: entry ?? seen }];
        for (const [n, s] of j.steps.entries()) {
          await step(vo, s);
          const now = await spoken();
          steps.push({ step: n + 1, kind: Object.keys(s)[0], heard: now.length >= seen.length ? now.slice(seen.length) : now });
          seen = now;
        }
        return { tries, entry, recovery, steps, heard: steps.flatMap((x) => x.heard) };
      });
      const again = out.first ? `; the first browser's entry: ${out.first}` : '';
      if (out.state === 'blocked') { log(j, engine, { state: 'blocked', reason: `${engine} did not launch headed: ${msg(out.error)}${again}` }); continue; }
      if (out.state === 'error') { log(j, engine, { state: 'error', reason: `journey ${j.name} in ${engine}: ${msg(out.error)}${again}` }); continue; }
      const { tries, entry, recovery, steps, heard } = out.value;
      const second = out.first ? `, in a second browser after the first's entry failed (${out.first})` : '';
      log(j, engine, { heard, steps, ...(entry ? { recovery } : {}), state: 'pass', reason: `${heard.length} phrase(s) spoken in ${engine}, the page entered in ${tries} ${tries === 1 ? 'try' : 'tries'}${second}${entry ? ', then stepped out of the item it entered inside (that speech under recovery, unjudged)' : ''}; the report judges them against the expected` });
    }
  } finally { if (started) await vo.stop().catch(() => {}); }
  console.log(`a11y-vo: ${n} speech log(s) written`);
  return 0;
}
toolMain('a11y-vo', voJourneys);
