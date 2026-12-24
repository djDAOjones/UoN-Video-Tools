# VNG-5 — The form: a name, up to three lines beneath it, style, size and output, in the Finisher's step pattern

## Intent

The page promises a name graphic and offers nothing to type into. This
item gives it the form: a person types a name and up to three lines,
sees at the field what will not fit the bar, and chooses the style, the
size and what to save, in numbered steps as in the Finisher. VNG-6 draws
and saves what the form holds, so the form's data, its rules and the
measured layout live in the core, where VNG-6's worker can use them.

## Acceptance criteria

- The form holds a name, three optional lines, a style, a size (3840 × 2160, chosen on opening, or 1920 × 1080) and an output (transparent video, chosen on opening, or a still PNG). A name alone is complete (the owner's ruling, PLAN-18); a graphic with no name is not, and the name's field says so.
- Empty lines close up: the lines drawn are those with something to see, in the form's order. A row holding only spaces or invisible characters is empty. Every run of white space, a pasted line break among them, counts as one space, and the ends are trimmed; the spelling is otherwise untouched.
- The page follows the Finisher's step pattern: numbered panels down one page, the number in the heading's text, every step in view. Carbon React's text inputs for what is typed; the language switcher's segmented native buttons for size and output, the chosen one `aria-current`, filled and underlined; a style list of one is said and not offered as a choice, and the same component offers it once a second style is there.
- A style is data in its brand pack: its bar, its text's room, its face and sizes, its baselines for each number of lines. The neutral pack holds the first, used by every build; a pure core lays text out from it, over ink measured by a canvas in the face the export will draw, with no DOM in the core. VNG-6 draws from the same layout.
- Across: each line's positioned ink lies inside the style's text room, whichever way its script runs. Every line is set from the text's start by its left side, its base direction that of its first strong letter, so a right-to-left line runs right of the start and never back over the bar's edge. A line that does not fit is never shrunk or cut: its field says it is too long, shows the words that do not fit, and says to shorten it or, where a line is empty, to move some words there.
- Up and down: each line's ink keeps at least 12 px at 3840 × 2160 from the ink of the lines either side and from the bar's top and bottom. Text that clears is on the style's own baselines; otherwise a line moves only as far as its neighbours ask, on even pixels, until it does. Where no spacing can, the field named is the last whose text, taken out alone, would let the rest clear, or, where no one row's would, the tallest's.
- A letter no font on the device can draw is said at its field before the graphic is made, never drawn as an empty box (house conventions, "Fail loudly"); built with the page, where the fonts are, and proven in Chromium.
- Tested in the core with each number of lines: a name alone, "IȚ" above "iǺ" on neighbouring lines, letters too tall to fit, one row alone too tall for the bar, a line too long by one letter, a line with no space, a right-to-left line, an emoji or a joined letter never split in a message; and in Chromium, with real ink: an overlong line, a right-to-left line, a line of Chinese and a long Malay line.
- A missing name is said once a name was typed and taken out again, never on a first pass through the form; a line that does not fit is said when its field is left, and from then on follows the typing. Each problem is beside its field, described by it, and said once in a polite status line; none is told by colour alone.
- What is typed stays on the device and in the page: not stored, logged, or put in the page's address or title. The diagnostics hold only whether a name is given, the number of lines, and the three choices, and a test takes the bundle after typing and finds none of the typed text in it (wish VNG-1.1's own half).
- Every word is in `src/i18n/en-GB.ts` with its row in `src/i18n/sheet.ts`; Chinese and Malay drafts are written for a parent item to take into the register, and until it lands the new words show in English, by the register's own rule.
- `npm run a11y` declares the form's states: empty, filled, and with a line too long, each where it differs in each language and scheme, with journeys for labels, help, errors, the status and the choices by key and by pointer. The features the form changes in `project/a11y/coverage.json` are current. The owner's VoiceOver exception for 1.1.1 and 4.1.2 stands as ruled until the owner answers the open question below; the page stage follows the answer.
- No test deleted or skipped; `npm run check` green; the digest rules applied named at close (carbon, nielsen, wcag-2.2-aaa, house-conventions, jsdoc, app-opinion).

## Now

Updated: 2026-12-24

Next step: Stage 3 in three landings: `Choice` and `StatusLine` out of the language switcher, the page unchanged (built); the form's words and their register rows (built), a parent item then taking in their drafts, so no translated page shows the form in English; then the form, with its accessibility declarations (built on the lane as the recommended answer has them, and held there until the owner answers).

Open question: For the owner, before Stage 3 lands: the page gains its first text fields. Does the VoiceOver exception end for 4.1.2 now? Recommended: yes, with 4.1.2's journeys declared and first heard at the attended run before Phase 1 closes, and 1.1.1's exception kept until VNG-6's preview. Otherwise it stays for native text fields too, and the guard in `test/vo-journeys.test.ts` is changed to say so.

## Context and sources

- [The brief](../brief.md), its Direction and Open questions
- [The decisions](../decisions.md): PLAN-18's two entries of 2026-12-08, and this item's plan
- [VNG-7](VNG-7.md), whose settings notes give the baselines, the 12 px of clear ink and the measurements behind them
- [The wish list](../wish-list.md): PLAN-18.6, PLAN-18.8, PLAN-18.9, VNG-1.1 and VNG-11.4
- [The UI standards](../../UI-STANDARDS.md) and [the neutral pack](../../brands/neutral/README.md)

## Notes

- 2026-12-23 — Codex's blind draft (`gpt-6.3-astra`, max effort, read-only, from the same sources), its differences settled. It agreed on the required name, the closed-up rows, setting A's baselines for the neutral style, one style said and not offered, the fixed hold, the pattern without shared code and the stages. (a) A pasted line break: it would refuse the paste and say so; here it counts as a space, as browsers already make it in a one-line field, so nothing is lost and there is no new error. (b) A missing name: it would say so at the first leaving; here only once a name was typed and removed, so moving through an untouched form raises nothing. (c) A right-to-left line: it would end the line at the right bound; here it starts at the left with the others, so the block stays together. VNG-6's preview shows the owner. (d) Re-spacing: it would find the least squared movement, at fractions of a pixel; here a line moves only as far as its neighbours ask, on even pixels. (e) Too tall: it would name the fewest rows to remove; the plan named the last line drawn, which Codex's review showed can be the wrong field, so one row is named, by the rule above. (f) The neutral bar: it drew it the full width with the text from 192 to 3,648 px; here the bar stands inside the graphics-safe area, 192 to 3,648 px, its text one em in, 320 to 3,520 px. (g) Size and output: it proposed Carbon's Select; here the switcher's buttons, both options in view, the owner's pattern of 2026-12-04 and 2026-12-08. (h) Its keys for the typed rows end in "label", so the shared `redact()` covers them; here the diagnostics are never given the rows at all, and the shared half of VNG-1.1 stays a parent's. (i) The VoiceOver exception: it would have it re-ruled before the form lands; adopted, as the owner's question above. (j) White space inside a row: it would keep it as typed; here a run is one space. (k) A letter no font can draw: it would refuse it; left out of the plan at first, adopted on Codex's review. (l) Its stages were six, here three.
