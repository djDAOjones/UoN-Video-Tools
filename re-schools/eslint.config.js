import { A11Y_HARNESS_FILES, layers, toolConfig } from '../eslint.base.js' // the repository's base config (UVT-3), the import boundaries in it

/**
 * The RE in Schools Video Tool's ESLint config (UVT-12): the base every folder
 * extends, with this tool's ignores and the root's layers it takes up, as Name
 * Graphics does: the escapes, the accessibility pack's jsx-a11y fragment and
 * React's hook rules; and, since UVT-13, the pack's copied harness in
 * `tests/a11y/` under the layer scoped to it, its tools in `tools/` linted
 * upstream as Name Graphics' are.
 */
export default toolConfig({
  tsconfigRootDir: import.meta.dirname,
  ignores: ['dist/**', 'dist-xerte/**', 'node_modules/**', 'public/**', 'tools/**'],
  layers: [
    layers.escapes(),
    layers.jsxA11y(),
    layers.reactHooks(),
    layers.a11yHarness(), // the a11y pack's copied harness in tests/a11y/, never edited (UVT-7)
    {
      // its TypeScript files read by ESLint's project service in their own
      // project, tests/a11y/tsconfig.json; the layer keeps type-checked rules off
      files: A11Y_HARNESS_FILES.filter((f) => f.endsWith('.ts')).map((f) => `tests/a11y/${f}`),
      languageOptions: { parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname } },
    },
  ],
})
