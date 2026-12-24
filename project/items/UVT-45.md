# UVT-45 — A save neither writes to nor removes a file it could not read: the shared copy

## Intent

`existingAt` in `shared/media/save.ts` takes any failure to read the file at a chosen destination as "nothing is there". The save then believes the picker made that file, and stopping the save removes it. It also passes the check that refuses the person's own source file, since that check compares what was read, and the save would write over it. Only `NotFoundError` means nothing was there. Mended here before any tool uses this copy; the Finisher's own copy, which people use today, is mended beside it by VH-263. Promoted from wish UVT-34.1.

## Acceptance criteria

- A test whose destination fails to be read with `NotReadableError`, the save then stopped, fails on the code before the mend and passes after it: `remove()` is not called and nothing is written there.
- The same holds when the stop comes during the read.
- A test whose destination is the source file itself and cannot be read fails before the mend and passes after it: nothing is written there.
- `NotFoundError` still means nothing was there, and an empty file the picker made is still removed by a stopped save.
- A destination that cannot be read is never written over, since it cannot be told from the source file. The result is downloaded instead, unless the person stopped the save or the browser reported the read itself as aborted: the save is then cancelled. Either way the finished video stays to save again.
- The two copies of the save stay the same but for what UVT-34 changed. No log line and no word on the page changes; no test deleted or weakened.

## Now

Updated: 2026-12-24

Next step: None.

Open question: None.

## Context and sources

- [This item's decision](../decisions.md)
- [The Finisher's half, VH-263](../../finisher/project/items/VH-263.md)
- [The save](../../shared/media/save.ts)

## Notes

- 2026-12-24 — **Assumption:** UVT-45.A1 — opened from wish UVT-34.1 on the owner's go-wide word (PLAN-24), without his own word for it — undo: revert the item's commits and restore the wish.
- 2026-12-24 — Not the whole cure. By Chromium's source and the draft standard, read and not tried in a browser, Chrome's save picker empties an existing file before the save is handed it. This mend does not cover a file so emptied: wish UVT-45.1 does, and the choice there is the owner's.
- 2026-12-24 — Built and closed. **Shown by tests, with a stand-in for the browser's file:** five cases fail on the old code, by removing or opening a file that could not be read, and pass on the mend. **Read, not tried:** what Chrome does as a file is picked. **Only a person can check:** a real destination that cannot be read, such as a file kept only on cloud storage.
