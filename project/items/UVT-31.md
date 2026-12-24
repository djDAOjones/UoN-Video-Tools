# UVT-31 — The engine's ground: a check that shared/core/ names no browser, and the diagnostics and egress files fit for a worker

## Intent

The engine's files are about to move into `shared/core/`, and nothing there yet
proves that a file names no browser. This item adds that check first, and
mends the two shared files a worker cannot compile.

## Acceptance criteria

- A root project checks shared/core/audio/, shared/core/media/ and the language files that pass, with no browser, Node or package types, in the root's gate.
- Nothing it checks may import the six files that name the browser, the console or a build constant (the map, "The ground these moves need", 1). They keep their paths.
- A probe for each fault fails: a browser name, a package's types and an import of one of the six.
- `shared/core/diagnostics.ts` and `shared/core/egress.ts` compile with a worker's types, and behave as before on a page.
- Every tool's gate is green, with no tool's file changed.

## Now

Updated: 2026-12-24

Next step: None. UVT-32 and UVT-33 build on it.

Open question: None.

## Context and sources

- [The engine's map](UVT-29.md): each file's settings, tests and place
- [The decisions](../decisions.md): UVT-29, PLAN-20
- [The shared folder's rules](../../shared/README.md)

## Notes

- 2026-12-24 — Filed by UVT-29, with its ID from the sprint's lead.
- 2026-12-24 — Codex's review found that a declaration file could name a browser type unseen; `shared/tsconfig.core.json` now checks declaration files too, and mediabunny's own types fail there outright.
