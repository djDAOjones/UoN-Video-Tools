# UVT-26 — RE in Schools and the lobbies on the page kit

## Intent

The page kit in `shared/` (UVT-25) holds the page's frame, theme, base
styles, notices and controls. RE in Schools and the lobbies still run
their own copies of them. This item moves both onto the kit and deletes
their copies, so a mend to the page is made once.

Six stages, each landing alone, each deleting what it replaces:

1. the lobbies: the kit's base, frame, choice, language, notice and
   Chinese-passage styles, compiled into each page ahead of the lobbies'
   own. Styles only: the page is static, run by its own script, which no
   part of the kit gives the hooks it needs;
2. RE in Schools' theme, buttons, base and frame styles;
3. its frame, status line and question;
4. its notices, alone, since the kit's makes no sound: what Carbon's
   announced is said by the page's one status line;
5. its steps, text fields and groups of fields;
6. its checkbox, progress bar, text area and select, each once its part
   (UVT-38, UVT-39, UVT-40) is in the green stack.

## Acceptance criteria

- The styles and parts the kit has are the kit's in both; the copies are deleted in the stage that switches them.
- Each page is drawn as before, or the difference is the kit's look and is named here, with pictures before and after.
- No accessibility test is deleted, skipped or weakened: RE in Schools keeps its 305 and the root's gate its own, at AAA.
- RE in Schools' reviewed snapshots are reviewed again, and changed only where a notice is.
- What RE in Schools' page announces today it still announces.
- No new dependency; nothing in `shared/`, a package file or a workflow changes.

## Now

Updated: 2026-12-24

Next step: None. All six stages are done; what is the page kit's own to mend is in the wish list, UVT-26.1 to UVT-26.3.

Open question: None.

## Context and sources

