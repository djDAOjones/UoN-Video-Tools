# UVT-20 — Machine drafts for messages a tool adds after the seed

## Intent

The Finisher's hotfix VH-257 adds four English messages. The register can
take translations only from the one-time seed, which needs a draft for every
row and reads only frozen October evidence, or from a colleague's merge,
which marks every answer reviewed. So the Chinese and Malay pages would show
those four in English, unmarked, a WCAG 3.1.2 failure. The register gains a
narrow `draft <file>` command that gives machine drafts to the rows a frozen
drafts file names, recorded as drafts (`reviewed` null), and VH-257's four go
in first. The owner's word of 2026-12-11: "how can we do this properly
without waiting? we could really do with it".

## Acceptance criteria

- `node scripts/translations.mjs draft <file>` refreshes, then gives each named row not yet translated its draft, `reviewed` null, with the English it was made from; a row already translated is kept; a key with no row, a blank draft, half a character or missing English refuses and writes nothing.
- `shared/i18n/seeds/finisher-vh-257.json` holds the four drafts in zh-Hans and ms-MY, each with its English; the register and the Finisher's student and staff tables carry them, `titleCard.forOther` dropped, the tables' `reviewed` still false.
- `node scripts/translations.mjs check` says the register is in step with the tools' English.
- Tests for the shared function and the command; the root's `npm run check` green, every tool's gate included; no test deleted or skipped.

## Now

Updated: 2026-12-11

Next step: None. Shipped 2026-12-11.

Open question: None.

## Context and sources

- [The register's commands](../../scripts/translations.mjs)
- [The seed](../../shared/i18n/seed.ts)
- [VNG-4's frozen drafts, the format](../../shared/i18n/seeds/name-graphics-vng-4.json)
- [VH-257, the Finisher's hotfix](../../finisher/project/items/VH-257.md)

## Notes

- 2026-12-11 — Opened from VH-257's Codex review: "revise", the fallback English unmarked on the Chinese and Malay pages.
- 2026-12-11 — Codex (gpt-6.2-astra, high) said revise: a drafts file's non-text value was passed over, and `draft` took blank English; both now refuse, writing nothing, with tests; `seed` unchanged. The root gate run beside Codex timed out in the Finisher's DSP tests, the machine contended, and was run again settled.
- 2026-12-12 — The full root gate passed on a settled machine, after a hung earlier run was stopped. Codex (gpt-6.2-astra, high) rechecked both fixes and the gate: pass.
