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
// with the content from its left edge, both logged in full. VoiceOver is in the page when its item is the page's text
// or its entry named the page's web content by the title; the jump itself speaks nothing (heard 2026-10-30). A new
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
export async function toWebContent(activate, vo, page, engine) {
  const title = flat(await page.title()), text = flat(await page.locator('body').innerText());
  const inPage = async () => {
    const item = flat(await vo.itemText());
    if (item && text.includes(item.slice(0, 24))) return true;
    return (await vo.spokenPhraseLog()).map(flat).some((p) => !!title && p.includes(title) && /web content|html content/.test(p) && !p.startsWith('out of'));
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
  let tries = 1;
  if (!(await inPage())) {
    await vo.stopInteracting();
    while (tries < 5) {
      tries++;
      await vo.clearSpokenPhraseLog();
      await vo.next(FULL);
      if (await inPage()) { await vo.clearSpokenPhraseLog(); await enter(); break; }
    }
  }
  if (!(await inPage())) {
    // Where VoiceOver was instead, so the log says what held it (Name Graphics, VNG-15, 2026-11-30: one journey so).
    const at = String(await vo.itemText().catch(() => '')).replace(/\s+/g, ' ').trim().slice(0, 80);
    const said = String(await vo.lastSpokenPhrase().catch(() => '')).replace(/\s+/g, ' ').trim().slice(0, 80);
    throw new Error(`VoiceOver did not reach the page's content in ${tries} tries; its cursor was on ${JSON.stringify(at)}, its last phrase ${JSON.stringify(said)}`);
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
  const words = (t) => t.split(' ').map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('\\s+');
  const count = (name, whole) => page.getByRole(aria, { name: new RegExp(whole ? `^\\s*${words(name)}\\s*$` : `(?:^|\\s)${words(name)}(?:\\s|$)`, 'i') }).count();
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
      let browser;
      try { browser = await pw[engine].launch({ headless: false }); } catch (e) { log(j, engine, { state: 'blocked', reason: `${engine} did not launch headed: ${msg(e)}` }); continue; }
      try {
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
        const heard = steps.flatMap((x) => x.heard);
        log(j, engine, { heard, steps, ...(entry ? { recovery } : {}), state: 'pass', reason: `${heard.length} phrase(s) spoken in ${engine}, the page entered in ${tries} ${tries === 1 ? 'try' : 'tries'}${entry ? ', then stepped out of the item it entered inside (that speech under recovery, unjudged)' : ''}; the report judges them against the expected` });
      } catch (e) { log(j, engine, { state: 'error', reason: `journey ${j.name} in ${engine}: ${msg(e)}` }); }
      finally { await browser.close().catch(() => {}); }
    }
  } finally { if (started) await vo.stop().catch(() => {}); }
  console.log(`a11y-vo: ${n} speech log(s) written`);
  return 0;
}
toolMain('a11y-vo', voJourneys);
