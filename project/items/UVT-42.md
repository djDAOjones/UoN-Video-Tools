# UVT-42 — The page kit's dialog and problem report, and no typed word in a report

## Intent

Name Graphics needs "Report a problem", and the Finisher has it. The kit
gains the dialog and the report for both. With them comes a promise
neither keeps by itself: a word somebody typed never reaches a report
unless they wrote it in the message. An error can quote what was typed,
and today the shared error capture keeps an error's words. Three
commits: **a**, the plain dialog; **b**, what a report may hold; **c**,
the report in the dialog.

## Acceptance criteria

- The parts meet PLAN-25's rules for all seven: AAA, a proof section each with every state it has, words and settings as arguments, no brand or tool named.
- It writes only the files whose names begin `dialog`, `report-dialog`, `problem-report` and `error-kind`, in the five places PLAN-25 lists or in `shared/core/`, and in shared/core/ `diagnostics.ts`, `redact.ts` and `logger.ts` with their tests; and, in b alone, the log lines of files the engine's moves have already brought to `shared/`.
- a: the browser's own dialog, named by its heading, which keeps focus inside, closes on Escape and gives focus back to what opened it, in every engine; at 320 px every control can be reached.
- b: no error's words are kept or logged by any file in `shared/`: the eight rules under "The error-capture rule" in Notes each have a test.
- b: a tool's report text and email link come from `problem-report.ts` in shared/core/; details are dropped from the end to fit the link, the person's message never, and a heading left with nothing under it is dropped too.
- b: the error a page shows on screen is the error as it came.
- b lands in one push with the Finisher's commit that stops its log keeping what a caught error says.
- c: the report shows every detail it would send, says which go only in a copy, and offers the person's email app or a copy; it never says "sent".
- c: a tool says whether there is a message field. With one, an empty message is answered by a summary that takes focus and links to the field, and an unfinished message is kept when the dialog closes. Without one, the email opens with the details alone.
- States proved for the dialog: closed and open. For the report: open, refused, details open, too long for an email, and each outcome said.

## Now

Updated: 2026-12-25

Next step: None; closed.

Open question: None.

## Context and sources

