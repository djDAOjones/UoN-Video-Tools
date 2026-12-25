// Tests for the import-boundary rule (UVT-1, D9), run by `node --test` in the root gate.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync } from 'node:fs'
import { basename, join, relative } from 'node:path'
import { pathToFileURL } from 'node:url'
import { ESLint } from 'eslint'
import ts from 'typescript'
import tseslint from 'typescript-eslint'
import { ROOT, boundaries, crossing, globCrossing, leavesCore } from '../eslint.boundaries.js'

const at = (rel) => join(ROOT, rel)

test('shared/ imports from no tool', () => {
  assert.deepEqual(crossing(at('shared/core/a.ts'), '../../finisher/src/core/logger'), {
    from: 'shared',
    to: 'finisher',
  })
  assert.deepEqual(crossing(at('shared/a.ts'), '../name-graphics/src/x'), {
    from: 'shared',
    to: 'name-graphics',
  })
  assert.equal(crossing(at('shared/core/a.ts'), './logger'), null)
})

test('no tool imports from another', () => {
  assert.deepEqual(crossing(at('finisher/src/a.ts'), '../../name-graphics/src/b'), {
    from: 'finisher',
    to: 'name-graphics',
  })
  assert.deepEqual(
    crossing(at('name-graphics/src/a.ts'), '../../finisher/src/core/logger.ts?raw'),
    { from: 'name-graphics', to: 'finisher' },
  )
})

test('a tool may import its own files, shared/, the root and packages', () => {
  assert.equal(crossing(at('finisher/src/a.ts'), './b'), null)
  assert.equal(crossing(at('finisher/src/a.ts'), '../../shared/core/logger'), null)
  assert.equal(crossing(at('name-graphics/eslint.config.js'), '../eslint.boundaries.js'), null)
  assert.equal(crossing(at('finisher/src/a.ts'), 'mediabunny'), null)
})

test('ESLint reports a crossing in JavaScript and TypeScript, import type included', async () => {
  const eslint = new ESLint({
    cwd: ROOT,
    overrideConfigFile: true,
    overrideConfig: [
      { files: ['**/*.ts'], languageOptions: { parser: tseslint.parser } },
      boundaries,
    ],
  })
  const lint = async (code, rel) =>
    (await eslint.lintText(code, { filePath: at(rel) }))[0].messages.map((m) => m.ruleId)
  assert.deepEqual(
    await lint("import { a } from '../../name-graphics/src/a.js'\n", 'finisher/src/x.js'),
    ['uvt/boundaries'],
  )
  assert.deepEqual(await lint("export * from '../finisher/src/a'\n", 'shared/x.js'), [
    'uvt/boundaries',
  ])
  assert.deepEqual(
    await lint("const m = import('../../finisher/src/a.js')\n", 'shared/core/x.js'),
    ['uvt/boundaries'],
  )
  assert.deepEqual(
    await lint(
      "import type { A } from '../../finisher/src/a'\nexport type B = A\n",
      'name-graphics/src/x.ts',
    ),
    ['uvt/boundaries'],
  )
  assert.deepEqual(
    await lint("import { a } from '../../shared/core/a.js'\nexport { a }\n", 'finisher/src/x.js'),
    [],
  )
})

test('shared/core/ imports nothing outside itself, and only its tests import Vitest', () => {
  const core = at('shared/core/a.ts')
  const nested = at('shared/core/language/a.ts')
  for (const specifier of ['react', 'react-dom/client', '@carbon/react', 'mediabunny', 'node:fs', 'vitest', '../ui/status-line', '../core-extras/a', '../../eslint.base.js'])
    assert.equal(leavesCore(core, specifier), true, specifier)
  assert.equal(leavesCore(nested, '../../i18n/csv'), true)
  assert.equal(leavesCore(core, './logger'), false)
  assert.equal(leavesCore(nested, '../redact'), false)
  assert.equal(leavesCore(at('shared/core/a.test.ts'), 'vitest'), false)
  assert.equal(leavesCore(at('shared/core/a.test.ts'), 'react'), true)
  assert.equal(leavesCore(at('shared/ui/a.tsx'), 'react'), false, 'the layer is the core alone')
  assert.equal(leavesCore(at('finisher/src/core/a.ts'), 'react'), false, "a tool's own core is its own")
})

