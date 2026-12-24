# UVT-47 — Name Graphics' University style in Chinese and Malay

## Intent

VNG-7's stage 4 puts the University's own style on Name Graphics' page, with three new messages: the style's name, the label over the choice of styles, and what the page says when the style's logo does not load. The page's Chinese and Malay come from the shared register, so without drafts there those three would show in English on a translated page.

**Before:** the register had no row for them. **Now:** it has a machine draft of each in zh-Hans and ms-MY, marked unreviewed.

## Acceptance criteria

- `shared/i18n/seeds/name-graphics-vng-7.json` holds the three messages in zh-Hans and ms-MY, each with the English it was made from.
- The register and Name Graphics' two tables carry them, unreviewed; no row that was there before changes, and no other table is written.
- `node scripts/translations.mjs check` says the register is sound and in step with the tools' English.

## Now

Updated: 2026-12-24

Next step: None.

Open question: None.

## Context and sources

- [The item whose messages these are, VNG-7](../../name-graphics/project/items/VNG-7.md)
- [The register's commands](../../scripts/translations.mjs)
- [How drafts for later messages began, UVT-20](UVT-20.md)

## Notes

- 2026-12-24 — **Assumption:** UVT-47.A1 — opened on the sprint lead's word, under the owner's go-wide allowance, without his own word for this item — undo: revert the item's commits; the three messages then show in English on the Chinese and Malay pages.
- 2026-12-24 — A machine wrote all six texts, and no one who speaks either language has checked them. The register says so, the pages keep their machine-translation note, and the colleagues' next request asks for them (UVT-5).