- [PLAN-20, PLAN-25 and the owner's yes to this move](../decisions.md)
- [The page kit and its notes for this item](UVT-25.md)
- [The kit's page styles](../../shared/styles/page.scss)
- [The lobbies' own styles](../../lobby/lobby.css)
- [RE in Schools' page](../../re-schools/src/ui/App.tsx)

## Notes

- 2026-12-24 — Opened on the owner's word that RE in Schools may take the shared look before his accessibility run. Until UVT-28 the University's tokens name the logo's height, clear space and inset `--uon-logo-`, and the kit `--brand-logo-`: three lines in the lobbies' styles join them (PLAN-25.4).
- 2026-12-24 — Stage 1. `lobby/kit.scss` names the mixins the lobbies take; the build compiles it ahead of `lobby.css`, which keeps the skip link, the focus outline, the tiles, the sharing panel, the button and the footer. Three boxes of the lobbies' own keep `content-box`, since the kit makes every box `border-box` and they would have shrunk. The three pages were pictured before and after in three languages, at 1280, 700, 375 and 320 px, light and dark: all 72 pairs in ordinary colours are the same to the pixel, and the 72 with colours forced differ only at the current language button. The kit's look shows in five places: a language button held down takes the other's look; with colours forced the current one takes the system's chosen colours; the focused one's ring of blue ends level with its outline, 2 px sooner, so the outline touches its neighbours; a button is never under 46 px wide; and after the skip link the content's outline is drawn inside it, so its sides are never cut off by the window's. A title too long for its line may also now break inside a word, which only a very large text size on a phone brings about. The list of pairs and the pictures of the places that differ are in the sprint's lane folder, under UVT-26/pictures, outside the repository.
- 2026-12-24 — The kit's `choice` paints itself where colours are forced, and leaves the focus outline there to the kit's Carbon theme. A page without that theme shows no focus on it, white on white, unless it sets the outline itself: seen in the pictures and found by Codex, mended in `lobby.css` and held by the build's test.
- 2026-12-24 — Stage 2. RE in Schools' `theme.scss` takes the kit's Carbon theme and buttons and its base and frame styles; its own token map, focus, skip link, motion and band rules are deleted. It keeps its notices' grounds until stage 4, and its own sizes. All 20 states the accessibility run holds were pictured before and after, at 1280 and 320 px and with colours forced, and every element's box and colours compared. The kit's look shows here: a 1 px rule on each band's inner edge; a locked button's or drop zone's words, ground and edge in the brand's own colours, where Carbon's greys were, its words at 7:1 and a locked button's edge dashed; the space under the page's opening words 4 px less; a button never wider than its column, so at 320 px the question's second one wraps to two lines where it ran 14 px past the column, into the box's padding; and after the skip link the content's outline drawn inside it. Carbon draws a locked drop zone's edge in a locked button's fill, which the kit's theme makes the ground's own colour, so `app.css` gives it the locked button's edge.
- 2026-12-24 — Stage 3. RE in Schools' frame, status line and question are the kit's parts; its own question, the ref and the effect that moved focus to it, and the styles of the three are deleted. The words are the same, the reviewed snapshots unchanged. A second question asked in the first one's place, as when another recording is dropped, still takes focus: each has its own turn, its `key`. The kit's look shows only in the question: its stripe 1 px wider, its ground the second layer's, its box at most 640 px wide where it was 768, and 32 px less space between its parts in all. The shared parts' own tests now run in this tool's unit run too, as its shared core's do.
- 2026-12-24 — Stage 4. RE in Schools' six notices are the kit's; Carbon's notification styles, the four grounds and the warning mark's rule kept for them are deleted. The kit's makes no sound, so the page's one status line says each that follows something the user did: a recording that cannot be used, a video that could not be made, the finished video with its length and size, and that it was made before the latest changes. It says only what is new (`re-schools/src/core/spoken-line.ts`): a video finished already older than a change is said with its warning, and nothing already said is said again when a change is undone. The two there when the page opens, the placeholder pictures' and the unsupported browser's, are read in their place. The reviewed snapshots were reviewed again and changed only at a notice, the placeholder's in every state among them, and at the status line that now says a notice's words; the journey that finishes a video also checks what a change and its undoing say. The kit's look: no icon, the title and detail each a paragraph at the body size, a grey edge with the kind's colour in the stripe alone, in a step a box as wide as its words on the second layer's ground, and room under the first one, which touched the rule below it.
- 2026-12-24 — Stage 5. RE in Schools' five steps, its three one-line text fields and its two groups are the kit's; its step and group styles, its field heights and the function that named each field's description are deleted, since the kit's field names its own. The words and reviewed snapshots are unchanged. The kit's look, as the owner was told of it: each step a bordered panel on the layer's ground, its number quieter than its words; field labels and help at 14 px and typed text at 16, 2 px larger each; and the title and subtitle no wider than a line of text, 448 px where they were 768. The subtitle keeps Carbon's own field until UVT-40, on the ground the kit's fields take. Two things stay the page's own: 8 px under a group's name, where the kit leaves none and a picker tile's focus outline would run into it, and a checkbox no wider than its words, since a panel stretches what is in it. The panel's narrower room showed, at large text sizes in narrow windows, every least width and fixed height left on the page; Codex found six and a sweep of six states at ten pairs of window and text size, before and after, found the rest. Mended in `app.css`: the subtitle's problem, the drop zone and the progress bar's words are as high as they need; the trim fields, the subtitle and the picker's tiles are never wider than their panel; and where the player is under 13rem wide its two times go above its track, which they had left no width. At 320 px and twice the text size together two things of the kit's still do not fit: the question's buttons run past its box, inside the window, and the hidden status line makes the page 356 px wide, as it did before.
- 2026-12-24 — Stage 6, the last. RE in Schools' nine checkboxes, its subtitle and its progress bar are the kit's; Carbon's styles for the bar, the page's own over all three and the rule that hid the second voice of Carbon's bar are deleted. It has no select: its illustrations stay the buttons the owner chose. The kit's look: a checkbox's words and its help at 16 px, 2 and 4 px larger, the help under the words, not the box; the subtitle's words 2 px larger each, its box 12 px higher; and the bar 448 px wide where it was 768, what is not done yet the ground inside an edge. The page keeps one rule: a checkbox's row is no wider than its words, so a press beside them ticks nothing. No word the page shows has changed. Carbon's text area read out what was wrong with a subtitle as it was typed and the kit's makes no sound, so the page's status line says it, when it is new; Codex found the loss, and the journey that listens to the line now holds it. The reviewed snapshots were reviewed again and changed in three places that are not a notice, beyond what the criterion above names: the help under Announce progress and the bar's name and share, the same words now paragraphs of their own, and the subtitle's empty alert, gone with Carbon's hidden counter. The check that a cancelled video's bar is gone looked for a role the browser's own `<progress>` does not carry, so it would have passed with the bar still there; it looks for both now, as UVT-39 warned.
