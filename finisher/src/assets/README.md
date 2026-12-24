# Brand assets

The University's logo, Lora Bold and its licence were kept here until VH-260.
They are now in [`../shared/brand/uon/`](../../../shared/brand/README.md), the
copy the tools share, with where each came from and the terms it carries. Name
Graphics keeps a pack of its own until its VNG-17.

`src/ui/brand-assets.ts` looks the logo and the font up by name at build time.
Without the logo the header band holds only the language switcher; without the font headings use
Georgia, the brand's own substitute. `src/ui/brand-assets.test.ts` fails when
either is not found.
