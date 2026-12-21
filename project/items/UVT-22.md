# UVT-22 — The repository's history rewritten to remove a name the owner excluded

## Intent

At the owner's request, a name is removed from this repository's whole
history, with its indirect references. Removing it from today's files would
leave it in history, so every branch and tag is rewritten with the affected
lines reworded where they stand. The old GitHub repository, private since
2026-12-16, is renamed and the rewritten history published under its name;
the old copies on this Mac are set aside in one folder; the owner deletes both
last. No one's work is lost, and Codex checks every step at its highest effort.

## Acceptance criteria

- No blob, tree entry, commit or tag message or ref name reachable in the rewritten repository, on GitHub or locally, holds the name or the indirect references, checked case-insensitively.
- Each rewritten commit's message and changed files equal the replacement rules applied to the original, byte for byte; authors, committers, dates and mapped parents are kept; every branch and tag is at its mapped commit, annotated tags keeping tagger, date and message.
- Commit IDs in messages and files are kept as written, build strings and evidence included; the map from old to new IDs is kept in a git-ignored file in the owner's checkout and never published.
- The commit check's founding commit, `BASE`, names the rewritten founding commit, and the gate checks the full range again.
- Every branch, worktree, detached HEAD and commit kept only by a reflog is carried onto the new history; uncommitted work is landed or carried, never dropped; every other copy of the old history on this Mac (clones, mirrors, bundles) has its unique commits, directory snapshots, stash, reflog entries, index and working files kept as private `rescue/` branches, and is reconciled object by object, before it is set aside whole in one folder outside OneDrive, and commits the record cites and Codex's August checkpoints are kept the same way.
- The old GitHub repository is renamed and stays private; a new one under the original name holds exactly the rewritten branches and tags, compared before it is made public, with the old settings and Pages deployed on the intended commit.
- The main checkout's `.git` is swapped for a clean one, each worktree attached to it and the owner's uncommitted line kept; the old `.git` is set aside, and each step can be undone until the owner deletes what was set aside.
- The root's `npm run check` green on the exact tip published; no test deleted or skipped.
- What stays out of reach is listed for the owner: OneDrive's version history, Codex logs, chat transcripts, the review's notes and the signatures eleven rewritten merge commits lose, ten of them on `main`.

## Now

Updated: 2026-12-17

Next step: none; closed. The owner's deletions are wish UVT-22.2.

Open question: None.

## Context and sources

- [The decisions](../decisions.md)
- [The rules](../rules.md)
- [The model policy](../model-policy.md)
- [The commit-ID check the deploy runs](../../scripts/check-commit-ids.mjs)
- [The Pages deploy](../../.github/workflows/deploy-pages.yml)

## Notes

