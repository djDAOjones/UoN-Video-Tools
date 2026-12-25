# VNG-23 — Four faults Codex's audit found in Name Graphics

## Intent

Codex read what had reached `main` without its read, on 25 December
2026, and named four faults here. Two a person can meet: a line that
opens with a Roman numeral before Arabic is drawn the wrong way round,
and the message for a line too long can name a word that fits. Two are
in the gate's check of the files the built page makes, which would pass
a picture with no words, or a bar with half of itself missing.

## Acceptance criteria

- A row runs the way of its first character of Unicode's strong bidirectional classes, L, R or AL, letter or not, as its field on the form does; the isolates' rule is unchanged, and no row drawn rightly before is drawn differently.
- The words a too-long message names start after the last word that fits, whatever is joined to the space before them.
- The check of the files fails a still with a white square on its bar and no words, and one with any one row missing.
- It fails a bar with its left half missing, and one with a hole behind its words.
- Each has a test that failed before its mend; the files the page makes today still pass, on a Mac and on GitHub's Linux.

## Now

Updated: 2026-12-25

Next step: None; shipped 2026-12-25.

Open question: None.

## Context and sources

- [The decision](../decisions.md)
- [What fits, and which way a row runs](../../src/core/text-fit.ts); [the check of the files](../../scripts/check-files.mjs)
- Unicode's rules: UAX #9, P2 and P3; UAX #29, GB9 and GB9b; the character database's Bidi_Class

## Notes

- 2026-12-25 — Opened on the lead's word from findings A2, A3, C3 and C4 of the audit of 3f8b022b..7fce1de1, under the owner's standing orders of the day. The audit's wishes for this folder are on the wish list as VNG-23.1 to VNG-23.6.
- 2026-12-25 — Mended and read by Codex, stage by stage; the decision holds the rules and the readings.
