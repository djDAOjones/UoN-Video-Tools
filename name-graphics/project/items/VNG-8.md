# VNG-8 — Help and feedback, the problem report and the accessibility statement, from the Finisher's

## Intent

A person whose graphic will not save, or who does not know how to lay it
over a video, finds an answer on the page and a way to tell someone; a
person who meets a barrier finds an honest statement of what was tested
and who to write to. The Finisher has each part. This item brings Name
Graphics what holds here, before the public release (VNG-9), and leaves
behind what is only true of the Finisher.

## Acceptance criteria

Help

- Step 3 has two short disclosures, closed as the page opens: how to lay the graphic over a video in Clipchamp, and what to do where the video has captions (wish PLAN-18.1): the graphic sits where captions sit; move the captions to the top while it shows, or show the graphic when no one speaks, and check in the player the video is for. It says too that a person who cannot see the graphic knows the name only if someone says it or the transcript has it. A person follows the Clipchamp steps once in Clipchamp, recorded as a person's.
- The footer's "Help and feedback" gives the pack's help links, each naming who it is for and that it opens a new tab, and a link that emails an opinion to the pack's address. A pack without them shows none.

Problem report

- "Report a problem" is in the footer at all times, also while a graphic is being made, and offered beside the words that say a graphic could not be made. An uncaught error shows a notice that says so and offers the same button.
- It opens one dialogue: a message, required, an empty one answered by the forms rule's error summary, which takes focus and links to the field; what will be sent, every line of it shown before it goes; then the person's own email app, or a copy. The page sends nothing itself. An email app that is a website is handed the message as its page opens, before Send is pressed: the words by the button say that the message goes to the email app, and the owner has ruled on it before the dialogue lands (Notes, question 1). It never says "sent". Escape and Close end it, focus goes back to the button that opened it, and a message begun is still there at the next opening, held in the page's memory alone and gone when the page is closed or loaded again.
- The details are an allow-list: the tool, pack and build; the browser and system in a few words; the page's language; how far the person got, and a failure's code with the choices it failed under, not later ones; whether a name is given, the number of lines, the style, size and output; the last uncaught errors, each by its kind from a closed list and its place in the page's own script files, either told as unknown where the browser does not give it. Never an error's message, a log line, the diagnostics bundle or anything read off the page. A test types a name and three lines, raises an error and refuses the clipboard with those words, and finds none in the details, in the link's details or in what the report itself logs. The shared error capture keeps an error's message in the log and the bundle today; wish VNG-8.1 ends that, in the parent item before stage 4, with a test of the whole path.
- The link is at most 1,800 characters. Details are left out from the end to fit and shown as left out; the message is never cut: too long, no link is made and the copy is offered. A late answer from the clipboard is never written into a later opening.
- The address is the pack's. The neutral pack has none, so its dialogue offers the copy alone and says to send it to whoever provides the page.

Accessibility statement

- It is a disclosure in the footer, closed until asked for, opened by `#accessibility-statement`, after GOV.UK's sample. Every sentence that says something was tested names in `src/config/accessibility.ts` the record that proves it; a test fails where that record is gone, and where `project/a11y/coverage.json` holds a later extended run than the statement does, so a new run has the statement read again.
- It carries over none of the Finisher's test claims: none of its WAVE check, reading-level test or check by hand is Name Graphics'. What a person has checked, and whether anyone has taken part in a test, are told apart, each from the latest record as it stands when the words land: the attended run includes checks by ear. A run that did not pass is said not to have. Untested things are listed as untested, not as plans, and it gives the latest report's participation outcome; a changed record fails the test as a missing one does.
- The page that carries the statement is the page tested: `npm run a11y` opens the UoN build as well as the neutral one, with its logo and contact (wish VNG-2.1); its styles join when VNG-7 has landed them (wish VNG-7.1).
- The compliance status, the enforcement procedure and the contact show only in a pack that says which law it answers to. The neutral build shows the known limits and the tests, and names no organisation.
- The owner has read the statement's English and said yes to it, its compliance status above all, before it lands. No sentence says the page "conforms" or is "accessible".

All

- No organisation's name, address, team or service outside its pack: every such word comes from the pack, by a slot in a message, since one set of translations serves every pack; `npm run check:build` counts the pack's address, services and links among its marks, and its test plants each in a neutral build and sees it refused. No request is made; no address, form or service the Finisher does not use.
- Every word has its register row and its drafts before a page shows it. A message whose English and meaning are the Finisher's keeps its key, so the register can join the two.
- `npm run a11y` declares each new state (the dialogue empty, refused, filled and answered; each disclosure open; the notice; the neutral dialogue) and the dialogue's keyboard journeys: in, round, out by Escape and Close, focus returned. VoiceOver journeys for the dialogue are declared for the owner's attended run.
- General code is in `shared/` first, by a parent item (PLAN-20; wish VNG-11.4). No test deleted or skipped; `npm run check` green; the digest rules applied named at close.

## Now

Updated: 2026-12-24

Next step: Stage 3, the pack's contacts and the words, once VNG-6 closes; stage 4 waits on the parent's UVT-41 and UVT-42.

Open question: None.

## Context and sources

