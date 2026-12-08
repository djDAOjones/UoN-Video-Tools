import { layers, toolConfig } from '../eslint.base.js' // the repository's base config (UVT-3), the import boundaries in it

/**
 * The RE in Schools Video Tool's ESLint config (UVT-12): the base every folder
 * extends, with this tool's ignores and the root's layers it takes up, as Name
 * Graphics does: the escapes, the accessibility pack's jsx-a11y fragment and
 * React's hook rules.
 */
export default toolConfig({
  tsconfigRootDir: import.meta.dirname,
  ignores: ['dist/**', 'node_modules/**', 'public/**'],
  layers: [layers.escapes(), layers.jsxA11y(), layers.reactHooks()],
})
