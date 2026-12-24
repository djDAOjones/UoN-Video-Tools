# UoN Video Finisher

A browser-based tool that helps University of Nottingham staff, and
students, finish a recorded video: closing graphics, consistent audio
levels, and a correctly encoded MP4 — with no software to install and **no
media leaving the user's device**.

It is built as two editions from one source (VH-129): **UoN Staff Video
Finisher**, with every closing and an optional staff title card, and **UoN
Student Video Finisher**, for coursework submissions and other student videos,
whose closing graphics, when a video has them, are always marked "Internal use
only", never the official closing.
[`DEV-INFRASTRUCTURE.md`](DEV-INFRASTRUCTURE.md) → "Editions" says how.

It is one of the [UoN Video Tools](../README.md): this folder, `finisher/`,
in the repository `djDAOjones/UoN-Video-Tools`, beside Video Name Graphics
(`../name-graphics/`) and the code they share (`../shared/`).

## Status

**Live as an unadvertised pilot** at
<https://djdaojones.github.io/UoN-Video-Tools/finisher/> (the staff edition)
and <https://djdaojones.github.io/UoN-Video-Tools/finisher-student/> (the
student edition), built from `main` on every push. The public home is Xerte
(VH-14), each edition uploaded to its own page: the staff edition's at
<https://xerte.nottingham.ac.uk/play_56624>, the student edition's at
<https://xerte.nottingham.ac.uk/play_57300> since the owner remade its
Xerte project on 2026-12-04. 0.4.0 (VH-253) was the first release that
holds the two editions, a zip for each; 0.4.1 (VH-254) carries the student
edition's new address; 0.4.2 (VH-256) rescues a finished video a little
over the peak ceiling (VH-255); 0.4.3 (VH-258), on both Xerte pages since 2026-12-12,
lets Other video open with a plain title card (VH-257). The MVP
shipped 2026-08-25: a real recording goes in and a branded, correctly-levelled
MP4 comes out, entirely on the user's device.

What it does NOT yet do is in [`project/backlog.md`](project/backlog.md).
Three things are worth knowing before using it in anger:

- **Firefox cannot make the audio, and is refused.** It has an `AudioEncoder`
  and rejects `mp4a.40.2` at every bitrate and channel count, so a video with
  sound is blocked before the job starts, with a message naming a browser that
  works. Silent sources still run there. Decided 2026-08-27: Firefox users are
  told to switch rather than served a different format — spec §6.1 says MP4,
  and a WebM/Opus path for them is iceboxed behind D11 (VH-49).
- **Opening sequences are withdrawn**, because no approved asset exists (VH-33).
- **Every closing animation is available in both editions** — a clean cut,
  or a fade or slide over the picture or over a freeze frame, in blue or
  white, or none. Only the staff edition can end on the official closing. The two
  compositing modes were withdrawn in August for being wrong in Firefox; VH-44
  fixed that by detecting the engine's behaviour rather than its name, VH-46b
  put them back on 2026-08-27, and VH-90 made the choice three controls —
  type, onset, colour — on 2026-09-30.

## Help and feedback

The page's footer groups its routes by need (VH-182); every address is in
[`src/config/feedback.ts`](src/config/feedback.ts). Each edition shows only
its own (VH-129):

- **Help:** the staff edition, the Creators team on Teams
  (`CREATORS_TEAM_URL`); the student edition, University Self Service,
  <https://selfservice.nottingham.ac.uk> (`SELF_SERVICE_URL`).
- **A problem:** the Report a problem button prepares an email, with details
  that help find the fault, to the learning content team
  (`FEEDBACK_ADDRESS`), its subject naming the edition; the user sends it
  from their own email app.
- **An opinion:** the edition's own feedback form (`FEEDBACK_FORM_URLS`).
- **Students:** the staff edition also links to the student edition's page
  (`STUDENT_EDITION_URL`).

## Quick start

```bash
(cd .. && npm install) && npm run dev
```

The install is the repository root's, one for every tool. Then open <http://localhost:5173>. Readiness is a page that mounts and a
`boot` line in the console — not merely a running process.

| Command | Does |
| --- | --- |
| `npm run dev` | Dev server at <http://localhost:5173> |
| `npm run build` | The staff edition's static output to `dist/` |
| `npm run build:student` | The student edition's static output to `dist-student/` |
| `npm run package:xerte` | The staff edition's Xerte zip; `-- --edition student` the student's |
| `npm run check` | The one quality gate — types, lint, tests, build, docs; at the root, every tool's |
| `npm test` | Test suite, including the EBU Tech 3341 meter validation |

Full detail: [`DEV-INFRASTRUCTURE.md`](DEV-INFRASTRUCTURE.md).

## Documents

| Document | Purpose |
| --- | --- |
| [`docs/01-specification.md`](docs/01-specification.md) | The specification. **Start here.** Authoritative. |
| [`docs/02-technical-rationale.md`](docs/02-technical-rationale.md) | Why each decision was made, with evidence. Read before re-opening one. |
| [`docs/03-open-decisions.md`](docs/03-open-decisions.md) | What still needs a human decision (D1–D13). |
| [`docs/00-original-brief.md`](docs/00-original-brief.md) | The original brief, verbatim. Historical record. |

## How it works

The app runs entirely in the browser using the **WebCodecs API**, which
gives access to the browser's own hardware-accelerated video encoders.
Nothing is uploaded, and no server-side processing exists.