- [The decision that opened it](../decisions.md): PLAN-25, whose Rationale holds what binds all seven parts
- [The page kit](UVT-25.md): its criteria, and stage 5, the empty places
- [The error capture](../../shared/core/diagnostics.ts) and [the redactor](../../shared/core/redact.ts), each with its test beside it
- [The Finisher's report](../../finisher/src/core/interface/feedback.ts) and its test beside it
- Name Graphics' wish VNG-8.1, which b carries out, and VNG-8, whose stage 4 needs c

## Notes

- 2026-12-24 — **What each commit waits on.** a: UVT-25's stage 5, and a proof of an open dialog that passes (the trap below). b: UVT-31. c: a, b, UVT-40's text area and UVT-41's disclosure, whose styles give its summary's height and the wrapping of long lines.
- 2026-12-24 — **The error-capture rule.** Each point answers a way Codex found for typed words to get through.
  1. **The kind is one of a closed list, or "Unknown kind".** An error's `name` can be set to anything, so it is only ever compared with the list: the language's errors and the web's own, such as `NotAllowedError` and `QuotaExceededError`. The one function that does it, `errorKind`, is `error-kind.ts` in shared/core/, which names no browser and imports nothing, since `diagnostics.ts`, `redact.ts` and `problem-report.ts` all use it.
  2. **It is read before the error is made into text,** from `event.error` and `event.reason` in `installGlobalErrorCapture`, and travels with a worker's forwarded error. Afterwards a thrown word "TypeError" and a real one look the same.
  3. **`recordUncaught` builds a fresh, safe record** to keep and to log, whoever calls it. It keeps the field `message`, a string, holding the kind: the Finisher's report prints it. A caller that gives no kind gets "Unknown kind". The listeners alone get the error as it came, since the Finisher shows it on screen.
  4. **The stack is not kept as it comes.** Chrome opens it with the message, which can run over several lines, and a line of a message can look just like a place in an approved file: `at https://example.org/index.js:20412345:1` would give a student's ID as a line number. Prefer the browser's own `filename`, `lineno` and `colno`; from a stack, take the whole message off first; a stack can be edited, so wherever a frame's origin is in doubt, give no place. Keep only a file the tool names, a line and a column. Test a forged place that names an approved file.
  5. **`redact()` keeps a raw error's kind alone:** its message replaced, its stack left out, its name through the list. Today it passes on the name and the stack. `redact.test.ts`'s error case still holds.
  6. **`copyDiagnostics` logs a failed copy by its kind,** neither its message nor `String(cause)`.
  7. **The log cleans a raw error handed to it,** nested in its data or adopted from a worker, before it is kept or printed: `logger.ts` keeps and prints both as they come today. No caller was found that hands it one.
  8. **The report reads the new record.** Reading the kind from a message's opening words, with a colon after it, finds nothing in a bare kind: change the reader of the kind and of the places with the record, in the same commit.
- 2026-12-24 — Tests, by who owns the path: b proves capture, a worker's forwarding, a refused diagnostics copy, the log, the bundle and the report's lines, each with an error made of typed words, a thrown string and a multi-line message. A refused copy of a report, then the report opened again, is each tool's to prove.
- 2026-12-24 — **Why b and the Finisher's commit go together.** The Finisher's report prints its recent log, where some 30 lines give what a caught error said. With b alone, an uncaught error takes less room in the email, so a log line that was cut before, such as a refused copy's words, can fit. The Finisher's commit is in its own ledger and uses `errorKind` for every caught error it logs, names and thrown strings included.
- 2026-12-24 — **The engine's moves must not undo it.** UVT-33 and UVT-34 bring Finisher files with such lines to `shared/`: `track-metadata.ts`, `inspect.ts` and `content-class.ts` in UVT-33 as built at `fe345817`. Those that have arrived when b lands are b's to mend; a move that lands after b brings its lines already mended. What `track-metadata.ts` passes to its caller's `onLoss` is tested and stays; only its log line changes.
- 2026-12-24 — **The Finisher then switches,** in its own ledger, before Name Graphics takes the report up: it needs b and UVT-41's `message-parts.ts`, not c. Its drawn dialog goes with VH-251.
- 2026-12-24 — `problem-report.ts` is held to ES libraries (UVT-31), so it imports nothing from `diagnostics.ts`, a type included. Its `describeBrowser`, text and link are the Finisher's, body for body but for two things: which lines are headings is an argument, so the rule for a bare heading holds and the Finisher's test of it (`feedback.test.ts`) moves whole; and half a character pair in the message, which a cut paste can leave, is replaced, since a link cannot hold it.
- 2026-12-24 — What c settles beyond the Finisher's dialog, from VNG-8's draft: the status line stands before the buttons; the details are gathered once at each opening; with no address it offers the copy alone; a clipboard that answers after the dialog has closed, or after an edit, is not heard. The Finisher says both of two Copies in the order they settle (`feedback-opening.test.ts`): keep that rule, since its dialog will be this one.
- 2026-12-24 — **Trap: an open dialog fails the gate today** (wish PLAN-25.1). Its Tab walk counts the controls behind the dialog. A way round nobody has run: a proof page that holds the open dialog and nothing else, focus starting on its heading, which Tab does not stop at, since a walk that starts on the first control counts one short; the opener and the return of focus proved from a closed page by the pack's own `dialogs` check. If it fails, a and c wait for pm-skills. VNG-8's own open states wait for it either way.
- 2026-12-24 — The message field in Name Graphics' report, and the address it goes to, are the owner's to settle, in VNG-8's notes: where a person's email app is a website, opening it hands over what they wrote. So the field is the tool's choice, never the kit's.
- 2026-12-24 — Trap: Carbon's `ComposedModal` and `Modal` put "Focus sentinel" in the page in English, and `ComposedModal` can take focus when the page loads; a form wrapped round its header stops the close button working. The browser's own `showModal()` has none of these. WebKit and Firefox on macOS leave focus where it was on a press, so the opener is focused first.
- 2026-12-24 — Who else touches these files: UVT-31 alone, in `diagnostics.ts`. The branches of UVT-32, UVT-33, UVT-36 and VH-261 show it changed because they carry that commit.
- 2026-12-24 — **The dialog's last reads by Codex.** The Firefox focus check and the unasked closing are resolved, the proof page's gap sound. The scroll into view was not: it moved a field under a press, and cut a control nearly as tall as the dialog. The recheck blocked on two more points, a press cut short by Escape and a hole in the check. All are mended as it said, and its last read, of `bdf79329`, passed. The new check also found that in Firefox, in a short window, the dialog opened with its heading out of view; `autofocus` on the heading mends it, and Codex read that as resolved.
- 2026-12-25 — c is built. For a tool that takes the report: `<ReportDialog>` stays in the page, so its message is kept, with `isOpen`, `opener` and `onClose` as the dialog has them; `message` null for no field and `email` null for no address; `gather` gives the lines, called once at each opening (twice in React's Strict Mode, in development alone); `onCopyFailed` is handed an error's kind alone. Its sheet is `shared/styles/parts/report-dialog.scss`, beside those of `dialog`, `text-area` and `disclosure`, and `notice` of `page.scss`.
- 2026-12-25 — For the Finisher, whose dialog this will be: `email.follow` is where it lifts its "Leave site?" for the link. Its report today adds its worker's log lines when the worker answers, after the dialog has opened; here the details are gathered once, so it asks its worker before it opens the report, or the part is given a second gathering (wish UVT-42.6).
- 2026-12-25 — The report's last form passed on GitHub's Linux in Chromium (run 51720274030). In Firefox and WebKit its states and journeys passed by a script of the lane's before three later mends, to a late clipboard's scroll and the room kept for what it says; those two engines meet them first in UVT-9's extended run. Nobody has heard it with a screen reader, or opened a real email app from it.
