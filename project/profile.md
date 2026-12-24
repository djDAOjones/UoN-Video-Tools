# Profile — UoN Video Tools

<!-- What the owner brings. Hot: read before the first change. Under
     410 words (hard budget). Agents never change anything above the
     signature without a decision. Written by the intake verb at
     pm-skills 5.0.3 (d599678) on 2026-11-26, in stage 6 of the UoN
     Video Tools restructure, from the repository, its two tools'
     ledgers and RESTRUCTURE-LOG.md; every field intake could not
     source carries [guess]. -->

## Identity

- Product: the parent of the UoN Video Tools: the root files, `shared/` and `lobby/`
- Owner: Joe · Repository: <https://github.com/djDAOjones/UoN-Video-Tools>
- Push: the harness pushes to the project's origin after every close;
  a push to `main` publishes the whole preview
- Network: listed hosts github.com, registry.npmjs.org
- Budget: total 4,000 words for the base set; contract 500, profile 410,
  rules 600, Direction 150, whole backlog 1,000, decisions slice 1,000,
  trajectory item lines 300
- Session: 350k tokens of context

## Stack and infrastructure

- Runtime: TypeScript (strict), React, Vite, Vitest; Chrome with WebCodecs; Node ^22.19.0 || ^24.0.0 || >=26.0.0
- Gate: `npm run check` — non-mutating, at the root: each tool's gate from its folder, then the root's with `npm run typecheck` and its JSDoc ratchet, then this ledger's checker; CI runs each part before every publish
- Landing checks: none
- Hosting and deploy: GitHub Pages, the unadvertised preview from `main`; Xerte, the public home, a flat upload per tool by the owner
- Harness: Claude Code and Codex, hooks kept by hand (UVT-7); this ledger outranks a harness's memory
- Handoff: Claude Code plans and executes; Codex reviews read-only; one writer per checkout
- Secrets: none held; never in source, URLs or logs; a leak is rotated first, then a decision
- Accessibility testing: extended
- JSDoc type check: ratchet
- Dependencies: one install and lockfile, `node_modules` at the root in OneDrive (UVT-7 exception); Set 1 exact; no install scripts; runtime mediabunny, react, react-dom, @carbon/react, a fifth on asking
- Structure: `project/structure.md` (generated)

## Standards adopted

- WCAG 2.2, level AAA → digest: wcag-2.2-aaa
  - 7:1 contrast, 44 px targets, focus appearance; every exception recorded
- IBM Carbon, productive style → digest: carbon
  - Carbon's components and patterns first, per the brief; two token systems, never collapsed
- Nielsen's ten usability heuristics → digest: nielsen
  - status visible and announced; errors say what next
- JSDoc house digest → digest: jsdoc
  - exports documented (1); a type counts only where checked (3); `= {}` parameters optional (5)
- House conventions → digest: house-conventions
  - the owner's rules, in the Finisher's digest

## Conventions

- Prose: en-GB; commits `ID: summary` with a `Verify:` line
- Naming: IDs `UVT-n`; files kebab-case.ts; units in identifiers

## Signed

- Owner (delegated, not reviewed): Joe, 2026-11-26 — see PLAN-11, UVT-7, UVT-8

Changes above this line are decisions.
