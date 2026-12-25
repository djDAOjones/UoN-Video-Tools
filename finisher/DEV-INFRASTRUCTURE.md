# Dev Infrastructure

This file defines the permanent rules for how the project is built,
run, tested, versioned, and shipped. `AGENTS.md` references this file.
Read it before any task that involves the build system, dev server,
scripts, configuration, or deployment.

---

## Package management

**npm.** No pnpm, no yarn — one lockfile, no corepack setup step, and
nothing a maintainer on a managed University laptop has to install first.

**Direct runtime dependencies: four**, at the root's one install (spec §3.1; the
parent's UVT-7 under PLAN-11).

| Package | Version | Licence | Why |
| --- | --- | --- | --- |
| `mediabunny` | ^1.55.2 | MPL-2.0 | MP4 demux and mux. WebCodecs handles codecs but not containers. Zero runtime deps of its own. |
| `react` | 19.1.10 | MIT | The interface: its starter in VH-250, live in VH-251. |
| `react-dom` | 19.1.10 | MIT | Its renderer. |
| `@carbon/react` | 1.118.0 | Apache-2.0 | Its components. |

Adding any further direct runtime dependency **stops and asks** (the rules'
Always). Licence floor is MPL-2.0 or more permissive; no GPL component
ever ships, because avoiding that exposure is a reason this architecture
exists.

Dev dependencies are tooling, ship nothing to the user, and do not count
against that rule — but keep the set small and boring: `vite`, `vitest`,
`typescript`, `eslint` + `typescript-eslint`, `prettier`, `markdownlint-cli2`.

**One install, at the repository's root** (VH-226): its `package.json`
and committed lockfile hold every tool's dependencies, found here by
walking up; this folder has neither. `npm ci` there in CI, `npm install`
locally; a dependency change is the parent ledger's decision.

---

## Canonical scripts

| Script | Command | Purpose |
| --- | --- | --- |
| `dev` | `vite` | Dev server with HMR at <http://localhost:5173> |
| `build` | `tsc --noEmit && vite build` | The staff site to `dist/` |
| `build:xerte` | `npm run check:placeholders && tsc --noEmit && vite build --mode xerte` | The staff Xerte package in `dist/`: relocatable and flat. See **Deployment** → "Xerte package" |
| `build:student` | `build:xerte`'s, `--mode student` | The student site to `dist-student/` |
| `build:xerte-student` | `build:xerte`'s, `--mode xerte-student` | The student Xerte package in `dist-student/` |
| `package:xerte` | `node scripts/package-xerte.mjs` | The staff zip in `release/`; `-- --edition student`, the student's. Refuses a dirty tree |
| `preview` | `vite preview` | Serve `dist/` at <http://localhost:4173>; `-- --outDir dist-student`, the student's |
| `test` | `vitest run` | Full test suite, once |
| `test:watch` | `vitest` | Watch mode during development |
| `typecheck` | `tsc --noEmit` for core, app, tests, folder and accessibility tests, then project coverage and the JSDoc ratchet | Check the core first with ES libraries alone |
| `lint` | `eslint . --max-warnings 0` | Correctness lint, non-mutating |
| `boundaries` | `depcruise --config .dependency-cruiser.cjs src` | What each area of `src/` may import |
| `deadcode` | `knip` | Files, exports and dependencies nothing uses, from the entries `knip.json` names |
| `lint:fix` | `eslint . --fix` | Auto-fix. **Never** part of `check`. |
| `format` | `prettier --write .` | Auto-fix. **Never** part of `check`. |
| `docs:lint` | `markdownlint-cli2 "**/*.md" "#node_modules" "#pm_skills"` | Markdown lint |
| `docs:links` | `node check-links.mjs` | Internal Markdown link check |
| `check:placeholders` | `node scripts/check-placeholders.mjs` | Stray template markers, plus a report-only key-shape scan |
| `check:memory` | `node pm_skills/scaffold/check-memory.mjs` | Project-memory structure and budgets. Structural drift exits 1; budget overruns are advisory |
| `check` | see **Quality gate** below | The one gate |

Any script added here is added to this table in the same change. A script
that exists in `package.json` and not here is a defect.

---

## Dev server

**Canonical URL: <http://localhost:5173>** — Vite's default, and what the
runtime lifecycle below assumes.

