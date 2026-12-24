# UVT-44 — The page kit's trim range

## Intent

The Finisher has a range with two handles beside typed times. RE in
Schools has typed times alone and waits for the handles (wish UVT-12.19).
The kit gains the pair once, for both.

## Acceptance criteria

- The part meets PLAN-25's rules for all seven: AAA, its own proof section with every state it has, words and settings as arguments, no brand or tool named.
- It writes only the files whose names begin `trim-range`, in the five places PLAN-25 lists.
- Two of the browser's own range inputs, each named for its end and each saying its time in words, on targets of at least 44 px, and both still reachable where they meet.
- The handles hold an exact time: a step of `any`, with each key press a known distance, a page press the larger of a fixed step and a share of the length, and Home and End to each end of its own reach.
- Each handle keeps to its own side of the other, at least the shortest keep apart, by key and by drag: with the end at 40 seconds and a shortest keep of 3, End on the start handle stops at 37. A typed time is never corrected.
- Moving a handle is reported as it moves, for a preview, with where it came to rest; the change is committed on release or at each key.
- Nothing needs a drag: the keys, and a tool's own fields and buttons, do all a drag does.
- Every step, limit and way of writing a time is an argument, with no default in the kit.
- The general routines and their tests arrive from the Finisher's file whole; the rule the worker shares, and every sentence, stay there.
- States proved: the whole length, a part, both handles at one end, and locked; dragging proved with a real pointer, and by touch.

## Now

Updated: 2026-12-24

Next step: None. The Finisher takes the range up in its own ledger, and RE in Schools by wish UVT-12.19.

Open question: None.

## Context and sources

- [The decision that opened it](../decisions.md): PLAN-25, whose Rationale holds what binds all seven parts
- [The page kit](UVT-25.md): its criteria, and stage 5, the empty places
- [The Finisher's trim](../../finisher/src/core/interface/trim.ts) and its test beside it
- [The Finisher's page](../../finisher/index.html): the two inputs, and `finisher/src/main.ts`, `onRangeInput` and what listens beside it
- Wish UVT-12.19: RE in Schools' handles
- [What the gate declares](../a11y/coverage.json): `pointer-gestures`, absent today

## Notes

- 2026-12-24 — Needed by the Finisher, in its third wave, and RE in Schools. The hardest of the seven, so it need not be first.
- 2026-12-24 — The Finisher's whole Trim step also needs UVT-40's field, which shows help and problem together. The handles alone do not.
- 2026-12-24 — Trap: Carbon's two-handle `Slider` speaks no time for its upper handle, has 24 by 16 px handles, cannot hold an exact time, has no Page, Home or End keys, reads a typed `1:05.5` as 1, and corrects values in English.
- 2026-12-24 — Whichever of this item and UVT-43 lands first brings dragging into the kit: see UVT-43's Notes for the lines it hands over.
- 2026-12-24 — Built: `shared/ui/trim-range.tsx`, the two handles in lanes above and below one bar; `shared/ui/trim-range-times.ts`, the Finisher's general routines with every case of their tests, its settings now arguments, and the handles' reach, which its page worked out twice.
- 2026-12-24 — For whoever takes it up: `onMove` comes at every step of a drag and at each key, before `onCommit`, which comes once, after the tool has answered the move and with the time it then holds; the tool holds the two times and gives them back. The handles' ids are `<id>-start` and `<id>-end`, the words' `<id>-helper-text`. `locked` is the reason, and its presence locks both. While there is no video, lock it with a length of nought.
- 2026-12-24 — For the Finisher: `trimHandleText`, `trimSummary`, `trimProblemText` and `trimRangeFor` stay there; its handle's words are `says`. Its own trim keeps working unchanged until it switches.
- 2026-12-24 — The second model's read of the last mend: Codex (gpt-6.3-astra) read 24948335 and 66da064e, by the sprint lead's exception after the owner's three rechecks were spent, and answered PASS: a drag is told once, with the time the page holds, wherever its pointer comes up in the page's sight. It read the code alone; touch in Firefox and WebKit, and a pen anywhere, are unproved. Its smaller points are wish UVT-44.3.
- 2026-12-24 — UVT-44.A1 is settled. At 18:47, in the chat "Questions needing answers", the owner was shown a picture and asked whether they are happy with the start's handle in its own row above the bar and the end's below; of "Yes, two rows", "No, one line as today" and "Decide on the preview", they chose "Yes, two rows". The decision is recorded under PLAN-35 (2026-12-24).
