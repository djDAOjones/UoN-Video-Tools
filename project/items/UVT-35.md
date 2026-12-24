# UVT-35 — Offline: the Finisher's offline cache and service worker in shared/

## Intent

The Finisher works offline, and Name Graphics is to (VNG-9). The code
that does it gets one home.

## Acceptance criteria

- The three files of `finisher/src/offline/` are in shared/offline/, with their tests.
- The cache's name, the build id and the rule for files beside the bundle are required arguments; each tool keeps a small entry of its own that starts the worker.
- The Finisher's cache keeps its name, so nobody's stored copy is orphaned.
- A test in each tool that takes it up imports that tool's own entry: it installs with the tool's build id, refuses another's, and holds the cache's name. The shared tests cannot see a wrong build id in an entry.
- It lands after the owner lands the signed wording (on `main` since 2026-12-24), back to back with the Finisher's switch.

## Now

Updated: 2026-12-24

Next step: the files added. VNG-9 waits for this item, so it ships first.

Open question: None.

## Context and sources

- [The engine's map](UVT-29.md): each file's settings, tests and place
- [The decisions](../decisions.md): UVT-29, PLAN-20
- [The shared folder's rules](../../shared/README.md)
- wish UVT-6.13: Name Graphics' need

## Notes

- 2026-12-24 — Filed by UVT-29, with its ID from the sprint's lead.
