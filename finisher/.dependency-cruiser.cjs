// V31-APP-PACK: the boundaries (lab/next-v31/app/README.md). Each area names what it may reach, an allowlist, so a folder
// or module nobody listed is a violation by default. Line 3, signed 2026-10-28 with "core plus adapters": players and
// exported code import only the core — the evaluation in src/core/ plus the adapters in src/adapters/, which import
// neither the editor nor a UI framework — never the editor or a UI framework. "Exported" is the exported artefact's
// code in src/exported/, not the editor's export orchestration. An area's rule is transitive, and each area also reaches
// the folder it lives in. The core rule decides the test runner too: src/core/ is Vitest's, the rest the browser's (the
// test split, signed 2026-11-11). The rules prove imports only: no callback isolation, purity, offline operation, size or rendering
// parity. A package's own imports are not followed (doNotFollow), so a package in PACKAGES vouches for itself.
//
// The Finisher (VH-250 step 8): `npm run check` runs this, and test/boundaries.test.ts proves each rule by a fault made
// by hand. The lists are the imports the code has today. The core is four folders that import each other, and
// `shared/core/` whole: a file there that names the browser is the core type check's to refuse (tsconfig.core.json). The
// Finisher has no player or exported code; the pack's two rules stay for the day it does. `types` is among the
// condition names, so a types-only export such as `vite/client` resolves (the parent's UVT-7). What the cruiser cannot
// see, the same test refuses in the source: a file named by `import.meta.glob`, by `new URL()` or by a name worked out as
// the page runs, and JSX outside the interface, which imports React unsaid.

// Signed 2026-11-11 (P-boundaries): the packages an area may import; a package added is a recorded decision, since a
// wrapper around a UI framework is invisible past its own front door. One list an area, so that Mediabunny, which the
// adapters need, is never the core's (VH-250 step 8). Tests in the core import their runners and are outside its rule.
const PACKAGES = {
  core: [],
  adapters: ['mediabunny'],
  ui: ['@carbon/react', 'react', 'react-dom'],
};

// The core's folders are the ones tsconfig.core.json includes; the test holds the two lists together.
const CORE = ['config', 'audio', 'core', 'i18n'];
const ADAPTERS = ['adapters', 'offline'];
const UI = ['ui'];

const literal = (name) => name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const own = (...folders) => `^src/(${folders.join('|')})/`;
const shared = (...folders) => `^\\.\\./shared/(${folders.join('|')})/`;
const packages = (names) => (names.length > 0 ? [`(^|/)node_modules/(${names.map(literal).join('|')})/`] : []);
// A test, or what only tests use: a helper beside them may import the runner, as they do.
const TESTS = '(\\.test\\.tsx?$|/test-helpers/)';

// The one thing the core reads outside itself and `shared/core/`: the Finisher's four generated language tables.
const TABLES = '^\\.\\./shared/i18n/tables/finisher-(staff|student)\\.(ms-MY|zh-Hans)\\.json$';

const CORE_REACH = [own(...CORE), shared('core'), TABLES, ...packages(PACKAGES.core)];
const ADAPTERS_REACH = [own(...CORE, ...ADAPTERS), shared('core', 'media'), TABLES, ...packages(PACKAGES.adapters)];

/**
 * The boundaries `npm run boundaries` checks over src/ and what it reaches: each area's allowlist, the page's two
 * entries, no test behind the page, no other tool, and no unresolvable import, with the resolver options that reach the root's one install.
 * The spike and acceptance pages are entries of their own: held from the other tools, and reached by no area.
 */
module.exports = {
  forbidden: [
    { name: 'core-reaches-only-core', severity: 'error', comment: 'the core (src/config, src/audio, src/core, src/i18n) reaches only itself, shared/core/, its four language tables and the packages listed above: no adapter, interface, editor, player, exported code, shared/media/, other folder or UI framework', from: { path: own(...CORE), pathNot: TESTS }, to: { pathNot: CORE_REACH, reachable: true } },
    { name: 'adapters-reach-only-core-and-adapters', severity: 'error', comment: 'an adapter reaches only the core, adapters, shared/core/, shared/media/ and Mediabunny, so it is part of "core plus adapters"', from: { path: own(...ADAPTERS), pathNot: TESTS }, to: { pathNot: ADAPTERS_REACH, reachable: true } },
    { name: 'ui-reaches-only-core-and-ui', severity: 'error', comment: 'what draws the page reaches only itself, the core, React and Carbon: an adapter is handed to it by the page', from: { path: own(...UI), pathNot: TESTS }, to: { pathNot: [own(...UI), ...CORE_REACH, ...packages(PACKAGES.ui)], reachable: true } },
    { name: 'player-reaches-only-core-and-adapters', severity: 'error', comment: 'line 3: the player reaches only the core and adapters', from: { path: own('player'), pathNot: TESTS }, to: { pathNot: [own('player'), ...ADAPTERS_REACH], reachable: true } },
    { name: 'exported-reaches-only-core-and-adapters', severity: 'error', comment: 'line 3: exported code reaches only the core and adapters', from: { path: own('exported'), pathNot: TESTS }, to: { pathNot: [own('exported'), ...ADAPTERS_REACH], reachable: true } },
    { name: 'page-imports-only-the-areas', severity: 'error', comment: "src/main.ts and src/root.tsx join the areas: neither imports Mediabunny itself, nor a spike or acceptance page's code", from: { path: '^src/[^/]+\\.tsx?$', pathNot: '\\.d\\.ts$' }, to: { pathNot: [own(...CORE, ...ADAPTERS, ...UI), '^src/styles/[^/]+\\.s?css$', shared('core', 'media'), ...packages(PACKAGES.ui)] } },
    { name: 'no-test-behind-the-page', severity: 'error', comment: 'only a test imports a test or its helper: the area rules leave tests out, so one could carry a crossing into the page', from: { pathNot: TESTS }, to: { path: TESTS } },
    { name: 'no-other-tool', severity: 'error', comment: "outside this folder, src/ and the shared code it reaches import only shared/ and packages: no other tool (D9, the parent's rules)", from: {}, to: { path: '^\\.\\./', pathNot: '^\\.\\./(shared|node_modules)/' } },
    { name: 'no-unresolvable', severity: 'error', comment: 'an import the cruiser cannot resolve could hide a crossing', from: {}, to: { couldNotResolve: true } },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    tsPreCompilationDeps: true,
    exoticRequireStrings: ['vi.importActual', 'vi.importMock', 'vitest.importActual', 'vitest.importMock'],
    tsConfig: { fileName: 'tsconfig.json' },
    enhancedResolveOptions: { extensions: ['.ts', '.tsx', '.js', '.mjs'], exportsFields: ['exports'], conditionNames: ['import', 'browser', 'types', 'default'] },
  },
};
