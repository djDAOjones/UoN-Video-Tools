# The neutral pack

The default pack: what a plain build, the dev server and the tests
build, and the one the preview publishes. It belongs to no
organisation, so another organisation can copy this folder, rename it
and change its values to make its own pack, with no code change (see
[the packs' guide](../README.md)).

## Its rules

- No organisation's name, mark, typeface or colour: `pack.json` names
  no one, has no logo and no words; `scripts/brand-packs.mjs` refuses
  any.
- System font stacks: the device's own faces, nothing fetched or
  bundled.
- A palette chosen for contrast alone: Carbon's grey steps, which are
  no organisation's colour (VNG-1's decision of 2026-11-05).

## Where its values came from

| File | What | Source |
| --- | --- | --- |
| `pack.json` | No organisation, no logo, no words | VNG-2 |
| `tokens.css` | Carbon's grey ramp for every colour role, in light, dark and the header band; the system font stacks; the band's height for a 44 px control | VNG-1, from the Finisher's `tokens.brand.css` structure at 27f51dd |

It has no `assets/` folder: nothing of it is an image or a font.
