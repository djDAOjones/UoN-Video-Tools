# UVT-15 — The Finisher's language machinery in `shared/core/language/` for Name Graphics' VNG-4

## Intent

Name Graphics' VNG-4 offers its page in English, 中文 and Bahasa
Malaysia with "the Finisher's language machinery and switcher". The
Finisher's is the only one, and the rules' Always move code to
`shared/` when a second tool needs it, by a parent item that ships
first, in three green steps. This item is the first step, the code
added in the Finisher's bytes, as UVT-11's step 3 added the brand files;
the Finisher's switch, the second, is a wish line in its ledger; VNG-4's
take-up, the third, comes before it, a departure from the steps' order
this item's plan decision records. Now, on the owner's word of 2026-12-08.

## Acceptance criteria

- `shared/core/language/compile.ts` and `intl.ts`, the Finisher's `finisher/src/i18n/compile.ts` and `intl.ts` at `f334d3f7` byte for byte, beside each other so the one relative import holds.
- `shared/core/language/preference.ts`: the Finisher's `readLanguagePreference` and `writeLanguagePreference`, each body unchanged, their types any tool's tags, the key a required argument, never a default: a default importing `LANGUAGE_PREFERENCE_KEY` would carry its whole word "uon" into Name Graphics' neutral build, which that tool's neutral-build check fails.
- `shared/core/language/languages.ts`: the Finisher's `LanguageTag`, `DEFAULT_LANGUAGE` and `LANGUAGE_NAMES` (the owner's 中文, VH-227), declaration for declaration; which languages a tool offers, and which it had a computer translate, stay the tool's.
- `shared/core/language/options.ts`: the Finisher's `languageOptions`, its body unchanged; how a tool draws the segments stays its own (radios in the Finisher today, buttons in the lobbies and Name Graphics, decision 2026-12-04, UVT-11's step 5).
- Not moved: the Finisher's `index.ts` (its tables, its video's language, its closing words), `bind.ts` (its static page's `data-i18n` binding) and its switcher's DOM and feedback link (its edition's address and subject).
- Tests in `shared/core/language/`, run by both tools' gates (their tests of the shared core) and the root's: the compiler on a table of its own (strings, placeholders, numbers and lists in the locale, count groups, a missing value left as written, the locale given over the table's), the `Intl` writers and their fallbacks, the remembered language (the Finisher's cases, the key passed), the segments and the names.
- `scripts/shared-language.test.mjs`, in the root's `node --test`: the two files byte for byte, the three routines body for body and the three declarations whole, by TypeScript's parser, against the Finisher's, each name resolved to its one direct, named export, so a re-export, a default export or a merged second declaration fails; with fixtures that show each such divergence failing.
- `shared/README.md`'s table names the files, where from, and who uses them.
- The Finisher's wish VH-254.2, in its own record commit before this item closes: its imports switched to `shared/core/language/`, its copies deleted, its config's key passed to the shared routines, and, just before, a parent commit retiring `scripts/shared-language.test.mjs`. At close the parent's wish UVT-6.13 is narrowed to what is still to move.
- No file under `finisher/src/` or `name-graphics/` changes; `shared/` imports from no tool; every tool's gate and the root's green; `node tools/check.mjs` 0 failures; each step reviewed as the model policy says.

## Now

Updated: 2026-12-08

Next step: None — shipped 2026-12-08 (step 2 at 11ff54f1, wish VH-254.2 at b6054777, UVT-6.13 narrowed); Name Graphics' VNG-4 takes the code up, and the Finisher's switch is its wish VH-254.2.

Open question: None.

## Context and sources

- project/rules.md — the Always: a shared change is a parent item, which ships first, in three green steps
- project/decisions.md — UVT-11's step 5 (the buttons), 2026-12-04; UVT-4 (2026-12-03)
- project/items/UVT-11.md — UVT-11's step 3, the brand files added to shared/ in the Finisher's bytes
- project/wish-list.md — UVT-6.13
- shared/README.md
- scripts/shared-brand.test.mjs
- finisher/src/i18n/compile.ts
- finisher/src/i18n/intl.ts
- finisher/src/i18n/preference.ts
- finisher/src/config/languages.ts
- finisher/src/ui/language-switcher.ts
- name-graphics/project/items/VNG-4.md
- name-graphics/scripts/check-build.mjs

## Notes

- 2026-12-08 — Raised by Name Graphics' VNG-4 sub-chat, on its branch claude/vng-4-1abb6d, on the owner's word there: "I'm happy for you to determine the optimal way forward and to give it my blessing for you to proceed". The plan was drafted blind by Claude and Codex; VNG-4's plan decision settles their differences for both items.
