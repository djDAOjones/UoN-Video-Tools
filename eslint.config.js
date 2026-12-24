import js from '@eslint/js'
import tseslint from 'typescript-eslint'
import { A11Y_HARNESS_FILES, layers, typeChecked } from './eslint.base.js'
import { boundaries } from './eslint.boundaries.js'

/**
 * The root's ESLint config, the parent's (UVT-1, UVT-2, UVT-3): the root's own
 * scripts and configs, `shared/`, the lobby's TS and TSX and the accessibility pack's
 * `tests/a11y/` (UVT-8). Each tool lints its own folder with its own config; the root gate
 * names its paths, so it never lints a tool's.
 */
export default tseslint.config(
  // tools/ is pm-skills' and the a11y pack's, linted upstream
  { ignores: ['finisher/**', 'name-graphics/**', 're-schools/**', 'tools/**', 'node_modules/**', '_site/**'] },
  js.configs.recommended,
  boundaries,
  {
    // shared/ is linted as strictly as each tool: type-checked against
    // shared/tsconfig.json, or for the page kit the root's tsconfig.json (UVT-25),
    // the base's rules (eslint.base.js, UVT-3).
    files: ['shared/**/*.{ts,tsx}'],
    extends: [typeChecked(import.meta.dirname)],
  },
  // The page kit and its proof page (UVT-25) under the rules its parts were written to in the tools
  // they came from: the escape rules and React's hook rules, beside jsx-a11y's
  // strict set, which the layer below gives every TSX file.
  layers.escapes(['shared/{ui,gallery}/**/*.{ts,tsx}']),
  layers.reactHooks(['shared/{ui,gallery}/**/*.tsx']),
  {
    // The lobby's TSX and its config and words (UVT-8, UVT-11), type-checked
    // against the root's tsconfig.json like shared/, its markup under
    // jsx-a11y's strict set: the lint method the accessibility pack credits
    // judges the source the page renders from.
    files: ['lobby/**/*.{ts,tsx}'],
    extends: [typeChecked(import.meta.dirname)],
  },
  layers.jsxA11y(),
  {
    files: ['**/*.mjs', '**/*.js'],
    languageOptions: {
      // Node's own globals, one at a time, as the tools declare them.
      globals: { console: 'readonly', process: 'readonly', URL: 'readonly' },
    },
  },
  // The a11y pack's copied harness in tests/a11y/, never edited (UVT-7, UVT-8),
  // as each tool takes it (VH-249, VNG-14).
  layers.a11yHarness(),
  {
    // its eight TypeScript files read by ESLint's project service in their own
    // project, tests/a11y/tsconfig.json; the layer keeps type-checked rules off
    files: A11Y_HARNESS_FILES.filter((f) => f.endsWith('.ts')).map((f) => `tests/a11y/${f}`),
    languageOptions: { parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname } },
  },
)
