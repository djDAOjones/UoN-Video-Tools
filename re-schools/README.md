# RE in Schools Video Tool

A browser tool for the Theology research project *Introducing Religion and
Worldviews* (RE in Schools). It finishes one interview recording:

1. choose the graded export, with its finished sound;
2. keep the part wanted, by a start and an end;
3. open it with the project's title card: an illustration, the project's
   logo, a title and a subtitle, with the music sting under it;
4. close it with the logos chosen: the project's, each partner's, then the
   University of Nottingham's on its own card;
5. create the video, an H.264 and AAC MP4 at the recording's own size and
   frame rate, and save it.

Everything runs in the browser, in Chrome or Edge on a computer. The recording
is never uploaded.

## Running it

From this folder, with the repository's one install in place (`npm ci` at the
repository's root):

```bash
npm run dev
```

Then open <http://localhost:5175/>. `npm run build` writes the static site to
`dist/`, which any web server can serve from any folder
(`BASE_PATH=./ npm run build` for a folder whose address is not known).

`npm run check` is this folder's gate: types, lint, unit tests and a
production build written outside the checkout.

## How it is built

| Folder | What it holds |
| --- | --- |
| `src/config/` | every number: the card's geometry, the timings, the encoder's settings, the list of media |
| `src/core/` | pure logic with tests: fitting the card's text, the video's timeline, the trim, mixing and checking the sound, reading the music |
| `src/render/` | drawing the cards on a canvas; the page's previews and the finished frames share it |
| `src/workers/` | the render worker: Mediabunny and WebCodecs decode the recording, draw each frame, mix the sound and write the MP4 |
| `src/media/` | the page’s media loader, the messages between page and worker, and each video’s own file in the browser’s private storage |
| `src/ui/` | the page, in Carbon React on the University's brand tokens from `shared/` |
| `public/media/` | the media the tool ships with (below) |

The title card's text never shrinks. A subtitle past two lines moves the
title, rule and subtitle up a line at a time; text past the card's room (five
lines in all) is refused, with how many characters to cut.

The recording's sound is passed through untouched but for a short fade at
each end: recordings arrive graded and loudness-finished. The music is laid at
about −20 LUFS under the cards. The picture is held back by the AAC encoder's
measured start-up delay (44 ms in Chrome on a Mac) so picture and sound stay
in step.

## The media, where it came from and whose it is

Nothing here is the University's to license onward. The repository is to be
private, and this folder is not published to the preview (PLAN-17, 2026-12-08).

| Files | Source | Note |
| --- | --- | --- |
| `illustrations/`, `thumbs/` | the project's own illustration files (`Source Illustration/Illustrations/*.ai`), rendered to PNG with their captions cropped | commissioned for the project |
| `logos/project.png` | the project's logo (`Source Illustration/Logo/Introducing religion and worldviews logo.ai`) | the project's |
| `logos/aston.png` | `Source Graphics/AU_Birmingham_logo_Purple_RGB.png`, as supplied to the project | Aston University's mark |
| `logos/birmingham.svg` | <https://www.birmingham.ac.uk/Images/logos/uob/uob-uk-logo-light.svg>, fetched 2026-12-08 | University of Birmingham's mark; the project's own copy is an EPS this machine could not convert |
| `logos/culham-st-gabriels.png` | <https://www.cstg.org.uk/wp-content/uploads/sites/4/2024/05/Culham-St-Gabriels-logo-new-2024.png>, fetched 2026-12-08 | Culham St Gabriel's Trust's 2024 mark, 998 px wide; a vector from the Trust would be better (wish UVT-12.8) |
| `fonts/` | Source Sans 3 Light and Regular from <https://github.com/adobe-fonts/source-sans>, release branch | SIL Open Font License 1.1, `fonts/OFL.md`; stands in for Myriad Pro |
| `music/` | the project's two stings, Audio Network "Kindred Discovery" (`Source Audio and Music/`) | licensed to the project; the licence's reach is to be confirmed before wider publication (wish UVT-12.9) |

The University's own logo is `shared/brand/uon-logo-white.svg`.
