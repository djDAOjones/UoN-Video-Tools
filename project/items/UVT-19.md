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

- The owner approves a mockup in `project/mockups/` before the page is built, and emails it to himself first, its probe run in his browsers (only a person can); with it he answers the two questions in Now, recorded before step 3.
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

Updated: 2026-12-11

Next step: step 2 of the plan (decisions, 2026-12-11, "The plan"): the mockup, a translator page beside the lobby mockups in project/mockups, from about twelve of the register's rows, with its browser probe, for the owner to approve and to email to himself.

Open question: Owner, at the mockup: (1) the save promise as qualified (a save at every change where the browser allows, a status saying where and when, a failure said with what to do), since a page opened from a file cannot promise that nothing is ever lost; (2) if the University's mail blocks the `.html`, the round goes out as a zip of the page (Claude's default) or as the workbook (Codex's), the HTML delivery then held.

## Context and sources

- project/decisions.md — UVT-19, 2026-12-11; UVT-4, 2026-12-03, the owner's questions 3 and 4
- project/items/UVT-4.md
- project/items/UVT-5.md
- shared/i18n/request.ts
- shared/i18n/merge.ts
- scripts/translations.mjs

## Notes

- 2026-12-11 — Opened on the owner's words above, after the first workbooks were written into `release/translations/` (538 rows each, zh-Hans and ms-MY) and sent to him. He answered: delivery by email, as the University's tri-campus system does not support Microsoft 365 file sharing; returned files kept in a private folder, not in git.
- 2026-12-11 — The plan, from blind drafts by Claude and Codex (decisions, "The plan"). The criteria now say what the plan settled: one row at a time, a row returned only once marked reviewed, and a persistence promise the browsers can keep, since storage for a `file://` page may be refused or follow the file's path. Neither Chrome's extension nor the app's browser pane opens a `file://` page as a real one, so how real browsers keep work is checked in Playwright's engines and by the owner.
