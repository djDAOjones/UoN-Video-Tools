# VNG-6 — The first neutral style drawn and saved as video and as PNG

## Intent

The form holds a name, its lines and the choices, and the page still says
it cannot make a graphic. This item draws the neutral style, Dark bar,
shows it as the person types, and saves it as transparent video or as a
still PNG, so the tool does for the first time what it promises. The UoN
style (VNG-7) is then a second set of numbers on the same path.

## Acceptance criteria

- One drawing. The page draws the fitted rows once, on a canvas, from the core's data (`src/core/graphic-drawing.ts`); the preview, the PNG and every frame of the video are that drawing, so no second machine or worker chooses a different typeface. Nothing is made while the form has a problem.
- Dark bar: the bar at (192, 1476), 3,456 × 576 px of 3840 × 2160, `#161616` at 95%, opaque white words over it, on a clear ground; at 1920 × 1080 every length is half. Held, its words read at 7:1 or better over a white picture and a black one, blended in sRGB values and in linear light.
- Motion: the whole graphic fades as one, eased, in over 2.00 s, held 6.00 s, out over 1.92 s, whatever the number of lines; 249 frames at 25 a second, the first and the last clear.
- The video is VNG-3's: VP9 in WebM by mediabunny's `CanvasSource`, `QUALITY_HIGH`, `alpha: 'keep'`. The still is the held frame as PNG by `convertToBlob`. Both at both sizes.
- Encoding is in a worker, one for each job. It is sent the drawing as a transferred bitmap, the size, the timing and the output, and never the words; it answers with progress, the finished file or a failure's code from a closed list. Cancelling ends the worker; a late answer from an old job is ignored. The workers' TypeScript project joins the typecheck with it (wish VNG-14.5).
- The saved file's name says what it is and its size, never the person's name: `name-graphic-4k.webm`, `name-graphic-hd.png`. Nothing typed is stored, logged, sent, or in the diagnostics.
- The page: the preview beside the form's steps, with a text alternative that says the style and reads the words in order; one primary action, to make the graphic. Pressed while the form has problems, it makes nothing and moves focus to a summary of every one, each a link to its field (the app opinion's forms line). Progress, cancelling, the finished file to save, and a failure that says what to do next are shown and announced politely: the start, a few milestones and the outcome, never every percent, with a control to turn the milestones off (UI-STANDARDS, System status). Changing the form puts a finished file away. "This preview cannot make a graphic yet." goes.
- Where the browser cannot make the video, the page says so and offers the PNG.
- Proved in the gate, in Chromium: all four files made by the built page are decoded; their size, codec, frame count and length are right, the ground is clear, the held bar's alpha is 242 of 255 and the words' 255, and a frame halfway through each fade reads half of both, within VNG-3's tolerances and by its decoder rule; and the held frame's words read at 7:1 or better by the colours and alpha decoded, a check of its own, since a bar at the tolerance's edge would not. Cancelling, a stale answer, a failure and a graphic changed after it was made are each tried.
- Proved by a person, recorded as a person's: the four files over footage in Clipchamp.
- `npm run a11y` declares the new states and journeys, the canvas and the downloads; 1.1.1 gains its VoiceOver journeys, the preview being the page's first graphic, by the owner's answer on the exception.
- Every word has its register row and its drafts before the page shows it. The architecture record and its text alternative are current. No test deleted or skipped; `npm run check` green.

## Now

Updated: 2026-12-24

Next step: Codex's review of the page, then its landing once the drafts of its 21 words are in the register (wish VNG-6.1); then the close.

Open question: For the owner, not blocking, answered best on the preview: is Dark bar right as it stands, near-black at 95% with the 2023 template's timing whatever the number of lines? Recommended: yes, with no control for the time (wish PLAN-18.9).

## Context and sources

