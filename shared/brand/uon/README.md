# The UoN pack

The University of Nottingham's brand: its palette, its logo, its heading
face and its words. It is the Finisher's UoN brand (its bytes at
`bba90167`), brought to `shared/` by UVT-11, made the one copy by UVT-27
and a pack by UVT-28, with Name Graphics' (VNG-2, copied from the
Finisher at `8fe61fa3`).

## The brand's rules

Read for the Finisher from the University's brand pages on 2026-09-30;
`brand-rules.test.ts` holds those a test can:

- **No black.** Text is Nottingham Blue, or white on the blue; secondary
  text is the 80% tint on light grounds and the 20% tint on the blue.
- **No pure white ground.** The page is the 5% blue tint; panels are
  Portland Stone.
- **Nottingham Blue dominant**, with at most two supporting colours.
- **Bands are not sticky.** A band that follows the scroll can cover the
  focused control (WCAG 2.4.11).
- **Shape stays Carbon productive.** The website's pill buttons are not
  adopted.
- **The logo is a trademark.** It is never redrawn, recoloured or
  cropped; it is drawn as nottingham.ac.uk draws it, 62 px high, top-left
  against the window edge, 12 px clear above and below, 20 px in; a
  different size is the brand team's call. Below 60rem the band takes the
  page's gutter instead (the Finisher's VH-166), and RE in Schools' header
  draws it smaller, by its own `--brand-logo-*`. Its text alternative
  is "University of Nottingham" (`pack.json`). Two exceptions, the
  owner's, in Name Graphics' record: in the name graphic alone, in its
  preview and as saved, the tower stands in its white square without the
  wordmark (PLAN-18, 2026-12-08); and in high-contrast mode only, a
  page's logo may take the person's own colours, so it stays visible
  (VNG-8, 2026-12-24). The Finisher's keeps its white on blue there.

## Its files

| File | What | SHA-256 |
| --- | --- | --- |
| `tokens.css` | the palette (`--uon-*`), the colour roles in light, in dark and on the band, the font stacks and the logo's geometry; one of the two token systems, never collapsed into `../../styles/tokens.carbon.css` | `d4475a09c3de986abd717b48da5426d54f9d9c2020a0cb1532ec933eee2db1aa` |
| `typeface.css` | Lora Bold's `@font-face`, for a page that takes the pack whole | `08741d947132bd2c9333295f8b84cd5ba02a667a871221e466c79dc11513959e` |
| `assets/logo.svg` | the white University logo, for the blue band | `956f2d19136400bcd8b391a921c4256a117dd7c16179cb97c7f0025afb763549` |
| `assets/lora-bold.woff2` | Lora Bold, latin subset, for headings | `c05fd5289492ed310ed882259b944ca5287e76e572a65d92d3941f9f44f0342a` |
| `assets/OFL.txt` | Lora's licence, the SIL Open Font License 1.1 | `948aed765160f7b974105606c21994715a171f89fca48e57bf1e0a23aca0bef1` |
| `pack.json` | the University's name, the logo's text alternative, the words no other build may carry, the language key and the address for better wording | |
| `styles.ts` | `blueBar`, the University's name-graphic style, which Name Graphics' page calls “Blue bar with logo”, as data: the square, the bar, the words' room, the colours and the timing, from the owner's 2023 template (Name Graphics' PLAN-18, `name-graphics/project/items/VNG-7.md`); `styles.test.ts` holds it to his rulings | |

`tokens.css` answers to two sets of names, so that no page looked
different when the two copies became one: the band is `.on-brand`, as in every pack,
and `.on-brand-blue`; the logo's geometry is `--brand-logo-*`, as in every
pack, and `--uon-logo-*`. The Finisher uses the second of each. The
lobbies and RE in Schools use the band's second name; their header is the
page kit's, which reads `--brand-logo-*`, and RE in Schools sets those
three itself.

## Where the logo and Lora came from

The logo is `UoN-Logo-Dark.svg`, from the header of
<https://www.nottingham.ac.uk/> (`/etc.clientlibs/uon/clientlibs/clientlib-v2/resources/images/`),
taken on 2026-09-30 at the maintainer's request and kept byte for byte.

Lora is the headings typeface on nottingham.ac.uk. This is
`lora-latin-700-normal.woff2` from the `@fontsource/lora` 5.3.0 package on
the npm registry, taken on 2026-09-30 with the maintainer's approval. The
package is not a dependency: only this one file and its licence were
copied. The licence allows it to be bundled and self-hosted, and `OFL.txt`
must stay beside it. Nothing is fetched from a font service at runtime.

Circular, the brand's body typeface, is licensed and cannot be committed
to a public repository. The body text uses Arial, the brand's stated
substitute.

## Protected

`assets/` holds the University's trademark and a typeface; they change
only on the owner's word. These files are not covered by the repository's
MIT licence: the logo is the University's trademark, and Lora is under the
SIL Open Font License 1.1.