test('a parent folder written in percent codes is still a parent folder, as Node reads it (UVT-53)', () => {
  const core = at('shared/core/a.ts')
  for (const specifier of ['./%2e%2e/brand/packs.mjs', './%2E%2E/brand/packs.mjs', './.%2e/brand/packs.mjs', './%2e%2e%2fbrand/packs.mjs', './..\\brand/packs.mjs'])
    assert.equal(leavesCore(core, specifier), true, specifier)
  assert.equal(leavesCore(at('shared/core/language/a.ts'), './%2e%2e/redact'), false, 'still inside the core')
  assert.equal(leavesCore(core, './a%20b.ts'), false)
  assert.equal(leavesCore(core, './100%.ts'), false)
  const toFinisher = { from: 'shared', to: 'finisher' }
  assert.deepEqual(crossing(at('shared/ui/a.ts'), './%2e%2e/%2e%2e/finisher/src/a.js'), toFinisher)
  assert.deepEqual(crossing(at('shared/ui/a.ts'), '../../%66inisher/src/a.js'), toFinisher)
  assert.deepEqual(crossing(at('finisher/src/a.ts'), './%2e%2e/../name-graphics/src/b.js'), { from: 'finisher', to: 'name-graphics' })
  assert.equal(crossing(at('finisher/src/a.ts'), './%2e%2e/test/b.js'), null)
  // Codex's case: a whole address, which Node loads too.
  const address = pathToFileURL(ROOT).href
  for (const specifier of [`${address}/shared/%2e%2e/finisher/a.mjs`, ` ${address.replace('file:', 'FILE:')}/finisher/a.mjs`])
    assert.deepEqual(crossing(at('shared/brand/packs.mjs'), specifier), toFinisher, specifier)
  assert.equal(crossing(at('shared/brand/packs.mjs'), `${address}/shared/i18n/csv.ts`), null)
  // The checkout's own folders in their other case, which a Mac's disk takes for the same.
  const swapped = pathToFileURL(ROOT.replace(/[a-z]/gi, (c) => (c === c.toUpperCase() ? c.toLowerCase() : c.toUpperCase()))).href
  assert.deepEqual(crossing(at('shared/brand/packs.mjs'), `${swapped}/shared/%2e%2e/finisher/a.mjs`), toFinisher)
})

test("a glob's pattern is judged by the folder it starts from (UVT-53)", () => {
  const kit = at('shared/ui/a.ts')
  const toFinisher = { from: 'shared', to: 'finisher' }
  assert.deepEqual(globCrossing(kit, '../../finisher/src/*.ts'), toFinisher)
  assert.deepEqual(globCrossing(kit, '../*/../../finisher/src/*.ts'), toFinisher)
  assert.deepEqual(globCrossing(kit, '../../FINISHER/a.ts'), toFinisher, "Vite's `caseSensitive: false` finds it")
  assert.deepEqual(globCrossing(at('finisher/src/a.ts'), '../../name-graphics/src/*.ts'), { from: 'finisher', to: 'name-graphics' })
  // The repository's own folder in its other case, by which a pattern may leave it and come back in.
  const swapped = basename(ROOT).replace(/[a-z]/gi, (c) => (c === c.toUpperCase() ? c.toLowerCase() : c.toUpperCase()))
  // A top folder the pattern leaves open, the build's root, any folder on the disk, a way up out of an alias.
  for (const pattern of ['../../*/src/a.ts', '../../{finisher,lobby}/a.ts', '../../[f]inisher/a.ts', '../../../*/finisher/a.ts', '/../finisher/a.ts', '/src/a.ts', '**/a.ts', '@brand/../../../finisher/a.ts', '../../"finisher"/a.ts', `../../../${swapped}/finisher/a.ts`, './a|b.ts', `${pathToFileURL(ROOT).href}/finisher/a.ts`, `${pathToFileURL(ROOT).href}/shared/../finisher/*.ts`, undefined])
    assert.equal(globCrossing(kit, pattern), 'unread', String(pattern))
  for (const pattern of ['./parts/*', '../**/*.{ts,tsx}', '../../tests/a11y/page-kit/*', '!../../finisher/**', '@brand/styles.ts'])
    assert.equal(globCrossing(kit, pattern), null, pattern)
  assert.equal(globCrossing(at('name-graphics/src/config/a.ts'), '../../../shared/brand/*/styles.ts'), null)
  assert.equal(globCrossing(at('scripts/a.mjs'), '../*/package.json'), null, "the root's own files are held to nothing, as by an import")
})