- [The brief](../brief.md), its Direction and Open questions
- [VNG-3](VNG-3.md), the output's format and how a file is checked
- [VNG-5](VNG-5.md), the form and the fit
- [VNG-7](VNG-7.md), the template's readings
- [The wish list](../wish-list.md): VNG-14.5, VNG-15.6, PLAN-18.4, PLAN-18.8 and PLAN-18.9
- [RE in Schools' job](../../../re-schools/src/ui/use-render-job.ts), the worker's precedent

## Notes

- 2026-12-24 — Stages, each landing alone: (1) this plan, with the style's colours and timing and the drawing and motion as data in the core; (2) the drawing on a canvas; (3) the encoder worker, its messages and the file checks; (4) the words and their register rows; (5) the page; (6) the close.
- 2026-12-24 — Codex's blind draft (`gpt-6.3-astra`, max effort, read-only, from the same sources). It was read before this plan was written down, so the two are not independent, and it gave this plan its first point: the words drawn once on the page and sent to the worker as pixels, where this session had meant to send the rows and draw them there. Taken as it had them: the geometry VNG-5 set, `#161616` at 95%, the eased fade of the whole, 249 frames, the fixed file names, a worker for each job ended to cancel it, the PNG offered where video cannot be made. Its progress milestones with a control to turn them off, and its focus on a summary of errors, were first left out here; its review showed both are signed standards, and that an untouched name's problem is not yet said at its field, so both are in. Settled otherwise: "2160p" in file names is "4k", and "1080p" "hd", the form's own words.
- 2026-12-24 — Codex's review of stage 1 (`7754d62b`): BLOCK on those two points of the plan, the drawing and timing found right. Both met. Taken from its other points: the contrast check of the decoded colours, and tests of the fade's curve away from its middle and of a right-to-left row. Changed by this session as well: the drawing keeps the native frame's lengths and the canvas scales the whole for the smaller size, since a device may space type set smaller differently; on this machine the two measured alike in Chromium, WebKit and Firefox.
- 2026-12-24 — Stages 2 and 3 tried together in Chromium, by a script not kept: a name, an English line, an Arabic one and a Chinese one, drawn on the page and made into all four files by the worker, each decoded back in software. The videos: VP9, 249 packets, 9.96 s, the ground clear to 1 of 255, the held bar's alpha 242 at 3840 × 2160 and 241 at 1920 × 1080, and 121 or 122 halfway through each fade, where 121 is meant; the last frame clear. The stills: the bar 242, the ground 0. On the machine used, the 3840 × 2160 video took 5.1 s and is 1.75 MB, the 1920 × 1080 one 1.3 s and 0.57 MB. The gate's own checks of the built page's files are still to write.
- 2026-12-24 — Stages 2 and 3 land as one, the canvas drawing, the worker and `makeFile`, which joins them, as the dead-code check takes no worker that nothing starts. The four files made again through `makeFile` in Chromium read as in the trial above. A failure's cause reaches the page as an error's name alone, for the log.
- 2026-12-24 — Stage 5, the page, on the lane: the preview, the button that makes, cancels and saves in turn, the progress with a box to quiet it, the summary a refused press moves focus to, and the four files read back in `check:build` on both packs' builds. "This preview cannot make a graphic yet." is gone, its row with it. By eye in both schemes, at 1100 and 390 px wide. Still a person's: the four files over footage in Clipchamp, and the owner's answer on Dark bar.
- 2026-12-24 — A second reader's findings on the form (Codex, over `e331089a`), put right with stage 5, the form's landing not held for them: a direction mark pasted into a row no longer turns the words of its error round; the end that does not fit is found past a run of characters drawn as nothing, and thousands of them pasted no longer stall the form; the blank Braille pattern counts as nothing to see (wish VNG-5.2); a letter inside an isolate no longer sets a row's direction. The form's journeys now also refuse a word said while typing, a problem said twice, text changed by a change of language, an error cut off in its box, and a choice made by focus alone.
- 2026-12-24 — Codex's review of the page (`6b776f43`): BLOCK on seven points, all met. On the page: a failure's advice goes when the graphic it was for changes; a file made ready takes focus only where its button still had it; the summary lists every problem, two at one field among them; and a pasted word of any length wraps there. In the checks: a file's words are read through both fades and for their own colour, the frame is read clear on every side of the bar, its container is named, and VNG-3's decoder rule and whole-number range are kept; and the two VoiceOver journeys must hear the words typed and the problem to put right.
