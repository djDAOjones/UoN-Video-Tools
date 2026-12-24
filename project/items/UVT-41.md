# UVT-41 — The page kit's opening panel and help tip

## Intent

Name Graphics' help and statement, the Finisher's system check and
statement, and the lobbies all open a panel of words; the Finisher also
has a "?" that opens a short explanation. The kit gains both, and the
routine that cuts a message at its placeholders, so a link can stand
in one.

## Acceptance criteria

- The part meets PLAN-25's rules for all seven: AAA, its own proof section with every state it has, words and settings as arguments, no brand or tool named.
- It writes only the files whose names begin `disclosure` and `help-tip`, in the five places PLAN-25 lists, and in shared/core/ `message-parts.ts` with its test.
- Two parts, each a commit that can land alone, the disclosure first; it does not wait for the help tip.
- The disclosure is the browser's own `<details>`, its summary holding a heading at a level the caller's place gives it, at least 44 px high; the page's address opens it by its id, on loading and when the address changes.
- A change of language leaves a panel as the reader set it.
- The disclosure's styles stand alone, so the lobbies can take them without React, and give a summary's height and the wrapping of long unbroken lines, which UVT-42's report uses.
- `message-parts.ts` is the Finisher's `messageParts`, body for body, with its general tests.
- The help tip opens in the page's flow, never floating; focus stays on its button; moving focus elsewhere closes it; Escape closes it from the button, from its text or with focus nowhere, giving focus back to the button, and never takes focus from another control; a press outside both closes it. What it opens is announced.
- The tip's two routines and their tests arrive from the Finisher's file whole.
- States proved: each closed and open; the disclosure opened by the page's address; Escape and focus leaving, for the tip.

## Now

Updated: 2026-12-24

Next step: once UVT-25's stage 5 has landed, the disclosure and `message-parts.ts`.

Open question: None.

## Context and sources

- [The decision that opened it](../decisions.md): PLAN-25, whose Rationale holds what binds all seven parts
- [The page kit](UVT-25.md): its criteria, and stage 5, the empty places
- [The Finisher's tip rules](../../finisher/src/ui/toggletip.ts) and its test beside it, and `finisher/src/main.ts`, which joins them to the page
- [The Finisher's statement](../../finisher/src/ui/accessibility-statement.ts): `messageParts`
- [The Finisher's page](../../finisher/index.html): the System check and Accessibility statement panels
- VNG-8, in Name Graphics' ledger, whose stage 4 and later need the disclosure

## Notes

- 2026-12-24 — Needed: the disclosure by the Finisher, Name Graphics and, for its styles, the lobbies; the tip by the Finisher alone.
- 2026-12-24 — The help tip lands only once the owner's signed wording is on `main` (wish PLAN-20.4): until then code moves to `shared/` when a second tool needs it, and the Finisher is the only one with a tip.
- 2026-12-24 — **The disclosure frees VNG-8 and UVT-42's report, so it goes first.**
- 2026-12-24 — Trap: Carbon's `Accordion` has no heading and its title sits where a heading is not allowed. Its `Toggletip` floats, closes when the window loses focus, answers Escape only with focus inside it, and announces nothing.
- 2026-12-24 — Trap: React draws the panel after the browser has looked for the address, so the page has to be brought to it once drawn.
- 2026-12-24 — The Finisher's branch for VH-261 also changes the file `messageParts` is in: copy from `main` as it stands when this is built.