/**
 * Lints text as a file of the repository, under the root's own config. The file must exist: the type-checked rules
 * read it through the TypeScript project that holds it, with this text in place of its own.
 */
const rootEslint = new ESLint({ cwd: ROOT })
const probe = async (code, rel) => {
  const [result] = await rootEslint.lintText(code, { filePath: at(rel) })
  assert.ok(result, `${rel} is linted`)
  assert.deepEqual(result.messages.filter((m) => m.fatal), [], `${rel} is parsed`)
  return result.messages.map((m) => m.ruleId)
}

test("the root's lint holds the core to itself: a probe fails, and passes when removed", async () => {
  const file = 'shared/core/logger.ts'
  const clean = 'export const a = 1\n'
  assert.deepEqual(await probe(`import { useState } from 'react'\n${clean}export const b = useState\n`, file), ['uvt/boundaries'])
  assert.deepEqual(await probe(`import type { ButtonProps } from '@carbon/react'\n${clean}export type B = ButtonProps<'button'>\n`, file), ['uvt/boundaries'])
  assert.deepEqual(await probe(`export * from '../ui/status-line'\n${clean}`, file), ['uvt/boundaries'])
  assert.deepEqual(await probe('export const load = () => import(`react`)\n', file), ['uvt/boundaries'], 'a template with nothing filled in')
  // Codex's cases: a glob, whatever its options or root make it reach, and a file name worked out as the page runs.
  for (const code of [
    "export const csv = import.meta.glob('../i18n/csv.ts', { eager: true })\n",
    "export const tables = import.meta.glob('./*.json', { base: '../i18n/tables', eager: true })\n",
    'export const load = (name: string) => import(`../i18n/tables/${name}.json`)\n',
  ])
    assert.ok((await probe(code, file)).includes('uvt/boundaries'), code)
  assert.deepEqual(await probe(`export * from './%2e%2e/brand/packs.mjs'\n${clean}`, file), ['uvt/boundaries'], 'an encoded parent folder')
  assert.deepEqual(await probe(clean, file), [])
})

test("the root's lint reads what Vitest's own imports name: a probe fails, and passes when removed (UVT-53)", async () => {
  const core = 'shared/core/logger.test.ts'
  const vitest = "import { vi } from 'vitest'\n"
  const refused = async (line, file) =>
    assert.ok((await probe(`${vitest}${line}\n`, file)).includes('uvt/boundaries'), `${file}: ${line}`)
  const allowed = async (line, file) =>
    assert.ok(!(await probe(`${vitest}${line}\n`, file)).includes('uvt/boundaries'), `${file}: ${line}`)
  for (const line of [
    "export const a = await vi.importActual('react')",
    "export const a = await vi.importMock('react')",
    "export const a = await vi.importActual<object>('../ui/status-line')",
    "export const a = await vi.importActual('./%2e%2e/brand/packs.mjs')",
    // A name the rule cannot read, and the method taken any way but one call.
    "export const a = await vi.importActual('react' as string)",
    "export const a = await vi['importActual']('react')",
    "export const a = await vi[`import${'Actual'}` as const]('react')",
    "export const a = await vi['import' + 'Mock']('react')",
    "const load = vi.importActual\nexport const a = await load('react')",
    "const { importMock: load } = vi\nexport const a = await load('react')",
    "export const a = await vi.importActual.call(vi, 'react')",
  ])
    await refused(line, core)
  await refused("export const a = await vi.importActual('../../finisher/src/main')", 'shared/ui/progress-bar.test.tsx')
  // Its object under another name, or in the whole module's.
  for (const line of ["import { vi as v } from 'vitest'\nexport const a = await v[`import${'Actual'}`]('react')", "import * as all from 'vitest'\nexport const a = await all.vi[`import${'Actual'}`]('react')"])
    assert.ok((await probe(`${line}\n`, core)).includes('uvt/boundaries'), line)
  await allowed("export const a = await vi.importActual<object>('./redact')", core)
  await allowed("export const a = vi['fn']()", core)
  // An alias stands for a folder this rule is not told of, so a way up out of it is refused, coded or not, by an import too.
  for (const line of [
    "export const a = await vi.importActual('@brand/../../../finisher/scripts/verdict.mjs')",
    "export const a = await vi.importMock('@brand/%2e%2e/../../finisher/scripts/verdict.mjs')",
    "export const a = await import('@brand/../../../finisher/scripts/verdict.mjs')",
  ])
    await refused(line, 'shared/ui/progress-bar.test.tsx')
  // Vite's root: this file's, or that of the tool that runs shared/'s tests as its own.
  for (const method of ['Actual', 'Mock'])
    for (const file of ['shared/ui/progress-bar.test.tsx', core])
      await refused(`export const a = await vi.import${method}('/README.md?raw')`, file)
  await allowed("export const a = await vi.importActual('@brand/styles')", 'shared/ui/progress-bar.test.tsx')
  await allowed("export const a = await vi.importActual('react')", 'shared/ui/progress-bar.test.tsx')
})

