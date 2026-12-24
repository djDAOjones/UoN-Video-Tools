# The UoN pack

The University of Nottingham's pack: its palette, its logo, its heading
face and its words. Built by `npm run build -- --mode uon` (and `npm run
dev -- --mode uon`); a plain build is the neutral pack's. It is the
UoN Video Finisher's UoN brand, copied at `8fe61fa3` (VNG-2), not
shared: the UoN pack both tools could use is the parent's UVT-6.13.

## The brand's rules

Read for the Finisher from the University's brand pages on 2026-09-30;
they bind this pack's build alone (UI-STANDARDS.md → What a brand pack's
rules require), and `brand-rules.test.ts` holds those a test can:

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
  cropped; it is drawn as nottingham.ac.uk draws it — 62 px high,
  top-left against the window edge, 12 px clear above and below, 20 px
  in (`--brand-logo-*` in `tokens.css`); below 60rem the band takes the
  page's gutter instead, as the Finisher's does (its VH-166); its text
  alternative is "University of Nottingham" (`pack.json`). One exception,
  the owner's (PLAN-18, 2026-12-08): in the name graphic alone, in its
  preview and as saved, the tower stands in its white square without
  the wordmark; the page's own logo is unchanged. Taking that square
  from `assets/logo.svg`, nothing redrawn or recoloured, is a session's
  reading of the owner's "make it optimal" (VNG-7's item file).

## Its files

| File | What | Source |
| --- | --- | --- |
| `pack.json` | The University's name, the logo's text alternative, and the words no other build may carry | VNG-2 |
| `tokens.css` | The palette (`--uon-*`), the colour roles in light, dark and the header band, Lora and Arial, the logo's geometry | The Finisher's `src/styles/tokens.brand.css` at `8fe61fa3`, its band class renamed `.on-brand`, the logo's tokens `--brand-logo-*`, Lora declared here |
| `assets/logo.svg` | The white University of Nottingham logo, for the blue header band | The Finisher's `src/assets/uon-logo-white.svg` at `8fe61fa3`, byte for byte |
| `assets/lora-bold.woff2` | Lora Bold, latin subset, for headings | The Finisher's `src/assets/lora-bold.woff2` at `8fe61fa3`, byte for byte |
| `assets/OFL.txt` | Lora's licence, the SIL Open Font License 1.1, emitted beside the font in the build | The Finisher's `src/assets/OFL.txt` at `8fe61fa3`, byte for byte |
| `styles.ts` | The pack's own name-graphic style, as data: the square, the bar, the words' room, the colours and the timing | VNG-7, from the owner's 2023 template under the rulings of PLAN-18 (`project/items/VNG-7.md`) |
| `styles.test.ts` | The style's numbers held to those rulings | VNG-7 |
| `brand-rules.test.ts` | The brand's rules above, tested | VNG-2, from the Finisher's contrast test (its VH-92) |

The Finisher took the logo from the header of
<https://www.nottingham.ac.uk/> (`UoN-Logo-Dark.svg`) on 2026-09-30 at the
maintainer's request, and Lora's file from the `@fontsource/lora` 5.3.0
package on the npm registry on 2026-09-30 with the maintainer's
approval (its `src/assets/README.md`). Circular, the brand's body face,
is licensed and cannot be committed to a public repository; the body
uses Arial, the brand's stated substitute.

SHA-256, as copied:

| File | SHA-256 |
| --- | --- |
| `assets/logo.svg` | `956f2d19136400bcd8b391a921c4256a117dd7c16179cb97c7f0025afb763549` |
| `assets/lora-bold.woff2` | `c05fd5289492ed310ed882259b944ca5287e76e572a65d92d3941f9f44f0342a` |
| `assets/OFL.txt` | `948aed765160f7b974105606c21994715a171f89fca48e57bf1e0a23aca0bef1` |

## Protected

`assets/` holds the University's trademark and a typeface; they change
only on the owner's word (the rules' protected paths). These files are
not covered by the repository's MIT licence: the logo is the
University's trademark, and Lora is under the SIL Open Font License
1.1, its licence beside it.
