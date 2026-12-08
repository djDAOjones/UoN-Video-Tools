# VNG-4 — The three languages: the Finisher's language machinery and switcher, the page's words in en-GB, zh-Hans and ms-MY

## Intent

The brief promises en-GB, zh-Hans and ms-MY, as the Finisher offers them
to its readers at the Nottingham, Ningbo and Malaysia campuses; the page
is English only. This item puts the page's own words in a table per
language, compiled by the Finisher's machinery from `shared/` (the
parent's UVT-15, which ships first), offers the three on a switcher in
the header band, remembers the choice, and marks the two translations as
a computer's until a colleague checks them. Now, because Phase 1 closes
on it and VNG-12, the translation register, builds on its English table.

## Acceptance criteria

- UVT-15 shipped before any step below: the compiler, the `Intl` writers, the remembered language's routines, the language tag, default and names and the switcher's segments in `../shared/core/language/`, imported by path, nothing of the Finisher's copied here.
- The English table, `src/i18n/en-GB.ts`: data only, `as const`, a top-level `meta` (its `locale`) and every leaf a whole message under a stable dotted key, `{name}` placeholders only, so `messagesOf` in `../shared/i18n/messages.ts` reads it as VNG-12 will; keys the Finisher shares where the English is the Finisher's (`app.skipLink`, `language.label`, `language.switched`, `language.machine.title`, `.text`, `.link`), and the page's own (`app.title`, `app.description`, `lede.promise`, `lede.privacy`, `lede.empty`).
- The promise says what PLAN-18 rules (2026-12-08): a name, alone or with up to three lines beneath it; the other English words are VNG-15's.
- `src/i18n/zh-Hans.ts` and `ms-MY.ts` typed against English's shape; `src/i18n/tables.test.ts` holds every table to English's keys in English's order, its placeholders, no empty message, and its `meta.locale` to its tag. Where the Finisher or the lobbies already say the same English, their Chinese and Malay are taken as they stand; the rest are new machine drafts, said so in each table's header. None is presented as reviewed.
- `src/config/languages.ts`: the languages offered, `['en-GB', 'zh-Hans', 'ms-MY']`, and those a computer translated, `['zh-Hans', 'ms-MY']`; the tag, the default and the names are the shared ones.
- `src/i18n/index.ts`: the Finisher's current-language pattern over the shared compiler, one compiled table per language, built once; `t()`, `language()`, `setLanguage`, `onLanguageChange`; a hook for React over `useSyncExternalStore`; tested in Node.
- The switcher: in the header band after the logo, a fieldset with a visible legend, "Page language", and three native buttons in the Finisher's segmented look, each named in its own language and carrying its own `lang`, the shown one `aria-current="true"`, filled and underlined (the parent's decision of 2026-12-04, UVT-11's step 5: the accessibility pack fails radios); below them a visible `role="status"` line that says "Page language: {name}." in the new language when a press changes the language, and nothing when the language pressed is already shown (its `aria-current` says so) or when a remembered choice is restored; focus stays on the button pressed; at least 44 × 44 px; 7:1 in light, dark and the band, and drawn under forced colours.
- On a change, `<html lang>`, the document's title, its description and every word the page shows follow at once; the choice is remembered under the pack's key and read before the first render, unannounced, a store that refuses or a `localStorage` that throws on access ignored; no language guessed from the browser.
- The pack's settings, in `brands/<id>/pack.json`, held to their shape by `scripts/brand-packs.mjs` and given to the page as `__BRAND__`, each pack's build shown by `npm run check:build` to carry its own key and address, and, in a branded build, its built page shown to restore a choice seeded under the shared key and to write a `mailto:` with the pack's address, an encoded subject and no body in both translations, the neutral build's page to keep its own key's choice on its own, the existing whole-word scan kept: `languageKey`, the UoN pack's equal to the shared `LANGUAGE_PREFERENCE_KEY` (so a choice made in the lobby or the Finisher carries in), the neutral pack's its own with no brand word, since the shared key's `uon` fails the neutral-build check; and `translationFeedback`, the address better wording goes to, the UoN pack's the Finisher's (the parent's decision of 2026-12-04, UVT-11's step 4, "Same as Finisher"), the neutral pack's `null`.
- On zh-Hans and ms-MY, the Finisher's machine-translation note, in the language shown, at the top of the content in the inline notification's info form, with its "Email better wording to {address}" link only where the pack has an address, its subject the page's English title and the language's name, no body; never on English.
- The version line stays as the core writes it, a build id, `lang="en-GB"` in development alone, where it says "development".
- `npm run a11y`: six states, the page in English, zh-Hans and ms-MY, each in the light and the dark scheme, a translated state's language chosen on the switcher and the page opened again, each with its reviewed snapshot; journeys for the reading order, the Tab order forwards and back (the skip link, then the three buttons, then, in each of zh-Hans and ms-MY in a build whose pack has an address, the note's link, and Shift+Tab back to the third button), a switch by Enter, by Space and by pointer with focus kept, the status said once per change and never on a repeat or a restore, SUP05 bound to the same press as 4.1.3, the title, `lang`, the heading, the skip link and the content's three paragraphs following in the same page, never one left in the language before, the choice restored after a reload, and the neutral note without a link; the old `no-input-or-status` journey's absence checks replaced by these; `languages` present and 3.1.2 applicable in `project/a11y/coverage.json`, every other feature's evidence current; the gate green at AAA.
- The owner's temporary VoiceOver exception (2026-12-01) narrowed by the owner's ruling of 2026-12-08 to 1.1.1 (no graphic on the neutral page) and 4.1.2 (no custom control, the switcher's buttons native) until VNG-6's preview or a custom control arrives: VoiceOver journeys declared, in WebKit and Chromium, for 2.1.2 and 2.4.3 (Tab, Option+Tab in WebKit, through the skip link and the three buttons and on past them) and 4.1.3 (the status heard after the press that changed the language), accepted by the extended command's reader; the guard in `test/vo-journeys.test.ts` rewritten to the narrowed exception; `UI-STANDARDS.md` lists it narrowed; their first hearing is the owner's attended extended run before Phase 1 closes, its scope and that deadline written on wish VNG-15.6; the close records which journeys are still unheard, and the run's outcome is recorded when it comes.
- At close, VNG-12's wait on "VNG-4's English table" lifted and the language part of wish VNG-11.4 retired, the parent's UVT-6.13 narrowed by UVT-15.
- No test deleted or skipped; `npm run check` green here and at the root; `node tools/check.mjs` 0 failures; each step's Checked line; the digest rules applied named at close (carbon, nielsen, wcag-2.2-aaa, house-conventions, jsdoc, app-opinion).

## Now

Updated: 2026-12-08

Next step: step 4, the switcher, its status, the note and its link (the address joins `__BRAND__` and `check:build` there, with the built page's restore and `mailto:` checks), and the accessibility pack's states and journeys; steps 2 and 3 are done.

Open question: None.

## Context and sources

- project/backlog.md — the item's line, and VNG-12's wait on its English table
- project/decisions.md — PLAN-16 (2026-11-30), the temporary VoiceOver exception (2026-12-01), PLAN-18 (2026-12-08)
- project/wish-list.md — VNG-11.4
- ../project/rules.md — the parent's Always: a shared change is a parent item, which ships first, in three green steps
- ../project/decisions.md — UVT-11's steps 4 and 5 (2026-12-04)
- ../project/items/UVT-11.md — UVT-11's step 3, the brand files added to shared/ in the Finisher's bytes
- ../project/wish-list.md — UVT-6.13
- ../shared/README.md
- ../shared/i18n/messages.ts
- ../finisher/src/i18n/index.ts
- ../finisher/src/config/languages.ts
- ../finisher/src/ui/language-switcher.ts
- ../lobby/Lobby.tsx
- ../lobby/words.ts
- ../tests/a11y/project.mjs
- src/ui/App.tsx
- tests/a11y/project.mjs
- test/vo-journeys.test.ts
- brands/README.md
- UI-STANDARDS.md

## Notes

- 2026-12-08 — Blocked before the plan on the parent item the record asks first (the rules' Environment, VNG-11.4, UVT-6.13, PLAN-16's Rationale); the owner's word in this chat, "I'm happy for you to determine the optimal way forward and to give it my blessing for you to proceed", chose the route: UVT-15 raised and shipped on this branch, then this item.
- 2026-12-08 — The owner's ruling on the VoiceOver exception, asked in this chat with its three choices (narrow it, end it, keep it): "Narrow it (Recommended)", the choice that writes journeys for 2.1.2, 2.4.3 and 4.1.3 now and keeps the exception for 1.1.1 and 4.1.2 alone, until VNG-6's preview or a custom control arrives.
- 2026-12-08 — The plan drafted blind by Claude and by Codex (`gpt-6.2-astra`, high) from the same sources; the differences and how each was settled are in the plan's decision.
