# shared/brand/

The University of Nottingham's brand files, added by UVT-11's step 3 for the
lobbies, the second pages to need them. They are the Finisher's bytes at
`bba90167`; its brand files have been unchanged since `5b58ac1b`. Where each
file came from is told in the Finisher's `src/assets/README.md`.

| File | What | The Finisher's copy |
| --- | --- | --- |
| `tokens.brand.css` | the brand's palette and colour roles, light and dark, its faces and the logo's geometry; one of the two token systems, never collapsed into `../styles/tokens.carbon.css` | `src/styles/tokens.brand.css` |
| `uon-logo-white.svg` | the white University logo for the blue band: a protected trademark, never redrawn, recoloured or cropped | `src/assets/uon-logo-white.svg` |
| `lora-bold.woff2` | Lora Bold, latin subset, the brand's headings face | `src/assets/lora-bold.woff2` |
| `OFL.txt` | Lora's licence, the SIL Open Font License 1.1, which must stay beside it | `src/assets/OFL.txt` |

The root's `scripts/shared-brand.test.mjs` holds each file equal to the
Finisher's copy until the Finisher switches to these. A parent commit retires
that comparison just before the switch. Name Graphics' UoN pack is a changed
copy of its own (VNG-2).

These files are not covered by the repository's MIT licence.
