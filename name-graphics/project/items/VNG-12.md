# VNG-12 — Name Graphics' words in the translation register every tool shares

## Intent

Name Graphics is to speak en-GB, zh-Hans and ms-MY (VNG-4). On the owner's word of 2026-11-26, every tool's words go into one translation register owned by the parent ledger, checked by colleagues at the campuses through change-only requests. This item puts Name Graphics' words into that register, so its Chinese and Malay come from the same record and the same colleagues as the Finisher's, and a word both tools share is translated once.

## Acceptance criteria

- Every message in Name Graphics' English table is in the parent's register with its key, where it shows and its translator's note, tagged as Name Graphics'; a test fails if a key is missing or out of step.
- A message whose English and meaning are the same as a Finisher message (the language switcher, the problem report, the accessibility statement's shared lines) is one row tagged with both tools, not two.
- Words drawn into the graphic itself, if any, are marked as drawn.
- The zh-Hans and ms-MY tables are written from the register by the parent's script, never by hand; each language shows the machine-translation note until its rows are reviewed.
- `npm run check` green from `name-graphics/` and from the root.

## Now

Updated: 2026-12-09

Next step: None: shipped on 2026-12-09 (decisions, 2026-12-09 — VNG-12 — VNG-12 ships).

Open question: Owner: close the milestone "The shared translation register" now, or first at an attended extended run (its Malay VoiceOver status phrase now read from the register's table), or by an exception? The wish list holds it as VNG-12's second wish.

## Context and sources

- [VNG-4, the three languages](VNG-4.md)
- [The parent's register, written down for stage 6 to open](../../../RESTRUCTURE-LOG.md)
- [PLAN-2](../decisions-2026-11.md)
- [The plan, 2026-12-09](../decisions.md)
- [The register's model](../../../shared/i18n/register.ts)
- [The root's register commands](../../../scripts/translations.mjs)

## Notes

- 2026-11-26 — Opened on the owner's word: "I have collegues willing to help with translation - how should that be managed accross apps? a single excel for all the apps with a field for which app(s)?" Answers: the register is the parent's, after stage 6; colleagues get change-only requests (decisions, PLAN-2). Name Graphics' words can join a later round than the Finisher's first; only what changed is asked for.
- 2026-12-09 — Started on the owner's word to the orchestrator, "VNG-12 next". The plan drafted blind by Claude Opus 5.5 and Codex `gpt-6.2-astra`, both high; the differences and how each was settled are in the plan's decision.
- 2026-12-09 — Closed. The owner's instructions still in force, verbatim: on 2026-11-26, "Stage 6 first (Recommended)" for where the shared work lives and "Requests of changes only (Recommended)" for how colleagues receive it (decisions-2026-11.md, PLAN-2); on 2026-12-09, to the orchestrator, "VNG-12 next" (decisions, the plan). Step 3 is `45f7c9bf`; the milestone's phase close is the owner's question above.
