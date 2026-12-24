// Tests for the import-boundary rule (UVT-1, D9), run by `node --test` in the root gate.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync } from 'node:fs'
import { join, relative } from 'node:path'
import { ESLint } from 'eslint'
import ts from 'typescript'
import tseslint from 'typescript-eslint'
import { ROOT, boundaries, crossing, leavesCore } from '../eslint.boundaries.js'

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
  assert.deepEqual(await probe(clean, file), [])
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
