# UVT-39 — The page kit's progress bar

## Intent

Carbon's progress bar says "Loading" and "Done" in English to a screen
reader, whatever the page's language, with no way to translate them. The
kit gains a bar without that second voice, for all three tools.

## Acceptance criteria

- The part meets PLAN-25's rules for all seven: AAA, its own proof section with every state it has, words and settings as arguments, no brand or tool named.
- It writes only the files whose names begin `progress-bar`, in the five places PLAN-25 lists.
- It is built on the browser's own `<progress>`, named and described by arguments; the page's status line stays the one thing that announces progress.
- No word of its own reaches a screen reader, on the page in English, Chinese or Malay.
- The label wraps and is never cut, at 320 px and with text spacing changed.
- States proved: not started, part done, done, and of unknown length; the bar's edge and fill at 3:1 and told apart with colours forced.

## Now

Updated: 2026-12-24

Next step: once UVT-25's stage 5 has landed, the bar, from the Finisher's.

Open question: None.

## Context and sources

- [The decision that opened it](../decisions.md): PLAN-25, whose Rationale holds what binds all seven parts
- [The page kit](UVT-25.md): its criteria, and stage 5, the empty places
- [The Finisher's page](../../finisher/index.html): its named and described `<progress>`
- [RE in Schools' styles](../../re-schools/src/styles/app.css): the rule that hides Carbon's second voice, which this makes needless

## Notes

- 2026-12-24 — Needed by the Finisher, RE in Schools and Name Graphics.
- 2026-12-24 — Trap: Carbon's `ProgressBar`, given help text, adds a polite live region holding "Loading" or "Done"; without help text it has no linked description. Its label is cut with an ellipsis.
- 2026-12-24 — Trap: a bare `<progress>` is announced as a percentage alone, so its name and its description both matter.
- 2026-12-24 — Trap: Carbon sets its bar's width in an effect, so a snapshot of static markup lacks it; `<progress>` does not.
