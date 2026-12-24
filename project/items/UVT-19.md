# UVT-19 — The translators' page: a self-contained HTML request that keeps their work and returns their answers

## Intent

The owner's words of 2026-12-11, after seeing UVT-4's workbooks: "can
we improve the UX for translators? can we provide them an HTML page
that can record their answers and remove all the info they dont need to
see? on the system side, it would be good to have a record of
translation history. this may be adequately provided by keeping HTML
results. export from HTML could be clunky since there is so much
translation to do, it needs to be accomodate long work sessions." A
request becomes one self-contained HTML file per language, emailed to
the colleague, which shows only what a translator needs, keeps their
work through long and broken sessions, and returns their answers as a
file `merge` reads; the returned files, kept whole in a private folder,
are the history of each round.

## Acceptance criteria

- The owner approves a mockup in `project/mockups/` before the page is built, and emails it to himself first, its probe run in his browsers (only a person can); with it he answers the two questions in Now, recorded before step 3 lands on `main`.
- `request` writes one `.html` beside the workbook per language, in one all-or-none run: a single file, no network, nothing to install, every row it asks for and what the merge matches on embedded; the same register, tag and day give byte-equal files in two folders, and a changed join, key or draft gives another request id, so saved work never crosses requests.
- The page shows one row at a time: its English, where it shows, its note, the English before on a row whose English changed, and an answer prefilled with the current translation; the key, fingerprint, messages and language never shown, nor named to assistive technology.
- A row is returned only once the colleague marks it reviewed, an unchanged draft included, and marking needs non-blank text; typing, commenting or flagging alone never does, and an edit reopens a reviewed row; unfinished text is kept and resumed, returned as a blank answer with its comment.
- Placeholders and well-formed text are checked as the colleague types by the merge's own rule, one shared answer check, the error beside the answer with a correction.
- Progress is shown and announced; rows can be filtered All, To do, Done and Flagged and reached from a list; the keyboard alone reaches every action.
- Every change is saved at once where the browser allows: in its storage, and to a file the colleague chose where the browser gives one; a status says where and when; a failure is said with what to do; a file save is confirmed only once written, and refused, with a choice shown, where the file changed since the page last wrote it; reopening resumes; two copies that disagree on a row are shown for the colleague to choose.
- One action downloads the page with the answers so far, the file the colleague emails back; a partial return merges, each blank row asked again next time if it still needs review, a review another return made since kept, as the merge keeps it today; the returned file reopens to continue.
- `merge` takes the returned `.html` with every check and report the workbook's, parity tested case for case; a malformed or hostile file is refused and never run; the workbook stays a fallback.
- Every merge that is not refused whole keeps its returned file whole (`.html`, `.xlsx` or `.csv`), comments included, in the git-ignored private translations folder, one folder per language, named by its day and SHA-256, even where keeping it is the run's only write, as for a return of comments alone; the same bytes merged again reuse the kept file once its bytes are compared equal, a kept file that differs refused, and give the repeat-merge report; a whole-file refusal writes nothing and says to keep the email; none is committed; the owner checks who can open the folder in OneDrive (only a person can).
- Keeping work is tested on `file://` in Chromium, Firefox and WebKit; Edge, Safari, private browsing and an attachment opened from Outlook are the owner's.
- The page is checked against the profile's standards, WCAG 2.2 AAA, Carbon and Nielsen: its states, keyboard functions and journeys declared to the accessibility pack, the coverage file's features for user input, exports and multi-step work made true, a human keyboard and screen-reader pass recorded or the criteria it leaves unverified listed, the claim worded as `docs/accessibility.md` says; `project/architecture.md` updated.
- The owner emails the built request to himself and to one colleague and both open it, and a partial return merges (only a person can).
- Each step reviewed as the model policy says; every gate green; `node tools/check.mjs` 0 failures.

## Now

Updated: 2026-12-24

Next step: prepare step 3 on its own branch (PLAN-23.A1). Its landing waits for the owner's trial and approval of the mock-up, `project/mockups/translator-page.html`, in Edge and Safari, once from an Outlook email and once in a private window, with a real file save and a screen reader. He runs its probe and reviews the save promise and the zip (PLAN-23.3).