Vite falls back to the next free port if 5173 is occupied (another project,
another session), and honours `PORT` when something upstream assigns one.
Read the port it prints rather than assuming. `strictPort` is deliberately
not set: failing to boot because a neighbour holds a port is a worse default
than moving, and nothing here depends on 5173 — there are no OAuth callbacks,
webhooks, or CORS origins to keep stable.

```bash
npm run dev
```

Serves `index.html` from the project root with the TypeScript entry at
`src/main.ts`, HMR on, and worker modules bundled automatically.

Two things to know:

- **No special response headers are needed.** No COOP, no COEP, no
  `SharedArrayBuffer`. That is a deliberate property of the WebCodecs
  architecture (rationale §1.3) and one of the reasons this app can be
  hosted as plain static files. If a change ever seems to need those
  headers, the change is wrong.
- **OPFS and the File System Access API need a secure context.**
  `localhost` counts as secure, so the dev server works. A LAN IP does
  not — test on `localhost`, or over HTTPS.

The built output is testable the same way via `npm run preview`; the
student's via `npm run preview -- --outDir dist-student`.

---

## Runtime lifecycle

### Boot

```bash
(cd .. && npm install) && npm run dev
```

**Readiness check — not just "a process started":**

```bash
curl -sf http://localhost:5173/ > /dev/null && echo "ready"
```

A launched Vite process that is serving a 500 is not ready. Check the
response, and then confirm in a browser that the page mounts and the
console shows the app's own boot log line (see **Maintainer diagnostics**).

### Reboot / recovery

```bash
npm run dev
```

Vite owns its own process; stopping it is `Ctrl-C` in its terminal. If a
stale process holds port 5173:

```bash
lsof -ti tcp:5173 | xargs -r kill
```

That command kills only what is listening on **this project's** port. It
does not pattern-match process names, and it never touches anything else.

### When the toolchain stalls on this filesystem

The repository sits on a OneDrive path. If `tsc` hangs, or ESLint fails with
`ETIMEDOUT: connection timed out, read`, the cause is almost certainly that
Files-On-Demand has dehydrated `node_modules` and reads are waiting on the
network — not anything in the code.

```bash
cd .. && rm -rf node_modules && npm ci
```

That rewrites every dependency locally and takes a few seconds. It is a
recovery, not a fix: the fix is the pin below.

`.git` dehydrates too, and `npm ci` cannot help there. While OneDrive is
running, reads merely wait; with sync **paused** they cannot complete at all,
and git fails with `fatal: mmap failed: Operation timed out` — `git add`,
`git show` and even `git status` once the index needs a tree. Resume OneDrive
(or mark the folder "Always keep on this device") before any git work.

The working copy is the OneDrive checkout of the repository,
`2_Projects/2026-08-24 UoN Video Tools`, `.git` at its root, pinned with
"Always keep on this device" and `core.fileMode` false (decisions,
2026-10-05; VH-226, 2026-11-26). Before git work, from the root on macOS,
check that nothing outside `node_modules` is cloud-only, and that no
conflict copy exists. Empty output means none; pause sync only after the
check passes:

```bash
find . -name node_modules -prune -o -flags +dataless -print
find . -name node_modules -prune -o \( -name '* [0-9].*' -o -name '*conflict*' \) -print
```

With `core.fileMode` false a move drops the executable bit: put `100755`
back from the old `git ls-tree` with `git update-index --chmod=+x`.

