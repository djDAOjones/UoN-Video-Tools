# UVT-54 — The cross-lane read's root mends: the Tab walk's radio groups, a help tip's Escape inside a dialog, the help tip's checks off Chromium

## Intent

Codex read everything landed since its audit as one change (7fce1de1..97150be8) and found four faults in the parent's files. No person meets one today, since the kit's help tip is on no tool's page and no dialog holds one, but each is a check that passes something wrong or refuses something right, or a kit fault waiting for its first user.

## Acceptance criteria

- Finding 1: in all four copies, a page containing only a radio group that cancels Tab but allows arrows passes; the walk mistakes focus stuck on its first stop for a completed circuit (`tests/a11y/helpers.ts`, lines 756–759)
- Finding 2: with the focus indicator removed from the Finisher's “Smaller file” radio alone, arrows still select it but only Tab stops supply focus evidence, and the focus check passes (`tests/a11y/helpers.ts`, lines 711–729 and 764)
- Finding 4: a help tip opened inside a dialog closes on Escape without cancelling the key, so the native dialog closes too (`shared/ui/help-tip.tsx`, lines 60–63, `shared/ui/dialog.tsx`, lines 78–81)
- Finding 5: clicking “?” or holding Save on Safari or Firefox on Mac need not focus the button, yet the extended checks require both, despite the documented behaviour (`tests/a11y/page-kit/help-tip.mjs`, lines 152 and 251–253, `shared/ui/dialog.tsx`, line 53)
- findings 1 and 2: the four copies of `tests/a11y/helpers.ts` stay one blob, each tool taking the parent's copy under an item of its own, as VH-265 and VNG-21 did
- a failing proof first for each mend
- no test is deleted, skipped or loosened
- every tool's gate is green where `shared/` or a shared copy changes

## Now

Updated: 2026-12-26

Next step: None.

Open question: None.

## Context and sources

- Codex's cross-lane read of 25 December, kept in the lane folder outside the repository as LEAD-2/codex-answer-landing-10.md; its line numbers are those it read
- finding 1 is not wish UVT-50.5's two cases: those are a script that undoes a radio's choice (a lone enabled option, or as Tab leaves the group); finding 1 is a group that cancels Tab, so the walk never leaves its first stop

## Notes

- 2026-12-26 — The owner's word of 25 December, 23:34, whole (decisions, PLAN-47), still in force. He was asked:

  > An improvement to the shared accessibility test (UVT-54) is built but on hold for you. It closes two gaps where a real fault passes unnoticed: a page that traps the Tab key, and a missing focus ring on one option in a group. It also stops Escape in a help tip closing the whole dialog. The catch: Codex found two oddly scripted pages that today's test refuses and the new one would pass. Strictly, that weakens a test, so it's your call. Shall it go in?

  He was told of the choice he took: "Yes, put it in (Recommended)": "You gain checks for faults that could really happen. The two odd cases go on the wish list. Codex wrote both pages itself to try to fool the test. The lead recommends this too." His answer:

  > Yes, put it in (Recommended)

- 2026-12-26 — The owner's word of 26 December, 01:30, whole (decisions, PLAN-48), still in force. He was asked:

  > The improved accessibility test for help "?" buttons (UVT-54): last night you allowed it in although it misses two odd made-up pages that today's test catches. Codex has now written a third. In Safari on a Mac, clicking the "?" makes the page jump to another box and straight off again before the tip opens. None of our real pages do this. The new test closes three real gaps, but it's on hold because your yes covered only the first two. What should happen?

  He was told of the choice he took: "Allow this kind (Recommended)": "The new test goes in. This page, and any more that Codex invents just to fool this test, go on the wish list. A miss that affects a real page of ours would still come back to you." His answer:

  > Allow this kind (Recommended)