- 2026-12-12 — Opened on the owner's ruling, after the cost of a rewrite was set out. `git-filter-repo` 2.47.0 was installed from Homebrew on the owner's yes.
- 2026-12-12 — Tidying first, at the owner's request: fifteen worktrees of shipped items removed, the Finisher's 0.4.2 Xerte zips kept in the main checkout's git-ignored Finisher release folder; 27 local branches already in `main` deleted. Ten commits kept only by reflogs or cited but unreachable saved as `rescue/` branches.
- 2026-12-12 — Codex (gpt-6.2-astra, max) on the first rehearsal: changes required, nine blocking. Taken: the commit check's founding commit; commit IDs in messages no longer re-pointed, as one was a tested build's version; the record's citations left as written; a push from live refs; the cutover after UVT-21 lands; reflog-only commits and old clones kept; a verifier that fails on any problem. The owner chose, by their answers: GitHub deleted and recreated, as GitHub Support does not purge non-sensitive data; old IDs kept with a private map; the two indirect references scrubbed; the old clones' changes saved, then the clones deleted. Codex's undo checkpoints, from August, are dropped, as the rewrite cannot reach the trees they name.
- 2026-12-12 — Codex (gpt-6.2-astra, max) on the third rehearsal: the rewrite exact, all 760 commits mapped and every changed file and message equal to the rules, byte for byte; changes required, five blocking. Taken: every git store on this Mac scanned, 49 holding the old history, each one's unique work imported as `rescue/` branches rather than saved as patches; 13 cited commits no branch reached, and Codex's August checkpoints, kept the same way; a stricter verifier; this record corrected. An earlier draft of this item's plan commit, kept only by a reflog, is not rescued, as this plan replaces it.
- 2026-12-13 — Two forced restarts of the Mac while the store scan ran; the scan now runs one store at a time at background priority with no lazy fetch, as partial clones of other repositories had fetched each missing object from GitHub.
- 2026-12-13 — Codex (gpt-6.2-astra, max) on the fourth rehearsal: the rewrite exact, all 924 commits and 111 refs reconstructed; changes required, seven blocking. Taken: every commit object in every copy that the main repository did not reach, dropped stashes and rebased-away commits included, kept as rescue branches under `loose`; four bundles in the pm-skills folders and the restructure backup's old Name Graphics `.git` read the same way; the backup's distinct 0.3.1 release ZIP kept with the other saved files; every cited commit now kept; the rehearsal script fails when the verifier does; the owner's GitHub settings captured afresh; the cutover's wish-list merge and stale remote branches handled. Superseded drafts of this item's own plan commit are not kept.
- 2026-12-13 — Codex (gpt-6.2-astra, max) on the sixth rehearsal: the rewrite exact, all 1,056 commits and 216 refs reconstructed; changes required, three blocking. Taken: 53 session transcripts of August, which only the field report's local folder held, saved byte for byte in the git-ignored private folder and kept out of history; every directory snapshot no kept commit holds, 96 of them, kept with its file names on private rescue branches; one fresh rescue pass over every copy, which stops on any error and reconciles each copy object by object before it may be deleted; the verifier's scan widened to escaped and quoted text; the probes taken from the final rehearsal.
- 2026-12-13 — Codex (gpt-6.2-astra, max) on the seventh rehearsal: the rewrite exact, all 1,152 commits and 226 refs reconstructed; changes required, four blocking. Taken: all 99 session transcripts of that folder, the subagents' included, saved privately and stripped from every rescued commit by the rewrite; versions in a kept snapshot no longer dropped as a draft's, each snapshot checked against its original path by path; the remaining bundle copies and the harness's edit-diff stores reconciled too; the probe scan run serially, recording any store it cannot read.
- 2026-12-14 — Codex (gpt-6.2-astra, max) on the eighth, ninth and tenth rehearsals: the history passed each time, the tenth with all 1,159 commits and 228 refs reconstructed; changes required each time, in the ninth and tenth rounds only for the scripts that would have deleted the old copies. The Mac restarted during the eleventh rehearsal.
- 2026-12-16 — The approach changed on Claude's recommendation, which the owner accepted: nothing is deleted by a session. The GitHub repository was made private at 23:39, which hides the old history at once; the old copies are moved, not deleted, so the deletion scripts and their disk scan are dropped; the old repository is renamed, not deleted, before the clean one takes its name; the main checkout's `.git` is swapped, not scrubbed in place. The swap, a stop part way and its undo were tested on a copy of the repository with two worktrees.
- 2026-12-17 — Codex (gpt-6.2-astra, max) reviewed the swap's plan and scripts over eight rounds until it approved; every finding was taken, and the swap and the publication were each tested offline on scratch copies. Its checks of the rewritten history found it complete; at its request this record now describes the owner's requests in general terms. One rewritten commit loses a signature its content did not need to lose; this is kept as the documented signature loss, as recomputing its descendants would change every later ID again.
- 2026-12-17 — Published and swapped on the owner's go-ahead. The old repository was renamed `UoN-Video-Tools-old-history`, private, and the clean history published under the original name, compared before it was made public; the deploy of `main` passed. The first swap of the main checkout stopped at its own check when OneDrive touched four files just after they were written, their content correct; it was undone, everything as before, and the check now refreshes a few times; the second swap completed. Every check after publication passed: no old object in the main checkout or on GitHub, old commit pages gone, every worktree at its new commit, the owner's unsaved line kept. GitHub's former names for this project lead to the old repository until the owner deletes it; the copies set aside cannot push to it.
- 2026-12-21 — The owner's clean-up, wish UVT-22.2, done and the wish retired. Before anything was deleted, the old repository's 12 closed pull requests and their comments, and its settings snapshot, were saved in the git-ignored private folder. Codex (gpt-6.3-astra, max, read-only) found no work held only in the old copies or the rewrite's folders, which Claude then deleted on the owner's yes; the five old clones in the Mac's Trash were deleted the same way, every commit in them already in the private map. The owner deleted the old repository on GitHub; its name and GitHub's two former names for this project now give Not Found, as do the old commit pages.