The pin stops dehydration, not sync itself: OneDrive can still revert a
tracked file mid-session or leave a conflict copy (a duplicate with the
computer's name added). A change no session made is reported to the owner,
never staged or committed — a session stages only its own item's lines
(AGENTS.md rule 3).

### Generated output — safe to delete

| Path | Regenerated by |
| --- | --- |
| `dist/`, `dist-student/` | the `build` scripts |
| `release/` | `npm run package:xerte` |
| `../node_modules/` | `npm ci` at the repository's root |
| `.vite/` cache | automatically |

### Never deleted by any script

`src/`, `docs/`, `pm_skills/`, `samples/`, and the root's lockfile. `samples/`
holds the maintainer's real recordings and is irreplaceable — no script
may write to it, move it, or remove it.

### In-browser state

The browser holds three kinds of the app's state: three remembered
choices in `localStorage` (the page's language, the video's language, and
the student edition's video type); the service worker's offline cache of
the build's files and its edition's branding masters; and the **OPFS
working store**, scratch space for jobs. The store is swept at app start
and cleaned when a job fails or is cancelled; a finished job's workspace
is kept while the page holds its result (see `project/engineering.md` →
"OPFS working-store checklist"). To clear them by hand, use the
browser's site-data controls — there is no script, because no Node process
can reach them.

### Environment

There is no `.env` and no environment workflow. The app has no secrets,
no API keys, and no backend. If that ever changes, this section changes
with it.

---

## Maintainer diagnostics

### The logger

One structured logger in `shared/core/logger.ts` at the repository's root (UVT-2). Never scattered
`console.log`.

```ts
log.info('pipeline', 'pass 1 complete', { integratedLufs, lra, truePeakDbtp })
```

Each record is `{ ts, level, scope, message, data }`. It writes to the
console **and** to a bounded in-memory ring buffer (last 500 records, so
a long job cannot grow it without limit). The buffer lives in both the
main thread and the worker; the worker's is drained across the boundary
when diagnostics are copied.

An error can quote what somebody typed, so the log keeps its kind alone:
`{ reason: errorKind(cause) }`, from `shared/core/error-kind.ts`, never its
message, its own name or a thrown string (VH-262).

Scopes match the module tree: `boot`, `inspect`, `capability`, `probe`,
`pipeline`, `audio`, `branding`, `opfs`, `ui`.

### Global capture

`shared/core/diagnostics.ts` installs, at boot and before anything else:

- `window.addEventListener('error', …)`
- `window.addEventListener('unhandledrejection', …)`
- the same pair inside the worker, forwarded to the main thread as an
  `error` message

An uncaught throw is logged, surfaced in the UI as a real error state,
and never swallowed.

### The copy-diagnostics bundle

Dev-only (`import.meta.env.DEV`), per `UI-STANDARDS.md` → "Diagnostics
affordance". Contains:

- `appVersion` and `buildId`
- recent log records from both threads
- uncaught errors, each by its kind
- capability report: browser, WebCodecs support, encode-config results,
  OPFS quota, device class
- the `SourceReport` **shape** and the `JobSpec`

### Redaction — specific to this app

The obvious secret here is not a token, it is **the user's media and
their filename.** The bundle must never carry:

- the filename, or any path
- any media bytes, frame data, or PCM
- OPFS file contents
- anything derived from the media that could identify it

Dimensions, duration, frame rate and codec strings are fine and are what
makes the bundle useful. The filename is not. `redact()` in
`diagnostics.ts` owns this, and it is tested.

---

## Quality gate

The gate also runs in CI before every deploy, from this folder
(`../.github/workflows/deploy-pages.yml`).
A GitHub-hosted runner is roughly 1.5x slower than a development machine, which
is why `testTimeout` is raised to 30 s in `vite.config.ts`: the audio chain
tests process 90-120 seconds of audio and three of them timed out against
vitest's 5 s default the first time the gate ran in CI. If a test starts
failing only in CI, check its duration before its assertions.

**Gate on a settled machine.** The 30 s bound covers CI's ~1.5x, and it cannot
cover contention — nothing sensible can. Measured here on 2026-08-26:
`chain.test.ts` took **540 s** and failed a test while three headless browsers
were encoding alongside it, against ~4 s idle. That is ~138x, so a timeout large
enough to survive it would take nine minutes to report a genuinely hung test.
The bound is the wrong lever for this and the operating rule is the right one:
do not run `npm run check` next to anything heavy — a browser fleet, an ffmpeg
batch, `scripts/run-in-engines.mjs`. A DSP test that fails after an unusually
long duration is reporting the machine, not the code; re-run it idle before
believing it. `npm test` prints the same instruction before its report.

```bash
npm run check
```

```bash
npm run check:placeholders && npm run typecheck && npm run lint && npm run boundaries && npm run deadcode && npm run test && npm run check:build && npm run docs:lint && npm run docs:links && npm run check:memory && node tools/check.mjs
```

**Non-mutating and CI-safe.** It reports; it never reformats or writes.
`lint:fix` and `format` are separate verbs and are never part of the
gate.

Since VH-76 the bundle step is `check:build`, which builds to a temporary
directory and removes it on every exit path: `build` would
overwrite the `dist/` it had just certified.

Runs, in order:

| Step | Catches |
| --- | --- |
| `typecheck` | Type errors, broken imports |
| `lint` | Unused/broken imports, dead code, floating promises |
| `boundaries` | An area of `src/` importing what its list leaves out (`.dependency-cruiser.cjs`) |
| `deadcode` | A file, export or dependency nothing uses (`knip.json`) |
| `test` | Unit suite — **including the EBU Tech 3341 harness**, and the readability check over every string the page can show (`test/readability.test.ts`, spec §9.2) |
| `check:build` | Anything that only breaks in a production bundle. Builds both editions' site and Xerte package to a temp directory, never `dist/`, and fails if a package contains a folder |
| `docs:lint` + `docs:links` | Broken Markdown and dead cross-references in `docs/` and project memory |
| `check:placeholders` | Stray `CUSTOMISE` / `[Project Name]` markers (the init Step 10 lint, folded in) |
| `check:memory` | Project-memory drift — shipped items left in the backlog, ticket-grammar violations, dangling `[detail]` links, stale file-map paths |

**The EBU Tech 3341 harness is inside `check`, deliberately.** It is the
project's headline acceptance criterion, and a change that silently
breaks meter accuracy must fail the gate rather than be discovered by
ear. The meter is in `../shared/core/audio/` (VH-250 step 4); the harness
reaches its true-peak detector and analyser through the Finisher's two
wrappers in `src/audio/`, which add the clipping level.

**Deliberately omitted:** anything needing a real browser — WebCodecs
encode/decode, OPFS, the File System Access API, and the full pipeline
end-to-end. Those cannot run in Node and are verified manually in a
browser, with the check recorded in the task's verification notes. This
is the "two layers" rule in `AGENTS.md` → Testing: the automated net
never replaces the manual gate.

**Formatting is not in the gate.** Prettier runs on save. A formatting
difference is never a build failure.

Green `check` is the precondition for calling a task done. A failure is
signal: fix the cause, or record why the rule is wrong and change it.
Never `|| true` a step.

---

## Security baseline

This project's threat model is unusual and worth stating plainly: **there
are no credentials to leak, and the sensitive asset is the user's own
media.**

- **No secrets, no `.env`, no API keys, no backend.** Nothing to rotate,
  because nothing exists. If that changes, this section changes first.
- **`.gitignore` discipline.** `samples/`, `*.mov`, `*.mkv`, `dist/`,
  `node_modules/`, and `.env*` are ignored. `samples/` matters most —
  real recordings of University staff must never reach a public remote.
  Verify before any first push to a new remote.
- **The secret-shaped scan** in `check:placeholders` also greps for
  key-shaped strings (long base64/hex runs, `sk-`, `ghp_`, AWS-style
  ids). Report-only. It exists to catch a pasted credential, not to
  gate.
- **No media egress** is the security property that actually matters
  here, and it is enforced as a product invariant, not a config: no
  fetch, upload, beacon, or analytics call may carry media, filenames,
  or media characteristics. It is verified by network inspection during
  a full job (spec §13 criterion 9).
- **Diagnostics redaction** is the other real exposure and is covered
  under **Maintainer diagnostics** above — the filename is treated as
  sensitive.
- **Dependency advisories:** `npm audit` at every dependency change and
  at each milestone close, over the whole production tree: Carbon React
  brings packages of its own, so four direct dependencies are not the
  whole surface.
- **If a credential ever is leaked:** rotate at the provider first,
  then decide on history cleanup. Rotation is the fix. Track it with a
  `[security]` backlog item on creation.

---

## Build system

- **Bundler:** Vite (Rollup under the hood for production).
- **Entry point:** `index.html` at the project root → `src/main.ts`.
- **Output:** `dist/`, the student's `dist-student/` — plain static files.
  **Read-only to agents.**
- **Editions** (VH-129): the mode picks staff or student
  (`src/config/edition-build.ts`); `editionHtml` writes each one's page.
- **Workers:** bundled via
  `new Worker(new URL('./adapters/job.worker.ts', import.meta.url), { type: 'module' })`.
  Vite handles this natively; do not hand-roll a worker build step.
- **Target:** `esnext`. This app already requires WebCodecs; there is no
  browser that supports WebCodecs and needs ES5 output, so downlevelling
  would add weight for nobody.
- **Source maps:** on in production. The app is open, has no secrets,
  and a legible stack trace from a University laptop is worth far more
  than obscurity.
- **Minification:** default (esbuild).
- **Static assets:** branding masters live in `public/branding/` and are
  copied verbatim, less the official tails in the student's (VH-129) —
  never inlined, never hashed into a bundle. They are
  fetched at runtime and cached, so they must keep stable URLs.
- **No polyfills.** If the browser lacks the API, it is unsupported and
  says so clearly (spec §10).

---

## Version management

Two parts:

| Part | Format | Source |
| --- | --- | --- |
| **Product version** | `v0.1.0` | `version` in `package.json`; git tag on release |
| **Build identity** | `v0.1.0+20260824.92e9791` | Injected at build time from the date and `git rev-parse --short HEAD` |

Injected by Vite `define` as `__APP_VERSION__` and `__BUILD_ID__`, read
once in `shared/core/version.ts`. Both appear in the diagnostics bundle and
in the UI's About/footer line — both are non-secret and safe to copy.

**Bump rule:** patch for fixes; minor for a completed milestone; `v1.0.0`
when staff can be told to trust it — which, per spec §13, means the
acceptance criteria pass on the real test corpus, not on synthesised
fixtures.

---

## Deployment

**Two homes** (D5, answered by PLAN-6 on 2026-10-22). The public home is
Xerte, `xerte.nottingham.ac.uk`: a flat upload the owner makes by hand
from each release (see "Xerte package" below). GitHub Pages stays up as
the **unadvertised preview**, built from `main` by the repository's
`.github/workflows/deploy-pages.yml`: one site, the staff lobby at
<https://djdaojones.github.io/UoN-Video-Tools/>, this tool in
`finisher/` beside the others (VH-226).

**Every push to `main` publishes the preview**, every tool's at once.
There is no separate act of deploying it, and no gate beyond the
workflow's own `npm run check`, every tool's and the parent's. That
is what makes the release boundary worth hardening: the build job holds
`contents: read` only, Pages and OIDC credentials belong to the deploy
job, and every action is pinned to a commit SHA (VH-65).

Work reaches `main` by pushing the working branch to it, which moves
`origin/main` and leaves the local `main` branch where it was. Ask what
is published of `origin/main` after a `git fetch`, never of local
`main`.

`BASE_PATH` is `/<repository>/finisher/`, derived from the repository's
name so a fork or a rename does not silently produce a site whose asset
URLs all 404; the old preview addresses return 404 (VH-225.3).

### Rolling back a bad deploy

There is no "undo" button, because there is no deploy button. Publishing
is a property of `main`, so **rolling back means making `main` good
again** and letting the workflow run — not reaching into Pages.

1. Put the good code back on `main`, as a new commit. Prefer
   `git revert <bad-sha>` over a force-push: the history stays readable,
   and a forced rewrite of `main` is the one move that can lose work
   another session has already pushed.
2. That push deploys on its own. Only if it does not — a cancelled run,
   a transient Actions failure — dispatch it by hand:

   ```bash
   gh workflow run deploy-pages.yml --ref main
   ```

3. **Verify what is actually live**, rather than what the run says it
   published. Open the site, copy the diagnostics bundle, and check
   `buildId` — its short SHA is the commit that built it. It must equal
   the head of `main`:

   ```bash
   gh run list --workflow deploy-pages.yml --limit 1 --json headSha,conclusion
   ```

   A stale `buildId` after a green run means a cache, not a deploy —
   hard-reload before concluding anything.

The reason step 3 is not optional: the version identity exists so
"exactly what code is live?" has an answer that does not depend on
trusting the deployment log.

What any home must give, Xerte included:

- Static files only. No server-side processing, no build step on the
  host, no special response headers.
- Must be a **secure context** (HTTPS) — OPFS and the File System Access
  API require it.
- Branding assets must keep stable URLs and be cacheable, so the app can
  work offline after first load (spec §11).
- No analytics that carries filenames or media characteristics.

### Xerte package

The public home is a UoN-hosted app on `xerte.nottingham.ac.uk` (D5,
VH-14), uploaded by hand by the owner from each release's zip: staff at
`play_56624`, students at `play_57300`, each in its own folder. Each has
its own build:

```bash
npm run build:xerte
npm run build:xerte-student
```

That is `vite build --mode xerte`, or `--mode xerte-student`, and each
differs from its edition's site build in two ways,
both set in `vite.config.ts`:

- **Relocatable** — every URL relative to `index.html` (`base: './'`), because
  Xerte serves an upload from a folder whose path is not known until it exists.
- **Flat** — every file beside `index.html`, no folders, because that is how
  the maintainer uploads it (2026-09-21). Chunks leave `assets/`, and the
  branding masters are emitted at the top level rather than copied from
  `public/branding/`; the app finds them there through `__BRANDING_DIR__`.
  `check:build` builds this package too, and fails if it ever contains a
  folder.

The upload itself is one more command (VH-103):

```bash
npm run package:xerte
npm run package:xerte -- --edition student
```

It runs the edition's Xerte build, writes a `README-HOSTING.txt` — how to host
it, what it needs, every file it travels with — and zips the *contents* of its
folder with the README beside them as
`release/uon-<staff|student>-video-finisher-<build id>-site.zip`. The build id is read
back out of the bundle, so the name cannot describe a different build. It
refuses a dirty tree: the `buildId` inside names a commit, and a build of
uncommitted code would name code it does not contain. It needs the system
`zip` and `unzip`, as macOS and Linux have.

A worker resolves relative URLs against its own script. The page calls
`resolveBrandingBase` in `src/adapters/branding-base.ts` and passes the worker
an absolute URL. Otherwise a job can finish without its closing.

What Xerte sends, checked 2026-09-21: `.js` as `application/javascript`, no
CSP, no framing or permissions headers, and no `Cache-Control`. The last one
matters on update: a browser may hold a heuristically cached `index.html`, so
upload the new files over the old and leave the previous `app-*.js` and
`job.worker-*.js` in place for a while — a stale page still needs the chunks
it names.

---

## Utility scripts

| Script | Path | Purpose |
| --- | --- | --- |
| `build-branding.mjs` | `scripts/` | Transcodes the After Effects closing masters into the WebM onsets and MP4 tails the app ships. Maintainer-run; needs `ffmpeg`. Its output is committed. |
| `check-placeholders.mjs` | `scripts/` | Tier 0 of the quality gate: stray template markers fail, key-shaped strings are reported. |
| `run-in-engines.mjs` | `scripts/` | Runs a spike page in Chrome, Firefox and Safari and prints all three side by side. See "Cross-engine verification" below. |
| `package-xerte.mjs` | `scripts/` | `npm run package:xerte`: the Xerte zip, named for its build id. See "Xerte package" above. |
| `verdict.mjs` | `scripts/` | The verdict line a spike page ends on, and how the runner reads it. Shared by both; `verdict.d.mts` types it for the pages. |
| `gen-placeholder-branding.mjs` | `scripts/` | Generates stand-in branding masters for all four §4.2 variants, so real After Effects renders drop in unchanged (VH-12). |
| `check-links.mjs` | this folder | Scaffolded internal Markdown link checker. |

### Cross-engine verification

WebCodecs, OPFS and the File System Access API cannot be usefully mocked, so
`conventions.md` puts browser-only checks in a real browser and has the result
recorded. The spike pages are those checks; `run-in-engines.mjs` runs one of
them in all three supported engines and prints what each reported:

```bash
npm run dev                                        # in one terminal
node scripts/run-in-engines.mjs /spike-alpha.html  # in another
```

Every spike page carries the same contract — a `<pre id="log">` ending with
its verdict line and then a line of exactly `done` — and the script knows
almost nothing beyond that: it navigates, waits for the sentinel, prints the
text. `--base` points at a
different origin (the dev server moves off 5173 when something else holds it);
`--engines chrome,firefox` narrows the set; `--timeout 600` waits longer than
the two-minute default for a page that runs a real recording end to end. A
missing browser is skipped, not an error.

**Real-material regression case (VH-106).** The 29-minute Teams recording in
`samples/` — 16 kHz mono, −21.3 LUFS, −1.9 dBTP, loudness range 22 LU — is
the one corpus file whose limiter takes most of the gain, and it is checked
on both outputs whenever the gain solve, the chain or the codec probe
changes:

```bash
node scripts/run-in-engines.mjs "/spike-real.html?file=/samples/Meeting%20with%20Joe%20Bell%20(staff)-20260825_131504-Meeting%20Recording.mp4" --engines chrome --timeout 600
node scripts/run-in-engines.mjs "/spike-real.html?file=/samples/Meeting%20with%20Joe%20Bell%20(staff)-20260825_131504-Meeting%20Recording.mp4&preset=smaller" --engines chrome --timeout 600
```

Each prints the delivered loudness and true peak with its own `PASS` /
`FAIL`, and the page's verdict line decides the exit code. Hydrate the file
first (`cat` it once): a dataless OneDrive placeholder hangs the fetch. The
mechanism itself is pinned in Node by `src/audio/chain.test.ts` (VH-106).

The one thing it reads is a page's verdict on itself. Reaching `done` means a
page ran, not that it passed, so every spike page ends on one line just
before `done`: `ALL PASS`, or `N FAILURE(S)` with the page's errors counted
among its failures (`scripts/verdict.mjs`, which the pages and the runner
share). `N FAILURE(S)` makes the run exit 1, and so does a page that reaches
`done` without the line — otherwise the command could not be cited as
verification, because it could not fail. Only that line is read: nothing in
the prose above it, a file name included, can pass or fail a run (VH-102).
A page that means an engine difference as a finding, not a failure, does not
count it.

Each engine speaks a different protocol and there is no choice about it:
Chrome over CDP, Firefox over WebDriver BiDi (it dropped CDP), Safari over
`safaridriver`. **Safari needs a one-time human step** — Settings → Advanced →
"Show features for web developers", then Develop → "Allow Remote Automation" —
without which `safaridriver` refuses the session and says so.

**Never run it alongside `npm run check`.** Three browsers saturate the machine
and the DSP suite then fails on timeout rather than on merit: `chain.test.ts`
took 540 s and failed a test the one time they overlapped, against ~4 s idle.
That is also why this is not part of the gate and must not become part of it.

Framework tooling in `pm_skills/scaffold/` (`gen-file-map.mjs`) runs in
place and is not copied.

---

## Configuration strategy

**Every tuneable value lives in `src/config/`, or in a CSS token.**
Nothing in `media/`, `audio/`, `branding/` or `ui/` may hard-code a
threshold, target, duration, bitrate or colour. This is an invariant, not
a preference — it is what keeps the open decisions cheap.

| File | Owns |
| --- | --- |
| `config/presets.ts` | The two output presets (spec §6.1, §6.2) |
| `config/audio.ts` | Settings for `../shared/core/audio/` and `../shared/core/media/output-verification.ts`, the D3 boundary fade and §5.4 sound warnings |
| `config/branding.ts` | D2 durations, the §4.2 master variant table |
| `config/thresholds.ts` | Pre-flight bands (§7.3), the shared readers' settings |
| `../shared/brand/uon/tokens.css` | The D1 brand background colour, and the UoN palette |
| `../shared/styles/tokens.carbon.css` | Carbon structural tokens, shared since UVT-2 |

Each constant carries a one-line comment saying where the number came
from. User-facing copy lives with its component, not in a config file —
it is content, not configuration.

---

## Editor config

`.editorconfig` at the repository's root (scaffolded). Mechanical rules only: UTF-8,
LF line endings, final newline, trimmed trailing whitespace, 2-space
indent for JS/TS/CSS/JSON, 4-space for Markdown continuation.

Prettier owns everything beyond that and runs on save. The two do not
disagree; if they ever do, Prettier wins and `.editorconfig` is corrected.

Since UVT-3 the repository root holds the shared settings. Prettier and
EditorConfig find `.prettierrc.json` and `.editorconfig` there.
`.markdownlint-cli2.jsonc` extends the root's `.markdownlint.json` and,
like `.prettierignore`, keeps the Finisher's own exclusions.

`tsconfig.json` and `tsconfig.test.json` extend the root's
`tsconfig.test.json`; `tsconfig.app.json` and `tsconfig.core.json` extend the
root's layers of the same names. All four also extend
`tsconfig.erasable.json`. The ESLint config extends `eslint.base.js`.

---

## Files agents must not hand-edit

| Path | Why |
| --- | --- |
| `dist/`, `dist-student/` | Build output. Overwritten by the `build` scripts. |
| `../node_modules/` | Installed, at the repository's root. |
| `../package-lock.json` | Written by npm at the root. Change it through `npm install` there, never by hand. |
| `samples/` | The maintainer's real recordings. Read-only, irreplaceable, gitignored. |
| `test/fixtures/` | Generated, where present (`project/rules.md`). Do not edit. |
| `docs/*.md` | The specification set. Protected — propose corrections, do not rewrite. |
| `pm_skills/` (except `pm_skills/project/`) | Framework files, replaced on upgrade. |