This choice is deliberate and load-bearing — it is what makes long files
possible, keeps the University clear of codec licensing obligations, and
allows deployment as plain static files. See
[`docs/02-technical-rationale.md`](docs/02-technical-rationale.md).

A job is two passes over the source. Pass 1 decodes audio only and
measures loudness; pass 2 decodes video and audio, conforms to constant
frame rate, applies the audio chain with the now-known gain, encodes, and
muxes to OPFS. Branding joins as a third lane at the muxer. The whole job
runs in one Web Worker; the main thread only renders UI.

## Key entry points

| Path | What |
| --- | --- |
| `src/main.ts` | App entry — mounts the shell, installs diagnostics |
| `src/adapters/job.worker.ts` | The job: both passes, progress, cancellation |
| [`../shared/core/audio/`](../shared/core/audio/) | The BS.1770-4 meter, gain solver and processing chain |
| [`src/adapters/audio-plan.ts`](src/adapters/audio-plan.ts) | Plans and applies the chain with the Finisher's [audio settings](src/config/audio.ts) |
| [`../shared/core/media/output-verification.ts`](../shared/core/media/output-verification.ts) | Checks the decoded file against the loudness and peak limits and calculates any rescue trim |
| `src/audio/` | The Finisher's warnings, two wrappers supplying its clipping level, and tests of its settings |
| `src/adapters/source-file.ts` | Opens and reads a file with the Finisher's formats and settings, through [`../shared/media/`](../shared/media/) |
| `src/adapters/pipeline.ts` | Decode → conform → encode → mux |
| `src/config/` | Every tuneable value in the project |
| `test/ebu3341/` | The meter's acceptance harness |

## Invariants — do not break these

1. **No media egress.** No fetch, upload, beacon or analytics call carries
   media, filenames, or media characteristics. Verifiable by network
   inspection.
2. **The source file is never modified.**
3. **Direct runtime dependencies:** `mediabunny` for the media pipeline; `react`,
   `react-dom` and `@carbon/react` for the interface (spec §3.1; the
   parent's UVT-7 under PLAN-11). Adding any other stops and asks.
4. **Nothing buffers the whole file.** Streaming throughout. `fastStart`
   is always set explicitly — unset lets Mediabunny choose `'in-memory'`,
   which buffers everything.
5. **Loudness is measured on source content only** — never on the
   concatenated timeline with branding included.
6. **The meter is validated against EBU Tech 3341** (±0.1 LU) before
   anything that consumes loudness data ships.
7. **Numbers live in `src/config/`** or a CSS token, nowhere else.
8. **Cancel leaves no partial file and no orphaned OPFS data.**

Full rules: [`AGENTS.md`](AGENTS.md), [`UI-STANDARDS.md`](UI-STANDARDS.md),
[`DEV-INFRASTRUCTURE.md`](DEV-INFRASTRUCTURE.md).

## Gotchas

- **OPFS and the File System Access API need a secure context.**
  `localhost` counts; a LAN IP does not.
- **No COOP/COEP headers are needed, ever.** If something seems to want
  `SharedArrayBuffer`, the design is wrong (rationale §1.3).
- **WebCodecs cannot be mocked usefully.** A mocked encoder proves nothing
  about whether the real one accepts the config. Browser-only checks are
  verified by hand and recorded.
- **Mediabunny cannot even see subtitle tracks** — a subtitle-bearing MP4
  reads back as zero tracks. It writes them fine. Detecting one needs our
  own `hdlr` scan. See
  [`engineering.md`](project/engineering.md) → "Known
  constraints in the dependency".
- **This repo lives on OneDrive, and that has already bitten.** Files-On-Demand
  dehydrates `node_modules`, after which every read is a network fetch. The
  symptom is `tsc` hanging or ESLint failing with
  `ETIMEDOUT: connection timed out, read` — neither of which looks like a
  storage problem. `npm ci` at the repository's root rewrites the files
  locally and fixes it in seconds. Cloud sync can also revert tracked files
  mid-session. The repository's folder is marked "always keep on this
  device"; `.gitignore` has no effect, because OneDrive does not read it.

## Licence and trademarks

The code in this repository is MIT-licensed (`package.json`). That licence
does **not** extend to the University of Nottingham's name, its logo, or the
closing sequences in `public/branding/`: those remain the University's. They
are here because this is the University's tool, and the repository being
public gives nobody else a right to reuse them. Fonts keep their own licences
— see
[`../shared/brand/README.md`](../shared/brand/README.md).

## Project management

This tool is managed with pm-skills 5.0.3, its own ledger in
[`project/`](project/), IDs `VH-n`: the backlog, decisions, trajectory and
item files. The repository's root and each other tool keep their own.
[`pm_skills/`](pm_skills/) is the earlier PM Skills (v4.9.2) record, kept
for history; do not update it. Current state and the next tasks are in
[`NEXT_STEPS.md`](NEXT_STEPS.md).

## AI project context

- Open a chat on this folder, not on the repository's root, to work on the
  Finisher; one writer per checkout, so a second chat at the same time needs
  its own clone or worktree.
- Codex loads [`AGENTS.md`](AGENTS.md) automatically. It contains the shared
  standing instructions: the twelve-rule contract for working on the ledger.
- Claude Desktop Code loads [`CLAUDE.md`](CLAUDE.md), a small adapter that
  imports the same `AGENTS.md` rather than maintaining a duplicate.
- Durable project knowledge belongs in the version-controlled files named by
  `AGENTS.md`. Tool-maintained memories are local recall aids, not the shared
  project record. Personal Claude instructions belong in the ignored
  `CLAUDE.local.md`.
