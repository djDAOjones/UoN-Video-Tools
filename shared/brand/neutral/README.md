# The neutral pack

The default pack: what a plain build, the dev server and the tests of a
tool that offers packs take. It belongs to no
organisation, so another organisation can copy this folder, rename it
and change its values to make its own pack, with no code change (see
[the packs' guide](../README.md)).

## Its rules

- No organisation's name, mark, typeface or colour: `pack.json` names
  no one, has no logo and no words; `../packs.mjs` refuses
  any.
- System font stacks: the device's own faces, nothing fetched or
  bundled.
- A palette chosen for contrast alone: Carbon's grey steps, which are
  no organisation's colour (Name Graphics' VNG-1, 2026-11-05).

## Where its values came from

| File | What | Source |
| --- | --- | --- |
| `pack.json` | No organisation, no logo, no words | VNG-2 |
| `tokens.css` | Carbon's grey ramp for every colour role but status and danger, which keep Carbon's own colours, in light, dark and the header band; the system font stacks; the band's height for a 44 px control | VNG-1, from the Finisher's `tokens.brand.css` structure at 27f51dd |
| `typeface.css` | Nothing but a comment: the pack bundles no face | UVT-28 |
| `styles.ts` | Dark bar, the name-graphic style every build offers, as data; no style of the pack's own | Name Graphics' VNG-5 to VNG-7 |

It came here from Name Graphics' `brands/neutral/` (UVT-28), its values
unchanged. It has no `assets/` folder: nothing of it is an image or a font.
