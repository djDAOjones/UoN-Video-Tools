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

`npm run check` is this folder's gate: types, lint, unit tests, the media
check and a production build written outside the checkout and checked.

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

## The media: placeholders in the repository, the real files on disk

The project has leave to use its illustrations, its partners' logos and its
music in its videos. This repository has no leave to publish them, so it does
not hold them (the owner's word, 2026-12-08).

| Folder | In git | What it holds |
| --- | --- | --- |
| `public/media/` | yes | a placeholder at every path the tool loads, drawn by `scripts/media-placeholders.mjs`, and the card's two open-licensed faces |
| `private-media/` | no, git-ignored | the organisations' own files at the same paths: `illustrations/`, `thumbs/`, `logos/`, `music/` |

The swap is automatic, and whole or not at all. Where `private-media/` is on
the disk with all 34 of its files, `npm run dev` serves them in place of the
placeholders and `npm run build` copies them over the built `media/` once the
build has succeeded; where the folder is not there, as on GitHub, the
placeholders stand and the page says so. A folder that lacks a file stops
either command with the files to put right. `RE_SCHOOLS_MEDIA=placeholder`
before either command gives the placeholders on a disk that has the folder,
and a run on GitHub always gets them.

This folder holds the organisations' files, in `private-media/` and, after a
build made with them, in `dist/`. So every server of this tool, `npm run dev`
and `npm run preview`, is for this machine only and refuses to start on any
other host (`--host`); the dev server reads only those 34 files and refuses
any address that names `private-media` or the build folder.

Three checks in the gate keep the organisations' files out of GitHub:

- `scripts/media-manifest.json` pins every file `public/` may hold by the
  SHA-256 of the whole file: the 34 placeholders, pinned by
  `node scripts/media.mjs placeholders` from the bytes it draws, the two
  faces and their licence, and the one asset the source imports, the
  University's logo in `shared/brand/uon/`. It also keeps the private set's
  fingerprints, the name git would give each file: hashes only, written by
  `node scripts/media.mjs fingerprint` where the set is, so the
  check knows an organisation's file wherever it turns up, even moved out of
  its folder or on a disk that never had it. A file replaced in the set keeps
  its fingerprint there as retired, so run that command after any change to
  the set.
- `npm run check:media` fails where `public/` holds any other file, a changed
  one or a link; where a placeholder is no longer what the script draws;
  where the rest of this folder holds any file that is not one of its
  source's kinds (code, styles, markup, settings, prose), whatever its
  format; where `private-media/` is
  tracked or not ignored; and where any file staged, or in a commit that is on
  no remote yet, is a file of the private set anywhere in the repository, or
  is a file of this folder that is neither source nor pinned. Git must answer, or the check
  fails (`--files-only` for a copy that is no checkout). Run it with the commit staged
  and again before a push; a commit that fails it is taken out of the history
  before pushing, not followed by one that removes the file.
- `npm run check:build` builds as GitHub does and fails where the build holds
  any file but the page, its scripts and styles, the pinned media and the
  pinned import, or any file Vite did not write, with the bytes it wrote, by
  the record the build keeps beside its folder (`dist.build-record.json`), or
  carries media inline; the build itself stops on any file
  the source imports as an asset (`?url`, `?raw`, `?inline`, or any file that
  is not code), for the page or the worker, that the manifest does not pin.

These stop a mistake: a file dropped in the wrong folder, staged, committed
or imported. They do not stop someone who sets out to get round them, by
re-encoding a picture as text in a source file, say.

`npm run build` runs the media check before it builds and holds the whole
finished build to the manifest, as the gate does, before it says which media
the build has or puts the private set in; the page carries a mark of which
media it was built for, and the set is put in only where that agrees; a build cut short while the set was
being put in is named by the next check, with what to delete.

A build made with `private-media/` holds the organisations' files: it is for
the project's team, never a public host. Where it is hosted is the owner's
decision, not the repository's. The Pages preview carries the tool with its
placeholders (`/re-schools/`), built on GitHub, where no private folder is,
and checked before the upload with `node scripts/media.mjs check <dir>
<buildDir>`: every file held to the manifest and to the build's record of
what Vite wrote, and the page's own mark saying it was built for the
placeholders. `scripts/media.mjs` is the one script of these to run; the
others only do what it asks.

### The Xerte package

Xerte is the tool's primary home (UVT-18). From a clean checkout with
`private-media/` whole:

```bash
npm run package:xerte
```

It builds `dist-xerte/` with `vite build --mode xerte` (`npm run
build:xerte`), as the Finisher builds its own: relocatable (`base: './'`)
and flat, every file beside `index.html`, each media file under its path
with `-` for `/` (`media-thumbs-ill-01.png`), which the page reads. The
build keeps its placeholders; the zip alone gets the organisations' files
in their place, after the same checks as `npm run build`'s, adapted to the
flat names. A `README-HOSTING.txt` goes beside them, and the zip is written
to the root's `release/`, named for the build id. It refuses a dirty tree,
a missing or incomplete `private-media/`, and any folder. The zip holds the
organisations' media: it is for the owner's upload to Xerte by hand, never
for git, GitHub or Pages. `npm run check:build` checks the flat build too,
with placeholders.

**On hold since 2026-12-23.** Upload no zip made before the new music is
in (UVT-23): each carries "Kindred Discovery", whose licence does not
cover making new videos. The upload also waits on the owner's choice of
how the organisations' media is kept from a public address, as Xerte has
no sign-in (wish UVT-18.1), and until the owner signs the accessibility
exception for Xerte or UVT-13 closes (wish UVT-18.2). `README-HOSTING.txt`
still calls the music and sign-in open; UVT-18 brings it up to date
before the next zip.

### What goes in `private-media/`, and where it came from

| Files | Source | Note |
| --- | --- | --- |
| `illustrations/`, `thumbs/` | the project's own illustration files (`Source Illustration/Illustrations/*.ai`), rendered to PNG with their captions cropped | commissioned for the project |
| `logos/project.png` | the project's logo (`Source Illustration/Logo/Introducing religion and worldviews logo.ai`) | the project's |
| `logos/aston.png` | `Source Graphics/AU_Birmingham_logo_Purple_RGB.png`, as supplied to the project | Aston University's mark |
| `logos/birmingham.svg` | <https://www.birmingham.ac.uk/Images/logos/uob/uob-uk-logo-light.svg>, fetched 2026-12-08 | University of Birmingham's mark; the project's own copy is an EPS this machine could not convert |
| `logos/culham-st-gabriels.png` | <https://www.cstg.org.uk/wp-content/uploads/sites/4/2024/05/Culham-St-Gabriels-logo-new-2024.png>, fetched 2026-12-08 | Culham St Gabriel's Trust's 2024 mark, 998 px wide; a vector from the Trust would be better (wish UVT-12.8) |
| `music/` | the project's two stings, Audio Network "Kindred Discovery" (`Source Audio and Music/`) | licensed to the project; the licence does not cover making new videos, so both are to be replaced (UVT-23) |

### What is in `public/media/`

| Files | Source | Note |
| --- | --- | --- |
| `illustrations/`, `thumbs/`, `logos/`, `music/` | drawn and synthesised by `scripts/media-placeholders.mjs` | this repository's own; shapes, numbers, names in plain letters and a chime, standing in for the files above |
| `fonts/` | Source Sans 3 Light and Regular from <https://github.com/adobe-fonts/source-sans>, release branch | SIL Open Font License 1.1, `fonts/OFL.md`; stands in for Myriad Pro |

The University's own logo is `shared/brand/uon/assets/logo.svg`.
