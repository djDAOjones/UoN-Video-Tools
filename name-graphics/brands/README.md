# Brand packs

The packs are in the shared base since VNG-17: read
[their guide](../../shared/brand/README.md), and each pack's own README
beside its files, [neutral](../../shared/brand/neutral/README.md) and
[uon](../../shared/brand/uon/README.md). Nothing is kept here.

What is this tool's own: Vite's mode picks the pack (`../README.md`,
Brand packs); every build offers the neutral styles after the pack's own;
and the neutral build carries nothing of any other pack, which the gate
checks (`../scripts/check-build.mjs`).

This page stays as the address the signed rules give: they may send a
reader only to a page in this folder.