test("the root's lint reads a glob outside the core too: a probe fails, and passes when removed (UVT-53)", async () => {
  const file = 'shared/ui/status-line.tsx'
  const refused = async (call) => assert.ok((await probe(`export const a = ${call}\n`, file)).includes('uvt/boundaries'), call)
  const allowed = async (call) => assert.ok(!(await probe(`export const a = ${call}\n`, file)).includes('uvt/boundaries'), call)
  // Each of these but the last two was seen to bring the tool's code in, by Vite.
  for (const call of [
    "import.meta.glob('../../finisher/src/*.ts')",
    'import.meta.glob(`../../finisher/src/*.ts`)',
    "import.meta.glob(['./*.ts', '../../finisher/src/*.ts'])",
    "import.meta.glob('../../{finisher,x}/src/*.ts')",
    "import.meta.glob('./main.ts', { base: '../../finisher/src' })",
    "import.meta.glob('../../finisher/src/*.ts' as const)",
    "(import.meta as any).glob('../../finisher/src/*.ts')",
    "import.meta.glob!('../../finisher/src/*.ts')",
    "import.meta.glob('./main.ts', { ...{ base: '../../finisher/src' } })",
    'import.meta.glob(...[])',
  ])
    await refused(call)
  await allowed("import.meta.glob('./parts/*', { eager: true, import: 'default' })")
  await allowed("import.meta.glob(['../**/*.{ts,tsx}', '!../**/*.test.ts'], { query: '?raw' })")
})

test("the root's lint judges the page kit's TSX: jsx-a11y's strict set, React's hook rules, the escape and type-checked rules", async () => {
  const file = 'shared/ui/status-line.tsx'
  const clean = 'export const A = () => <p>Hi</p>\n'
  // Allowed by jsx-a11y's recommended set, refused by its strict one.
  assert.deepEqual(await probe(`${clean}export const B = () => <div role="tabpanel" tabIndex={0}>Hi</div>\n`, file), ['jsx-a11y/no-noninteractive-tabindex'])
  assert.deepEqual(
    await probe(`import { useState } from 'react'\nexport function B({ on }: { on: boolean }) {\n  if (!on) return null\n  const [n] = useState(0)\n  return <p>{n}</p>\n}\n`, file),
    ['react-hooks/rules-of-hooks'],
  )
  assert.deepEqual(await probe(`${clean}export const first = (list: string[]) => list[0]!\n`, file), ['@typescript-eslint/no-non-null-assertion'])
  assert.deepEqual(await probe(`${clean}async function go(): Promise<void> {}\ngo()\n`, file), ['@typescript-eslint/no-floating-promises'])
  assert.deepEqual(await probe(clean, file), [])
})

test("the page kit is in the root's page project and not in shared/'s engine one, and one of them reads every file of shared/", () => {
  const files = (config) => {
    const host = { ...ts.sys, onUnRecoverableConfigFileDiagnostic: (d) => assert.fail(String(d.messageText)) }
    return new Set(ts.getParsedCommandLineOfConfigFile(at(config), {}, host).fileNames.map((f) => relative(ROOT, f)))
  }
  const page = files('tsconfig.json')
  const engine = files('shared/tsconfig.json')
  assert.ok(ts.readConfigFile(at('shared/tsconfig.json'), ts.sys.readFile).config.exclude.includes('ui'), "a .ts file of the kit's too")
  assert.ok(page.has('shared/ui/status-line.tsx') && !engine.has('shared/ui/status-line.tsx'))
  assert.ok(engine.has('shared/core/logger.ts') && !page.has('shared/core/logger.ts'))
  const sources = readdirSync(at('shared'), { encoding: 'utf8', recursive: true })
    .filter((f) => /\.tsx?$/.test(f))
    .map((f) => join('shared', f))
  assert.ok(sources.length > 0)
  for (const f of sources) assert.equal(Number(page.has(f)) + Number(engine.has(f)), 1, `${f} is read by one project`)
})
