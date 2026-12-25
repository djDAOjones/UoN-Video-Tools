# UVT-55 — RE in Schools' accessibility tests take a route off while the page may still be asking for its files

## Intent

VNG-25 showed on GitHub's Linux that Chromium now and then never answers a request made just as Playwright takes a page's last route off: Name Graphics' tests lost a typeface so, and a screenshot waited for it until the test's minute ran out. RE in Schools' accessibility tests take a route off in two places, and have stopped by chance before with no cause found. The owner's standing word: "A test that passes or fails by chance is fixed at its cause the day it is seen."

## Acceptance criteria

- For each of the two places, it is shown, not guessed, whether a request of the page can be in flight as the route comes off, and whether one lost there can reach what the test does next.
- Where it can, the fault is mended at its cause, with a proof that fails first; where it cannot, the evidence is on the record and no test is changed.
- No time limit raised, no retry added, no test deleted, skipped or loosened; no new dependency.

## Now

Updated: 2026-12-25

Next step: None; closed with no test changed.

Open question: None.

## Context and sources

- [The root's decisions](../decisions.md)
- [RE in Schools' states and journeys](../../re-schools/tests/a11y/project.mjs)
- VNG-25's decision of 2026-12-25 in Name Graphics' ledger, on its way to `main` as this item opened

## Notes

- 2026-12-25 — VNG-25's decision says of the setup here that it "loads the page again straight after, which leaves any lost request behind": a reading of the code, not measured.
- 2026-12-25 — Measured, each place on its own (run 51774029816): after the setup's reload no request of the page was left unanswered, where a control without the reload left some; in the journey only the cancelled worker's request was. The numbers are in the decision. The probe was on the throwaway branch UVT-55-1, under gate/, and is not in `main`.
- 2026-12-25 — The chance stops UVT-24 records are its own question: nothing measured here explains them.
