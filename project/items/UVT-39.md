# UVT-39 — The page kit's progress bar

## Intent

Carbon's progress bar, given help text, says "Loading" and "Done" in English to a screen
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

Next step: None. Each tool takes the bar up in its own ledger, and RE in Schools in UVT-26.

Open question: None.

## Context and sources

- [The decision that opened it](../decisions.md): PLAN-25, whose Rationale holds what binds all seven parts
- [The page kit](UVT-25.md): its criteria, and stage 5, the empty places
- [The Finisher's page](../../finisher/index.html): its `<progress>`, named by reference, its words beneath not linked to it
- [RE in Schools' styles](../../re-schools/src/styles/app.css): the rule that hides Carbon's second voice, which this makes needless

## Notes

- 2026-12-24 — Needed by the Finisher, RE in Schools and Name Graphics.
- 2026-12-24 — Trap: Carbon's `ProgressBar`, given help text, adds a polite live region holding "Loading" or "Done"; without help text it has no linked description. Its label is cut with an ellipsis.
- 2026-12-24 — Trap: a bare `<progress>` is announced as a percentage alone, so its name and its description both matter.
- 2026-12-24 — Trap: Carbon sets its bar's width in an effect, so a snapshot of static markup lacks it; `<progress>` does not.
- 2026-12-24 — For whoever takes it up: load `shared/styles/parts/progress-bar.scss` after the theme and include its `styles`. `value` is null while the length is not known, and `max` is the tool's own. The bar stops at the measure, so RE in Schools' and Name Graphics' own widths go. The words that were Carbon's `helperText` are `help`; the rule each has to hide Carbon's second voice goes with it.
- 2026-12-24 — The Finisher shows its stage beneath the bar, not linked to it as its description, and hides the bar's name; the kit shows the name, so its rebuild has one line more, or the stage as the name.
- 2026-12-24 — For whoever takes it up: the two tools' own checks that a cancelled or refused job's bar is gone look for `[role=progressbar]` (`name-graphics/tests/a11y/project.mjs`, twice, and `re-schools/tests/a11y/project.mjs`), which a `<progress>` does not carry: they must look for `progress` too, or they pass with the bar still there (gpt-6.3-astra).
