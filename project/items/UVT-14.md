# UVT-14 — RE in Schools' own ledger and prefix, its files moved out of this one

## Intent

RE in Schools (`re-schools/`) is the one tool whose record sits in the
parent's ledger, by PLAN-17, until its own is founded. This item founds
it, as the Finisher and Name Graphics have theirs: its own contract,
brief, profile, rules, backlog, wishes, decisions and checker, with its
own ID prefix, `RES` recommended. A chat on the tool then reads the
tool's record and not the parent's, and the parent's backlog holds only
what binds every tool. The owner signs the prefix and the wording first.

## Acceptance criteria

- `re-schools/` runs pm-skills 5.1.7 like the other three ledgers: `node tools/check.mjs` passes in the root and each of the three tools with 0 failures, and RE in Schools' `npm run check` ends with it, so CI runs it.
- The commit-ID check gives `re-schools/` to the new prefix from the owner's founding commit on and judges every earlier commit, and every commit on a branch cut before it, as before; tests cover both, a range outside HEAD's history, the shallow checkout, and a founding commit that was amended, its old object kept or gone.
- The owner publishes one commit, by one command; no other commit holds a contract, profile, rules file, brief, tool, verb, hook or workflow.
- Every open line about the tool is in one ledger only, by the table below; no decision is copied or edited, and each ID keeps its meaning.
- The prefix and each signed file's words are the owner's, signed as written; every budget holds.
- No behaviour of the tool, its media check's strictness or its published page changes; no dependency is added.

## What moves

The rule: a decision stays in the ledger that wrote it, and another cites
it by date and ID; open work goes to the ledger that owns the files it
changes.

| In the parent's record | What happens |
| --- | --- |
| UVT-12, UVT-13, UVT-18, UVT-23, open | carried on as RES-1, RES-2, RES-3, RES-4, with their dates, marks and blockers; retired here by the founding decision's `Retired` field, which says which became which |
| UVT-26, RE in Schools and the lobbies on the page kit | the lobbies' part stays UVT-26; the tool's part becomes RES-5, with the blockers UVT-26 has that day (UVT-24 and UVT-25 on `land-PLAN-20-1`) |
| UVT-24, UVT-27 | stay the parent's, their changes in `re-schools/` landed before step 2; if UVT-24's watch on the stopped tests is still open then, the mending of them goes over as the next free RES item and UVT-24 keeps the gate's time |
| 19 wishes that change only the tool: UVT-12.1 to .4, .7, .8, .10, .13, .14; UVT-13.2 to .7, .10; UVT-14.1; UVT-18.1, .2 | moved word for word with the IDs they have |
| 14 wishes that change `shared/`, the lobby, the root or its Git hooks, another tool or pm-skills: UVT-12.5, .6, .11, .16, .17, .18, .19; UVT-13.1, .8, .9; UVT-14.2; UVT-16.2; UVT-24.1, .2 (and UVT-24.3 once it lands) | stay |
| Decisions: PLAN-17 and those of UVT-12, 13, 18, 23 and 24 | stay, unedited; the new rules carry the owner's standing rulings in a line each, citing them |
| Item files UVT-13.md and UVT-18.md | stay as history; RES-2.md and RES-3.md are written fresh with the criteria and steps still open, and name the old file for the rest |
| Trajectory | none of the tool's to move: nothing of its shipped but UVT-24, the parent's |
| `project/architecture.md`, `project/structure.md` | the parent's keep one container and one row; the new ledger's own structure file holds the detail |
| `re-schools/project/a11y/` | already in place |

No new wish is numbered under a UVT origin in the new ledger: UVT-12.20
could then be issued twice.

## Steps

Three landings, each leaving main green: Claude's, the owner's, Claude's.
Nothing starts before the owner's yes. They wait for UVT-27, which is
editing `re-schools/`, and for the owner to land PLAN-20's wording, which
the signed lines build on; they come before UVT-26 starts there. No other
chat writes in `re-schools/` between steps 2 and 3.