- [The brief](../brief.md), its Direction, and [the rules](../rules.md), Always
- [The wish list](../wish-list.md): VNG-1.1, VNG-2.1, VNG-7.1, VNG-11.4, VNG-15.6, PLAN-18.1
- [VNG-6](VNG-6.md), the page this stands on, and [VNG-5](VNG-5.md), the form's facts for the diagnostics
- [The claim's words](../../docs/accessibility.md), [the coverage](../a11y/coverage.json) and [the extended run of 2026-12-01](../../a11y-evidence/2026-12-01/a11y-report.md)
- [The brand packs](../../brands/README.md)
- The Finisher's [report](../../../finisher/src/core/interface/feedback.ts), [its openings](../../../finisher/src/ui/feedback-opening.ts), [its settings](../../../finisher/src/config/feedback.ts), [its statement](../../../finisher/src/ui/accessibility-statement.ts) and [its facts](../../../finisher/src/config/accessibility.ts)
- GOV.UK's sample accessibility statement, and Microsoft's "How to use picture-in-picture" and "How to use autocaptions in Clipchamp", read 2026-12-24

## Notes

- 2026-12-24 — What the Finisher has, read at `b1fe2974`. General: the browser in a few words, the report's text and link, a late copy kept out of a later opening, a sentence cut round its links and dates, the dialogue, and a disclosure opened by the page's address. The Finisher's alone: its video's facts, log lines and removal of file names, the worker asked for its log, the "Leave site?" pause (this page raises none), the editions' links and forms, and the statement's words. Its status line is moved into view by a routine of its own; here it stands above the buttons, so none is wanted.
- 2026-12-24 — Stages, each landing alone, none after the plan before VNG-6 closes: (1) this plan; (2) the UoN build's page in `npm run a11y`, since the statement speaks of that page; (3) the pack's contacts with the build check's marks, and the English of the report and the help with its register rows, on no page yet, as VNG-5 landed its form's words; (4) the report, its footer and the error notice; (5) the help; (6) the statement's English and rows, once the owner has read it; (7) the statement, after his attended run has heard the form; (8) the close. Between 3 and 4, and between 6 and 7, a parent item takes in the words' drafts and joins, which the register refuses before the English is there. Before 4, by the root rules' three steps, a parent item adds the general code to `shared/` with its tests, and wish VNG-8.1's change, and the Finisher's ledger switches to it; and the owner has answered questions 1 and 3. The lead opens each; the backlog line takes the IDs then.
- 2026-12-24 — For the owner. (1) The message in the email link. The signed rule is that nothing typed leaves the device, and where the person's email app is a website, pressing "Open email app" hands it the message, before Send. Recommended: allow it, for a message the person writes to be sent and by that button alone, as the Finisher does, the words by the button saying so, and the page's opening promise, that nothing typed is uploaded, narrowed in each language to the graphic's words. Otherwise the dialogue has no message field: the email opens with the details alone and the person writes in it. (2) The compliance status. The law wants one of three; recommended: "partially compliant" with WCAG 2.2 AA, as the Finisher's, with the reasons under it, decided on the run after the form is in. (3) The address. Recommended: the learning content team's, for problems, barriers and opinions, as the Finisher's. (4) Opinions. The Finisher's two forms are its editions' own and empty (its wish VH-129.4); recommended: a link that emails the same address, a form later if he makes one. (5) Help links. Recommended: both, "Staff:" to the Creators team and "Students:" to Self Service, this being one page for both, though the Finisher took the staff link off its student page. (6) Whether his name stands as the statement's reviewer. Recommended: yes, once he has read it.
- 2026-12-24 — Codex's blind draft (`gpt-6.3-astra`, max effort, read-only, from the same sources), its differences settled. It agreed on the parent item first, the allow-list, the copy where there is no address, the 1,800 characters, none of the Finisher's test claims, no edition's form, and the UoN page's own evidence. Taken from it: no log line in a report, where this session had kept the log's fixed words; a failure told with the choices it failed under; opinions by email; a check that the English says the run of 2026-12-01 did not pass as a whole. Settled otherwise: (a) errors stay, by kind and place alone, or a report of a crash says nothing of it; (b) help is on using the saved file, in step 3, since the form already explains itself, where it had a "How to use this tool" by the introduction; (c) the statement is in plain words with its records in a tested list, where it printed the criteria's numbers and counts; (d) the status and enforcement parts, which it withheld until the owner grounds them, are drafted for him to settle.
- 2026-12-24 — Codex's review of this plan blocked it on four points, all taken: the words land before their translations; the message in the email link is the owner's to rule on; the empty message has its error summary; an error's place is told only where the browser gives one, and the shared capture's log line is a wish.
- 2026-12-24 — A second reader's Codex review of the plan at `fb3fb0d1`: four points and three wishes. Taken: wish VNG-8.1 before stage 4, the contacts among the build check's marks, a statement written from the latest record, and the three wishes. Answered: a message begun is kept when the dialogue is closed, as the Finisher keeps it, or one press of Escape would lose it (`UI-STANDARDS.md`, on accidental loss); it is in memory alone, on the person's own page.
- 2026-12-24 — The accessibility journeys on VNG-5's lane count the page's fields and Tab stops; stages 4 to 7 add to those counts, never loosen them.
- 2026-12-24 — Stage 2: `scripts/serve-build.mjs` serves each branded page at `/<id>` before the base path; `tests/a11y/project.mjs` declares it in English in every kind and in both translations with the form empty, in both schemes; the reading order, skip link and title journeys run on every page. The logo is drawn inline (VNG-8.A3).
- 2026-12-24 — The owner answered the six questions above in four choices (decisions, 2026-12-24): the message may go into the email, the learning content team's address for all three, both help links labelled, "Partially compliant" for the draft, his name as reviewer once he has read it.
- 2026-12-24 — The logo's colours in high-contrast mode: allowed, as far as the decision of this date says.
