# shared/brand/

The brand packs. A pack is everything that makes a page look like one
organisation, in one folder, `<id>/`; a tool that offers packs picks one
at build time, and nothing outside a pack names a brand.

| Pack | What it is |
| --- | --- |
| `neutral` | No organisation's name, mark, typeface or colour; system font stacks; a palette chosen for contrast alone. [Its README](neutral/README.md) |
| `uon` | The University of Nottingham: its palette, logo, heading face and words, kept once for every tool (UVT-27, UVT-28). [Its README](uon/README.md) |

Name Graphics' packs came here from its `brands/` (VNG-2) by UVT-28, and it
builds from them since its VNG-17, a pack to a build. The lobbies, RE in
Schools and the Finisher read `uon/` alone, file by file.

## What a pack holds

Every folder here is a pack, and a build that picks one stops if any
lacks its first three files (`packs.mjs`):

- `pack.json` — the organisation's `name` (`null` in the neutral pack),
  its `logo`'s text alternative (`{ "alt": … }`, or `null` where the pack
  has none), its `words`, what no other pack's build may carry, its
  `languageKey`, where the page remembers its language (a branded pack's
  may be the key its other pages share; the neutral pack's names no one),
  and its `translationFeedback`, the address better wording for a
  machine-translated page goes to (`null` in the neutral pack)
- `tokens.css` — the palette, each value named `--<id>-*`, and the colour
  roles a page uses, in light, in dark and on the header band, `.on-brand`;
  the font stacks; and the logo's geometry, `--brand-logo-height`,
  `-clear` and `-inset`. A pack may give its band a second class,
  `.on-brand-<name>`, in the same rule
- `typeface.css` — the `@font-face` rules of the faces it bundles, and
  nothing else, so a page can take the colours without them; empty but
  for a comment where the pack bundles none
- `assets/` — the logo, `logo.svg`, and fonts, if the pack has any, and
  as `.txt` the licence an asset needs beside it
- `styles.ts` — `OWN_STYLES`, its own name-graphic styles, as data of the
  type in `graphic-style.ts`, empty where it has none; the neutral pack's
  holds `NEUTRAL_STYLES` too, which every build offers after a pack's own.
  Only a tool that draws name graphics reads it, so `packs.mjs` does not
  ask for it; `graphic-style.test.ts` does, of every pack
- `README.md` — its brand rules and where its files came from
- `brand-rules.test.ts` — those rules, where a test can hold them

## Reading a pack

| File | What | Read by |
| --- | --- | --- |
| `packs.mjs`, typed by `packs.d.mts` | `packIds`, `packForMode` and `readPack`, a build's choice of a pack and its data; `packMarks`, what marks a pack as its organisation's, for a build check to look for | a tool's Vite configuration and scripts |
| `pack-tokens.ts` | a pack's tokens as a page draws them, each role resolved to its colour, and the contrast of two colours | tests |
| `graphic-style.ts` | the type `GraphicStyle` and its parts: what a name graphic's style is, as data | the packs' `styles.ts`; a tool that draws them |
| `graphic-style.test.ts` | every pack's styles: their contrast over any picture, whole pixels at half size, ids and logos | the root's gate |
| `packs.test.ts`, `contrast.test.ts` | the packs' shape and marks; every pack's contrast, at WCAG 2.2 AAA, and the names it offers a page | the root's gate |

## Rules

- A tool's neutral build carries nothing of any other pack; the tool's
  own build check holds it to that, by `packMarks`.
- To make a pack for another organisation, copy `neutral/`, rename it and
  change its values; no code changes.
- `uon/assets/` holds the University's trademark and typeface; they
  change only on the owner's word.
- `uon/`'s stylesheets and assets change only by a decision that names
  the new digest: the root's `scripts/shared-brand.test.mjs` holds each
  to its SHA-256.