1. **Ready the checks** (the lander; UVT-14; two commits, as only the
   second waited for UVT-27: `scripts/check-commit-ids.mjs` and its test;
   then `re-schools/scripts/check-media.mjs` and a test of its own, its
   first; both built). A ledger's entry
   may carry `since`, its founding commit: only a commit descended from it
   is judged by that ledger, its descent read from the commits being
   checked and not from HEAD. The root is found by its empty prefix, not
   its place in the list. A `since` that is missing, or outside HEAD's
   history, is refused. A shallow clone judges its newest commit alone, as
   the deploy does, and refuses to judge any other.
   The media check admits one more file, `tools/VERSION`, only by that path
   and only if it holds a bare release number. No ledger is added, so
   nothing changes yet.
2. **Found it** (the owner; UVT-14; one commit, on the branch
   `owner-UVT-14-1`, cut from main with step 1 in it). It may hold the
   tool's files and the root's together, as `re-schools/` is still the
   parent's. In `re-schools/`: what the release's `install.mjs` copies,
   from canon's tag v5.1.7 cloned outside the repository; the signed
   brief, profile and rules; the model policy; the digests and `docs/`;
   `.claude/` and `.codex/` hooks by hand from Name Graphics', never
   `tools/harness.mjs`; the view's ignores; an empty backlog and an INTAKE
   decision that says the open work is still in the parent's, with the
   `- Migration edit:` lines the installer asks for; `node
   tools/check.mjs` at the end of its `npm run check`, as its profile
   says, so CI runs it from this commit on. At the root: the rules
   and brief as signed, and `re-schools/` in the four exits of
   `.codex/hooks.json`. The whole gate runs on that commit first, then he
   runs:

   ```bash
   git -C /Users/joe/UoN-Video-Tools-work/UVT-14 push origin owner-UVT-14-1:refs/heads/main
   ```

   He is given the line with the tested commit's SHA in place of the
   branch's name, so what he pushes is what was tested. If main has moved, Git refuses it and nothing happens: the branch is cut
   again, the gate run again, and he runs the same line. Where other
   commits of his wait too, this one goes on top and one push takes all.
3. **Hand the work over** (the lander; three commits, fast-forwarded in
   one push, never squashed: one commit would write two ledgers; no line
   then stands in two ledgers, or none, on main):
   - a. `RES-1: …`, `re-schools/` only: backlog, wishes, item files, the
     decision that takes them in; the README's line on its record.
   - b. `RES-5: …`, `re-schools/` only: the tool's part of UVT-26, opened.
   - c. `UVT-14: …`, last, so the close check reads this item's commit:
     the `LEDGERS` entry, its `since` step 2's commit on main; the moved
     lines out, the decision with
     `**Retired:** UVT-12, UVT-13, UVT-18, UVT-23`; UVT-26 narrowed to the
     lobbies; the CI parity test asking for the gate's last command;
     `README.md`, `NEXT_STEPS.md`, the structure row; this item's
     trajectory line.

   Then look once: the deploy green, the preview's page the same, a chat
   opened on `re-schools/` shown its own ledger. A branch cut before step 2
   finishes under its UVT ID; new work there takes a RES ID. The lander's
   check for the owner's files names two tool folders and needs the third.

**What is not needed.** The root's `package.json`, the deploy workflow,
`eslint.boundaries.js`, `scripts/link-root-install.mjs` and the contracts
already cover `re-schools/`. The Finisher's and Name Graphics' rules say
"the rest to UVT", which misleads nobody working in those folders: wish
UVT-14.2, for the owner's next change to each. The checks Name Graphics'
gate has and this one lacks are wish UVT-14.1.

**Undoing it.** Before any RES work lands: Claude reverts step 3, newest
first, each commit in its own ledger, then the owner lands the revert of
step 2. RES numbers stay used. After that, forward only.

## Now

Updated: 2026-12-24

Signed: the owner's "Yes, with RES", 2026-12-24.

Next step: step 2's branch, `owner-UVT-14-1`, once step 1 is on main and the owner has landed PLAN-20's wording (`owner-PLAN-20-1`).

## Context and sources

- project/decisions.md — PLAN-17, 2026-12-08; PLAN-23, 2026-12-24
- project/decisions-2026-11.md — INTAKE, 2026-11-26, the parent's own founding
- RESTRUCTURE-LOG.md — stage 6, step 1
- scripts/check-commit-ids.mjs
- re-schools/scripts/private-media.mjs
- verbs/intake.md

## Notes

