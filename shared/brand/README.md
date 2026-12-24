# shared/brand/

The University of Nottingham's brand, kept once, in `uon/` (UVT-27). The
files are the Finisher's bytes at `bba90167`, brought here by UVT-11 and
unchanged since `5b58ac1b`.

| File in `uon/` | What | SHA-256 |
| --- | --- | --- |
| `tokens.css` | the brand's palette and colour roles, light and dark, its faces and the logo's geometry; one of the two token systems, never collapsed into `../styles/tokens.carbon.css` | `3734582655ccc9c9420fe537e2b36a0b3ea0459b9bc43417f49a6f2238bf66f3` |
| `assets/logo.svg` | the white University logo for the blue band | `956f2d19136400bcd8b391a921c4256a117dd7c16179cb97c7f0025afb763549` |
| `assets/lora-bold.woff2` | Lora Bold, latin subset, the brand's headings face | `c05fd5289492ed310ed882259b944ca5287e76e572a65d92d3941f9f44f0342a` |
| `assets/OFL.txt` | Lora's licence, the SIL Open Font License 1.1 | `948aed765160f7b974105606c21994715a171f89fca48e57bf1e0a23aca0bef1` |

The root's `scripts/shared-brand.test.mjs` holds each file to that digest: a
changed byte fails the gate. A brand file changes only by a decision, and the
digest changes with it.

## The logo

`UoN-Logo-Dark.svg`, the white logo from the header of
<https://www.nottingham.ac.uk/> (`/etc.clientlibs/uon/clientlibs/clientlib-v2/resources/images/`),
taken on 2026-09-30 at the maintainer's request and kept byte for byte. It is a
protected trademark: do not redraw, recolour or crop it. The website's own size
and clear space are the `--uon-logo-*` tokens in `uon/tokens.css`, which the
Finisher and the lobbies draw it by; a different size is the brand team's call.
RE in Schools' header draws it smaller, by its own `--brand-logo-height`.

## Lora

Lora is the headings typeface on nottingham.ac.uk. This is
`lora-latin-700-normal.woff2` from the `@fontsource/lora` 5.3.0 package on the
npm registry, taken on 2026-09-30 with the maintainer's approval. The package is
not a dependency: only this one file and its licence were copied. The licence
allows it to be bundled and self-hosted, and `OFL.txt` must stay beside it.
Nothing is fetched from a font service at runtime.

Circular, the brand's body typeface, is licensed and cannot be committed to a
public repository. The body text uses Arial, the brand's stated substitute.

## Who reads it

The lobbies and RE in Schools. The Finisher switches from its own copies in its
VH-260. Name Graphics' UoN pack is a changed copy of its own (VNG-2), until its
VNG-17.

These files are not covered by the repository's MIT licence.
