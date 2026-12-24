# UVT-46 — The register's drafts for a sentence whose English has changed

## Intent

VH-264 corrects a sentence in the Finisher's accessibility statements. Its Chinese and Malay come from the shared register, where the old sentence's drafts sit. `draft` gave a draft only to a row with none, so a corrected sentence could not reach either page except through a colleague's review, and nobody has been chosen to do that. The pages would go on making a promise the owner has withdrawn.

**Before:** `draft` kept every row that already had a translation, whatever its state. **Now:** it also replaces a translation when all three hold: nobody has reviewed it, its English has changed since, and the new draft was made from the English now. Every other row is kept, as before.

## Acceptance criteria

- `node scripts/translations.mjs draft <file>` also replaces a draft that nobody has reviewed and whose English has changed, where the new draft was made from the English now.
- It never replaces a translation a colleague reviewed; `seed` is unchanged.
- `shared/i18n/seeds/finisher-vh-264.json` holds the sentence in zh-Hans and ms-MY; the register and the Finisher's four tables carry it, unreviewed.
- `node scripts/translations.mjs check` says the register is in step with the tools' English. No test deleted or weakened.

## Now

Updated: 2026-12-24

Next step: None.

Open question: None.

## Context and sources

- [The register's commands](../../scripts/translations.mjs)
- [The drafting](../../shared/i18n/seed.ts)
- [The Finisher's half, VH-264](../../finisher/project/items/VH-264.md)
- [How drafts for later messages began, UVT-20](UVT-20.md)

## Notes

- 2026-12-24 — **Assumption:** UVT-46.A1 — opened from wish PLAN-29.1 on the sprint lead's word, under the owner's go-wide allowance for a wish that finishes work he has approved, without his own word for this item — undo: revert the item's commit and restore the wish; the Chinese and Malay pages then show the old sentence again.
- 2026-12-24 — Both sentences were written by a machine, Claude's draft put in better words by Codex; no one who speaks either language has checked them, and the register says so.
- 2026-12-24 — The refresh that `draft` runs first also dropped `name-graphics:lede.empty`, "This preview cannot make a graphic yet.", which Name Graphics stopped using in VNG-6. The register keeps no row that no tool uses.
- 2026-12-24 — The new cases run on the old code: the two that expect a replaced draft fail, one in `seed.test.ts` and one through the command, and every other test passes. The code was written before the tests, so this was shown afterwards, in a separate copy. Taking each of the rule's guards out in turn also makes a test fail, the one for a reviewed row among them.