- 2026-12-24 — Rehearsed whole in a throwaway clone on the owner's waiting wording for PLAN-20 (aa4bf60f) with canon v5.1.7 (ca80af0), nothing run in this repository; run again after Codex's review. After each of the three steps: every ledger's checker 0 failures, `check-commit-ids` 0 failures over 271 to 275 commits, the media check green. Step 2 is one commit of 53 files; step 3 is three commits, each in one ledger, and holds none of the owner's files. The root's rules are 595 words of 600, its Direction 124 of 150. The commit-ID check's and the deploy workflow's 32 tests pass, the new one for a founded ledger among them. Also seen: an older lane merged after the founding passes; a UVT commit in `re-schools/` after it fails; a depth-2 clone, as CI's, passes; RE in Schools' 40 script tests and lint pass. Not run: the full gate, the browser tests, a real chat's start notice; not rehearsed: the fresh item files, the README's and NEXT_STEPS' lines, and the CI parity test's new assertion.
- 2026-12-24 — What broke when done wrong, each seen: a `LEDGERS` entry with no `since`, 12 commits fail, the 11 of UVT-12, 13, 18, 23 and 24 among them; the open lines removed with no `Retired` field, 8 failures, older entries naming a target "neither open, shipped nor retired"; the installer run before step 1, the media check fails on `tools/VERSION`; the founding commit rewritten after `since` names it, refused by step 1's guard. Naming a commit already on main avoids the last.
- 2026-12-24 — Six of the moved wishes warn once, at step 3, that they reuse a number: the checker sees the ID in the commit history, not that the line moved.
- 2026-12-24 — Codex's blind draft agreed on the split, the order, the history failure and the stays. Taken from it: the stamp held to its contents, UVT-12.16 staying here, the CI parity test, the pause on writes. Not taken: UVT-12, 13, 18 and 23 keeping their IDs in the new ledger through an exact-ID override, since one ID would then read retired here and open there; a frozen list of commit IDs in place of `since`, since it misses branches not yet landed; the prefix `RIS`.
- 2026-12-24 — No precedent moves lines between ledgers: both earlier foundings started fresh.
- 2026-12-24 — Codex's review of the plan failed it on five points, each confirmed and settled: descent read from HEAD alone let `--range` pass a forbidden commit outside its history (f2030031, tried as if founded at cbd76802); a missing founding commit was taken for a shallow clone; the signed words said the app is fully accessible where the ruling says it must be; "never scales" was given as the owner's word where UVT-18 reads his "can" as "can't"; and the profile promised the checker in CI one landing before it was there. Its recheck passed.
- 2026-12-24 — The owner answered "Yes, with RES" to "May RE in Schools have its own record, with this prefix and the drafted wording?", the one page before him. The files he signed, in the folder `signed` of this item's lane folder, by SHA-256: brief `208db1f74a58f15ae4130f9f3620c5349b49856d12a1a28bf2e2bd1f1d931b92`, profile `0df50b581d0bf014e92474439e024a6c954f2d8615efddfa32255c12b2e2bd92`, rules `8308483afc046bf3e794cec1eccb9d52039c57c646a95505ec3f4b243be4c9e6`, changes-to-other-signed-files `33881900376390a6a5fd79d9196f1cf6ba84c318082cc5b5b276bf10e23ee29e`; step 2 uses these bytes and no others. The page asked him to correct two readings of his words (the music licence; the University's card never scaling) and two guesses (the users are no video specialists; the videos are for teachers and pupils): he corrected none.
- 2026-12-24 — Step 1's media half built once UVT-27 was on main (91d7cf4e). Its test runs the real check on a copy in a repository of its own: the stamp let in on disk, staged and with `--files-only`; other contents, other contents staged or committed behind a clean file on disk, and the same number at another path refused. It fails on the check as it was, and on one that ignores the contents.
- 2026-12-24 — The sprint's second reader, over b5cc947c, found what the founding would have met, none of it live while no ledger has a `since`: a shallow clone given a range, or holding the founding commit with the line to it cut, judged an older commit by the wrong ledger or refused a good one; and Git quotes a path with an accent, which then counted as the root's. Settled before the founding: a shallow clone refuses anything but its newest commit, and paths are read unquoted. The old and new readings of all 788 commits' files are identical. Not taken: the commits named on standard input, needed only past some 25,000 of them.
