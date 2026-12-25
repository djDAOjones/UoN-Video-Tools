# Brand packs

A brand pack is everything that makes the app look like one
organisation, in one folder: `brands/<id>/`. The build picks one pack;
nothing outside a pack names a brand.

| Pack | What it is |
| --- | --- |
| `neutral` | The default. No organisation's name, mark, typeface or colour; system font stacks; a palette chosen for contrast alone. Its styles appear in every build. |
| `uon` | The University of Nottingham: its palette, its logo and heading face, its words and its own style beside the neutral ones. Copied from the Finisher (VNG-2); see [its README](uon/README.md). |

## What a pack holds

Every folder here is a pack, and the build stops if one lacks its
`pack.json` or `tokens.css` (VNG-2, `scripts/brand-packs.mjs`):

- `pack.json` — the organisation's `name` (`null` in the neutral pack),
  its `logo`'s text alternative (`{ "alt": … }`, or `null` where the
  pack has none), its `words`, what no other pack's build may carry,
  its `languageKey`, where the page remembers its language (VNG-4: a
  branded pack's may be the key its other pages share; the neutral pack's
  names no one), and its `translationFeedback`, the address better
  wording for a machine-translated page goes to (`null` in the neutral
  pack)
- `tokens.css` — the palette and the colour roles the page uses, in
  light, dark and the header band (UI-STANDARDS.md → Token systems)
- `assets/` — the logo, `logo.svg`, and fonts, if the pack has any
- `styles.ts` — `OWN_STYLES`, the pack's own name-graphic styles, as
  data, offered before the neutral ones (VNG-7); an empty list where it
  has none
- `README.md` — the pack's brand rules and where its assets came from
- `brand-rules.test.ts` — the pack's own brand rules, tested, where it
  has rules a test can hold
- `assets/*.txt` — a licence an asset needs beside it, such as a font's;
  the build emits each beside the assets

Later items add the words that differ by organisation, such as its help
links (VNG-8).

## Choosing a pack

Vite's mode picks it: a plain build, the dev server and the tests take
`neutral`; `npm run build -- --mode <id>` and `npm run dev -- --mode
<id>` take `brands/<id>/`. So no pack may be named `development`,
`production`, `test` or `local`, Vite's own modes, and the build stops
if one is. The page reads the pack through one alias,
`@brand`, and the data it shows through `__BRAND__`.

## Rules

- The neutral build carries nothing of any other pack; the gate checks
  the built files for it.
- Every pack offers the neutral styles beside its own.
- A pack's colour pairs meet WCAG 2.2 AAA contrast on the page, tested
  for every pack.
- `brands/uon/assets/` holds the University's trademark and typeface;
  they change only on the owner's word.
- To make a pack for another organisation, copy `brands/neutral/`,
  rename it and change its values; no code changes.