Open question: Owner: (1) is the save promise enough as qualified: a save at every change where the browser allows, a status saying where and when, a failure said with what to do, but no promise that nothing is ever lost? Recommended: yes, as no page opened from a file can promise more. (2) If the University's mail blocks the `.html`, does the round go out as a zip of the page or as the workbook? Recommended: the zip (Claude's default in the plan; Codex's was the workbook), which keeps the page he asked for, the colleague told to unzip it into a folder before opening it; the workbook if the zip is blocked too.

## Context and sources

- project/decisions.md — UVT-19, 2026-12-11; UVT-4, 2026-12-03, the owner's questions 3 and 4
- project/items/UVT-4.md
- project/items/UVT-5.md
- shared/i18n/request.ts
- shared/i18n/merge.ts
- scripts/translations.mjs
- project/mockups/translator-page.html

## Notes

- 2026-12-11 — Opened on the owner's words above, after the first workbooks were written into `release/translations/` (538 rows each, zh-Hans and ms-MY) and sent to him. He answered: delivery by email, as the University's tri-campus system does not support Microsoft 365 file sharing; returned files kept in a private folder, not in git.
- 2026-12-11 — The plan, from blind drafts by Claude and Codex (decisions, "The plan"). The criteria now say what the plan settled: one row at a time, a row returned only once marked reviewed, and a persistence promise the browsers can keep, since storage for a `file://` page may be refused or follow the file's path. Neither Chrome's extension nor the app's browser pane opens a `file://` page as a real one, so how real browsers keep work is checked in Playwright's engines and by the owner.
- 2026-12-23 — Step 2: the mock-up, 12 of the register's 541 rows with sample answers (one new row and one changed English invented, as it has neither today), made on 2026-12-16 outside the repository while UVT-22 ran; rebuilt today to the same bytes, SHA-256 4d2192993bf716f800fe4640b1cd95b50d154cbc6983802d91aac81850f2edff. 181 checks passed in Playwright's Chromium, Firefox and WebKit, axe with AAA contrast in Chromium. No person has tried it in Edge, Safari or Chrome, from an email, with a real file picker or a screen reader. Its sources and test stay outside the repository, in the work folder `UVT-19-MOCKUP`; a change the owner asks for is built there. It uses Carbon's and the brand's tokens with plain HTML controls, not `@carbon/react`.
- 2026-12-23 — The owner approves these choices with the mock-up: one text at a time, the list beside it on a wide screen and below on a narrow one; Mark reviewed moves to the next text not yet reviewed; Ctrl or Cmd with Enter does the same and stays in the box; "Put the computer's version back" can be undone; a saved or returned file is the whole page with the answers in it; the page never names its language, so someone sent both would tell them apart only by their words; choosing a filter leaves the open text, the list saying when it is not in it (Codex wanted it changed; 3.2.2 and 3.2.5 say not).
- 2026-12-23 — Findings for later steps. (1) 93 rows have a note naming a message key, 152 times; the mock-up drops "from <key>" and gives another key as its English. 25 mentions name a group, 21 of them inside a dropped "from" phrase; the other 4 (`warnings.cutShort`, `warnings.decodeDamage.more`) need words of their own: step 3's `page-data.ts`; the workbook shows keys too. (2) The mock-up's rule also takes the address in the two statement notes, `xerte.nottingham.ac.uk`, for a key: step 3 must leave addresses alone. (3) At 541 rows the page is 378 KB, opened in under 0.3 s and redrew in 14 to 34 ms a keystroke (each engine's median) on this Mac (2026-12-16); its list is 541 Tab stops: step 4 makes it one, with arrow keys. (4) Codex: step 4 says where a renamed download went; step 5 covers two tabs writing over each other, the place in the list lost on closing within 0.8 s, and which copy to reopen after a failed file save.
- 2026-12-24 — At 02:19 the owner answered "Not yet, show me how" to whether he has tried the mock-up; the 09:26 reply gave him the steps. No decision: step 3 may be built on its branch (PLAN-23.A1), and nothing of it reaches `main` until he has tried it.
