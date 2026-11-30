# Next steps

Written 2026-11-12 during a repository tidy; brought up to date on
2026-11-26 for Phase 12, the full pm-skills stack (PLAN-12), and on
2026-11-27 at VH-249's close, and on 2026-11-30 for the owner's order
(PLAN-15). The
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
- Release 0.3.1 is cut (VH-245, 2026-11-25): tag `v0.3.1`, its Xerte zip
  in `release/`. Nothing is uploaded: the upload is the owner's (VH-14).
  `main` and the preview are ahead of it: VH-161's offline after first
  load and VH-246's first fix.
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

1. **VH-129**, the staff and student editions, on today's interface,
   after Name Graphics' pilot, VNG-15 (PLAN-15, the owner's order of
   2026-11-30 in the parent's PLAN-14). The owner's twelve
   answers and his words of 2026-11-30 are in the item's Notes: the
   names are UoN Staff Video Finisher and UoN Student Video Finisher,
   each edition loses the other side's switch, and there is no sign-in.
   The official endings stay in the repository for now (wish
   VH-129.2). Two answers are left, in its Now: the staff site's copy
   of the student edition, and whether the form lets students respond.
   To close, its preview needs a
   parent item (the parent's wish PLAN-14.1).
2. **Phase 12, the full pm-skills stack** (PLAN-12), resuming once
   VH-129 and Name Graphics' VNG-6 have shipped, in slices as compute
   allows, each step reviewed by Codex: **VH-249** shipped on
   2026-11-27; **VH-250** has steps 1 and 2 of 19 in and resumes at
   step 3; then VH-251 (both editions, with a browser that opens the
   file states, wish VH-249.5) and VH-252. **The 26 accepted points**
   of the owner's sheet (PLAN-9) follow the phase.
3. Beside these, holding neither: **VH-247**, the Finisher's words in
   the shared translation register, with the parent's UVT-4, then the
   colleagues' first round (UVT-5); and the owner's own, VH-137 (the
   statement's review) and VH-14 (the Xerte upload).
