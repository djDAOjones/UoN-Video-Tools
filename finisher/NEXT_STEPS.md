# Next steps

Written 2026-11-12 during a repository tidy; brought up to date on
2026-11-26 for Phase 12, the full pm-skills stack (PLAN-12), and on
2026-11-27 at VH-249's close, on 2026-11-30 for the owner's order
(PLAN-15), on 2026-12-03 at the 0.4.0 cut (VH-253), on 2026-12-04
at the 0.4.1 cut (VH-254), on 2026-12-09 at the 0.4.2 cut (VH-256),
and on 2026-12-12 at the 0.4.3 cut (VH-258). The
live record is the ledger in [`project/`](project/); this page is a short
summary of it. The order of work across every tool is in the
repository's [`NEXT_STEPS.md`](../NEXT_STEPS.md).

## Current state

- The restructure is done (VH-226, 2026-11-26): the Finisher is
  `finisher/` in the repository `djDAOjones/UoN-Video-Tools`, beside Video
  Name Graphics and `shared/`, on one install at the repository's root.
  Its preview is <https://djdaojones.github.io/UoN-Video-Tools/finisher/>;
  the old `/UoN-Video-Finisher/` address returns 404. The running record is
  `RESTRUCTURE-LOG.md` at the root.
- Open a chat on this folder to work on the Finisher. Chats from before the
  move were filed under the old folder's path and cannot be resumed. One
  writer per checkout: two chats on two tools at once need a second clone.
- The owner's sheet is answered (decisions, PLAN-9, 2026-11-25): every
  recommendation accepted, 26 points to build with Codex checking each,
  seven waiting on a person's check. The 26 wait for Phase 12; VH-249
  brought the Codex model policy (2026-11-27).
- Release 0.4.1 is cut (VH-254, 2026-12-04): tag `finisher-v0.4.1`, a
  Xerte zip for each edition built into `release/` from the tag after
  the release commit. It is 0.4.0 (VH-253: VH-129's two editions,
  VH-161's offline after first load, VH-246's first fix) with the
  student edition's new Xerte home, play_57300. The upload is the
  owner's (VH-14): read on 2026-12-04, both Xerte pages served the two
  editions of 0.4.0 by their titles.
- Release 0.4.2 is cut (VH-256, 2026-12-09): tag `finisher-v0.4.2`, a
  zip for each edition from the tag. It is 0.4.1 with VH-247's Chinese
  and Malay read from the shared register (the page unchanged) and
  VH-255's peak rescue: a finished video a little over −2.0 dBTP has its
  sound remade quieter, its picture copied, instead of being refused.
  The upload is the owner's (VH-14).
- Release 0.4.3 is cut (VH-258, 2026-12-12): tag `finisher-v0.4.3`, a
  zip for each edition from the tag. It is 0.4.2 with VH-257's plain
  title card for Other video in the student edition, a title and a
  subheading, nothing filled in, its Chinese and Malay drafted by
  UVT-20. It replaced 0.4.2, which was never uploaded. On Xerte since
  2026-12-12, uploaded on the owner's word through their signed-in
  browser, each page checked live to Save; VH-14 closed with it.
- Heavy work (walks, GPU work) runs on the Mac Pro (PLAN-8), which needs
  the new path set up when it next takes work (D15).

## Known problems

- `reviews/` holds about 860 MB and 14,600 tracked files of test evidence.
- Two sample names that identified a person and a health topic were
  replaced by aliases on 2026-11-12 (PRIVACY-NAMES); older commits still
  carry them.
- On 2026-11-26, before Set 1 came in, `npm audit` reported issues in
  development tools only, and `mediabunny`, then the one runtime
  dependency, was clean. Dependency changes are the parent
  ledger's decision.
- There is no `LICENSE` file, although `package.json` says MIT.
- The repository sits on OneDrive; Files-On-Demand can dehydrate
  `node_modules` and git worktrees.

## Next three tasks

1. **VH-247**: the parent's UVT-4 (2026-12-03) put both editions'
   words in the shared translation register's tables; VH-247 has the
   Finisher read its words from those tables. The colleagues' first
   round (UVT-5) waits only on the owner naming who checks each
   language. VH-129, the two
   editions, shipped on 2026-12-02 and is released in 0.4.0.
2. **Phase 12, the full pm-skills stack** (PLAN-12), resuming once
   Name Graphics' VNG-6 has shipped, in slices as compute
   allows, each step reviewed by Codex: **VH-249** shipped on
   2026-11-27; **VH-250** has steps 1 and 2 of 19 in and resumes at
   step 3; then VH-251 (both editions, with a browser that opens the
   file states, wish VH-249.5) and VH-252. **The 26 accepted points**
   of the owner's sheet (PLAN-9) follow the phase.
3. The owner's own, holding neither: VH-137 (the statement's review).
