/**
 * What `npm run boundaries` holds each area of `src/` to (VH-250 step 8). The
 * gate runs it over the real code, which passes; a rule that refused nothing
 * would pass there too. So the same command and rules run here over a small
 * tree made for the purpose, laid out as this repository is: legal imports
 * that must pass, and one fault by hand for each thing a rule refuses.
 *
 * The cruiser reads import statements. The other ways a file can bring
 * another in are read from the source here, in `src/`, in each shared file the
 * cruiser finds it reaches and in `test/` and `tests/`, which the cruiser does
 * not read at all, and held to where they are today (VH-266, VH-269).
 */

import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, posix, resolve, sep } from 'node:path'
import ts from 'typescript'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

const ROOT = resolve(import.meta.dirname, '..')
const CRUISER = resolve(ROOT, '../node_modules/dependency-cruiser/bin/dependency-cruiser.mjs')

const CORE_RULE = 'core-reaches-only-core'
const ADAPTERS_RULE = 'adapters-reach-only-core-and-adapters'
const UI_RULE = 'ui-reaches-only-core-and-ui'
const PAGE_RULE = 'page-imports-only-the-areas'
const TOOL_RULE = 'no-other-tool'
const TEST_RULE = 'no-test-behind-the-page'

/** The core's folders as its type check names them, so the two lists cannot part. */
const CORE_FOLDERS = (
  ts.readConfigFile(resolve(ROOT, 'tsconfig.core.json'), (path) => ts.sys.readFile(path)).config as { include: string[] }
).include

/** The folders of `src/` no area holds: two sets of pages the gate's visitors never load, and two with no code. */
const UNHELD = ['src/acceptance', 'src/assets', 'src/spike', 'src/styles']

/** Every other folder of `src/`, read from the disk, so a new one is held or this test fails. */
const HELD_FOLDERS = readdirSync(resolve(ROOT, 'src'), { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => `src/${entry.name}`)
  .filter((folder) => !UNHELD.includes(folder))

const read = (...paths: string[]): string =>
  paths.map((path, index) => `import * as read${index} from '${path}'\nexport const held${index} = read${index}\n`).join('')

/** The files a legal tree holds. Each imports what its area may, so none may be reported. */
const LEGAL: Record<string, string> = {
  'src/config/settings.ts': read('../i18n/words', '../../../shared/core/logger'),
  'src/audio/level.ts': read('../config/settings', '../../../shared/core/logger'),
  'src/core/decide.ts': read('../audio/level', '../../../shared/core/logger'),
  'src/core/decide.test.ts': read('vitest', '../adapters/job'),
  'src/core/interface/say.ts': read('../decide', '../../i18n/words', '../../../../shared/core/logger'),
  'src/i18n/words.ts': read(
    '../../../shared/core/logger',
    ...['staff', 'student'].flatMap((edition) =>
      ['ms-MY', 'zh-Hans'].map((tag) => `../../../shared/i18n/tables/finisher-${edition}.${tag}.json`),
    ),
  ),
  'src/adapters/test-helpers/words.ts': read('vitest'),
  'src/adapters/job.test.ts': read('vitest', './test-helpers/words') + "export const real = () => vi.importActual('./job')\n",
  'src/adapters/job.ts': read('mediabunny', '../core/decide', '../offline/cache', '../../../shared/media/encode', '../../../shared/core/logger'),
  'src/offline/cache.ts': read('../config/settings'),
  'src/ui/page.tsx': read('@carbon/react', 'react', 'react-dom', '../core/interface/say', '../../../shared/core/logger'),
  'src/main.ts': read('./adapters/job', './core/decide', './offline/cache', './ui/page', '../../shared/media/encode') + "import './styles/app.css'\n",
  'src/root.tsx': read('react', 'react-dom', './ui/page'),
  'src/spike/try.ts': read('mediabunny', '../adapters/job', '../../../shared/media/encode'),
  'src/acceptance/run.ts': read('mediabunny', '../adapters/job'),
  'src/styles/app.css': '',
  '../shared/core/logger.ts': 'export const log = 1\n',
  '../shared/media/encode.ts': read('mediabunny', '../core/logger'),
}

/**
 * What the faults reach for. Each imports nothing, so only where it lives can
 * refuse it: a stand-in that brought Mediabunny in would be refused for that.
 */
const TARGETS: Record<string, string> = {
  'src/adapters/plain.ts': 'export const plain = 1\n',
  'src/adapters/test-helpers/plain.ts': 'export const plain = 1\n',
  'src/offline/plain.ts': 'export const plain = 1\n',
  'src/spike/plain.ts': 'export const plain = 1\n',
  'src/ui/plain.ts': 'export const plain = 1\n',
  'src/styles/plain.ts': 'export const plain = 1\n',
  'src/ui/plain.test.tsx': 'export const plain = 1\n',
  '../shared/media/plain.ts': 'export const plain = 1\n',
  '../shared/ui/button.ts': 'export const button = 1\n',
  // Its glob brings the page kit into the adapter that imports it, and the cruiser sees neither.
  '../shared/media/globbed.ts': "export const kit = import.meta.glob('../ui/button.ts', { eager: true })\n",
  'src/adapters/globbing.ts': read('../../../shared/media/globbed'),
  '../shared/i18n/register.json': '{}\n',
  '../shared/i18n/tables/name-graphics.ms-MY.json': '{}\n',
  '../name-graphics/src/core/graphic.ts': 'export const graphic = 1\n',
  '../re-schools/src/lesson.ts': 'export const lesson = 1\n',
}

interface Fault {
  what: string
  at: string
  code: string
  /** Every rule that must report this file, and no other may. */
  rules: string[]
}

/** The faults that hold for each of the core's folders alike. */
const coreFaults = (folder: string): Fault[] => [
  { what: 'shared/media/', at: `${folder}/media.ts`, code: read('../../../shared/media/plain'), rules: [CORE_RULE] },
  { what: 'the page’s drawing', at: `${folder}/drawing.ts`, code: read('../ui/plain'), rules: [CORE_RULE] },
  { what: 'an adapter', at: `${folder}/adapter.ts`, code: read('../adapters/plain'), rules: [CORE_RULE] },
  { what: 'offline code', at: `${folder}/offline.ts`, code: read('../offline/plain'), rules: [CORE_RULE] },
  { what: 'Mediabunny', at: `${folder}/package.ts`, code: read('mediabunny'), rules: [CORE_RULE] },
  { what: 'React', at: `${folder}/react.ts`, code: read('react'), rules: [CORE_RULE] },
  { what: 'the shared page kit', at: `${folder}/kit.ts`, code: read('../../../shared/ui/button'), rules: [CORE_RULE] },
  { what: 'the register behind its tables', at: `${folder}/register.ts`, code: read('../../../shared/i18n/register.json'), rules: [CORE_RULE] },
  { what: 'another tool', at: `${folder}/tool.ts`, code: read('../../../name-graphics/src/core/graphic'), rules: [CORE_RULE, TOOL_RULE] },
]

const FAULTS: Fault[] = [
  ...CORE_FOLDERS.flatMap(coreFaults),
  { what: 'a type alone from Mediabunny', at: 'src/core/type.ts', code: "import type { Input } from 'mediabunny'\nexport type Source = Input\n", rules: [CORE_RULE] },
  { what: 'an adapter as it runs', at: 'src/core/late.ts', code: "export const load = () => import('../adapters/plain')\n", rules: [CORE_RULE] },
  { what: 'an adapter through the core’s own file', at: 'src/core/interface/through.ts', code: read('../adapter'), rules: [CORE_RULE] },
  { what: 'another tool’s language table', at: 'src/i18n/table.ts', code: read('../../../shared/i18n/tables/name-graphics.ms-MY.json'), rules: [CORE_RULE] },
  { what: 'the page’s drawing', at: 'src/adapters/drawing.ts', code: read('../ui/plain'), rules: [ADAPTERS_RULE] },
  { what: 'Carbon', at: 'src/adapters/carbon.ts', code: read('@carbon/react'), rules: [ADAPTERS_RULE] },
  { what: 'another tool', at: 'src/adapters/tool.ts', code: read('../../../re-schools/src/lesson'), rules: [ADAPTERS_RULE, TOOL_RULE] },
  { what: 'the page’s drawing', at: 'src/offline/drawing.ts', code: read('../ui/plain'), rules: [ADAPTERS_RULE] },
  { what: 'Mediabunny', at: 'src/ui/package.ts', code: read('mediabunny'), rules: [UI_RULE] },
  { what: 'an adapter', at: 'src/ui/adapter.ts', code: read('../adapters/plain'), rules: [UI_RULE] },
  { what: 'shared/media/', at: 'src/ui/media.ts', code: read('../../../shared/media/plain'), rules: [UI_RULE] },
  { what: 'the page’s drawing', at: 'src/player/drawing.ts', code: read('../ui/plain'), rules: ['player-reaches-only-core-and-adapters'] },
  { what: 'React', at: 'src/exported/react.ts', code: read('react'), rules: ['exported-reaches-only-core-and-adapters'] },
  { what: 'Mediabunny', at: 'src/entry.ts', code: read('mediabunny'), rules: [PAGE_RULE] },
  { what: 'a spike page’s code', at: 'src/entry-spike.ts', code: read('./spike/plain'), rules: [PAGE_RULE] },
  { what: 'code kept with the stylesheets', at: 'src/entry-styles.ts', code: read('./styles/plain'), rules: [PAGE_RULE] },
  { what: 'a test', at: 'src/entry-test.ts', code: read('./ui/plain.test'), rules: [TEST_RULE] },
  { what: 'a test', at: 'src/ui/bridge.ts', code: read('./plain.test'), rules: [TEST_RULE] },
  { what: 'a test’s helper', at: 'src/adapters/helped.ts', code: read('./test-helpers/plain'), rules: [TEST_RULE] },
  { what: 'another tool, by Vitest’s own import,', at: 'src/core/actual.test.ts', code: "export const other = await vi.importActual('../../../name-graphics/src/core/graphic')\n", rules: [TOOL_RULE] },
  { what: 'another tool, by Vitest’s mock import,', at: 'src/core/mocked.test.ts', code: "export const other = await vi.importMock('../../../name-graphics/src/core/graphic')\n", rules: [TOOL_RULE] },
  { what: 'another tool, by Vitest’s own import under its other name,', at: 'src/core/actual-named.test.ts', code: "export const other = await vitest.importActual('../../../name-graphics/src/core/graphic')\n", rules: [TOOL_RULE] },
  { what: 'another tool, by Vitest’s mock import under its other name,', at: 'src/core/mocked-named.test.ts', code: "export const other = await vitest.importMock('../../../name-graphics/src/core/graphic')\n", rules: [TOOL_RULE] },
  { what: 'another tool, in a test’s helper,', at: 'src/adapters/test-helpers/tool.ts', code: read('../../../../name-graphics/src/core/graphic'), rules: [TOOL_RULE] },
  { what: 'another tool', at: 'src/spike/tool.ts', code: read('../../../name-graphics/src/core/graphic'), rules: [TOOL_RULE] },
  { what: 'another tool, in a test,', at: 'src/core/tool.test.ts', code: read('../../../name-graphics/src/core/graphic'), rules: [TOOL_RULE] },
  { what: 'a file that is not there', at: 'src/spike/lost.ts', code: read('./nowhere'), rules: ['no-unresolvable'] },
  // Reported in the shared file itself, which the spike page only leads to.
  { what: 'another tool, from shared code,', at: '../shared/media/stray.ts', code: read('../../name-graphics/src/core/graphic'), rules: [TOOL_RULE] },
]

/** Where the source names a file the cruiser cannot see: the whole list today, by file and by what it names. */
const NAMED: Record<string, string[]> = {
  'src/main.ts': ['./adapters/job.worker.ts'],
  'src/ui/brand-assets.ts': [
    '../../../shared/brand/uon/assets/logo.{svg,png}',
    '../../../shared/brand/uon/assets/lora-bold.woff2',
  ],
}
/** The pages of their own, the tests and their helpers, which may name any file of `src/` or `shared/`. */
const OWN = /^src\/(acceptance|spike)\/|\.test\.tsx?$|\/test-helpers\//
const TEST = /\.test\.tsx?$|\/test-helpers\//

/** What a file of `src/`, `test/` or `tests/`, or a shared file `src/` reaches, brings in unseen by the cruiser, where it may not. */
function unseen(path: string, text: string): string[] {
  const found: string[] = []
  if (path.endsWith('.tsx') && !TEST.test(path) && !/^(src|\.\.\/shared)\/ui\//.test(path) && path !== 'src/root.tsx') found.push('JSX')
  const isMeta = (node: ts.Node | undefined, name: string): boolean =>
    node !== undefined && ts.isPropertyAccessExpression(node) && ts.isMetaProperty(node.expression) && node.name.text === name
  /** A name written out, and one this file may use. */
  const mayName = (node: ts.Expression | undefined): boolean => {
    if (node === undefined || !ts.isStringLiteralLike(node)) return false
    if (!OWN.test(path)) return NAMED[path]?.includes(node.text) ?? false
    // Vite reads `/` as the project's root, not this file's folder.
    if (!node.text.startsWith('.')) return false
    return /^(src|\.\.\/shared)\//.test(posix.normalize(posix.join(posix.dirname(path), node.text)))
  }
  /** A glob's options written out, with no `base`, which moves where its name starts from. */
  const isPlain = (options: ts.Expression | undefined): boolean =>
    options === undefined ||
    (ts.isObjectLiteralExpression(options) &&
      options.properties.every(
        (property) => ts.isPropertyAssignment(property) && ts.isIdentifier(property.name) && property.name.text !== 'base',
      ))
  /**
   * Vitest's own import or mock import called outright with a name written out, by the two names the cruiser follows it
   * under. None in `test/` or `tests/`, where the cruiser follows nothing.
   */
  const isVitestCall = ({ parent: callee }: ts.Node): boolean =>
    !/^tests?\//.test(path) &&
    ts.isPropertyAccessExpression(callee) &&
    /^(vi|vitest)\.\w+$/.test(callee.getText()) &&
    ts.isCallExpression(callee.parent) &&
    callee.parent.expression === callee &&
    callee.parent.arguments[0] !== undefined &&
    ts.isStringLiteralLike(callee.parent.arguments[0])
  const visit = (node: ts.Node): void => {
    if (ts.isCallExpression(node)) {
      const [first, second] = node.arguments
      if (node.expression.kind === ts.SyntaxKind.ImportKeyword && !(first && ts.isStringLiteralLike(first))) found.push('import()')
      if (isMeta(node.expression, 'glob') && !(mayName(first) && isPlain(second))) found.push('import.meta.glob')
    }
    // Named in any way but that one call, either may be kept under another name and called where neither check looks.
    if ((ts.isIdentifier(node) || ts.isStringLiteralLike(node)) && /^import(Actual|Mock)$/.test(node.text) && !isVitestCall(node)) found.push('vi.import')
    // The loader of Node's older modules, which Vitest hands every test, takes any file, and may be kept under another name (VH-269).
    if ((ts.isIdentifier(node) || ts.isStringLiteralLike(node)) && /^(createR|r)equire$/.test(node.text)) found.push('require()')
    // A test's address is a file it reads as text, `index.html` say, which brings no code in.
    if (!TEST.test(path) && ts.isNewExpression(node) && isMeta(node.arguments?.[1], 'url') && !mayName(node.arguments?.[0])) found.push('new URL()')
    ts.forEachChild(node, visit)
  }
  visit(ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true))
  return found
}

const isCode = (path: string): boolean => /\.[cm]?[jt]sx?$/.test(path)

/** Every file of code in one of a tool's folders, by its path from the tool's own. */
const codeIn = (tool: string, folder: string): string[] =>
  readdirSync(resolve(tool, folder), { recursive: true, encoding: 'utf8' })
    .map((name) => posix.join(folder, ...name.split(sep)))
    .filter(isCode)

/** Every folder of a tool's own whose tests Vitest runs, `src/` with its code beside them. */
const FOLDERS = ['src', 'test', 'tests']

/** Every file of code the source check reads in a tool. */
const sourceOf = (tool: string): string[] => FOLDERS.flatMap((folder) => codeIn(tool, folder))

/** The accessibility checks' files that are not TypeScript: the pack's three and this tool's declarations. The lint reads them. */
const PACK_SCRIPTS = ['contrast', 'graphics', 'names', 'project'].map((name) => `tests/a11y/${name}.mjs`)

/** The shared code among the files a cruise reached. */
const sharedOf = (reached: string[]): string[] => reached.filter((path) => path.startsWith('../shared/') && isCode(path))

/** What the cruiser cannot see in those files of a tool, each by its path and form. */
const unseenIn = (tool: string, paths: string[]): string[] =>
  paths.flatMap((path) => unseen(path, readFileSync(resolve(tool, path), 'utf8')).map((what) => `${path}: ${what}`))

interface Cruise {
  modules: { source: string }[]
  summary: { violations: { from: string; rule: { name: string; severity: string } }[] }
}

/** What `npm run boundaries` finds from a tool's folder, by its own rules. */
function cruise(tool: string): Cruise {
  const run = spawnSync(
    process.execPath,
    [CRUISER, '--config', resolve(ROOT, '.dependency-cruiser.cjs'), '--output-type', 'json', 'src'],
    { cwd: tool, encoding: 'utf8', maxBuffer: 1 << 26 },
  )
  if (!run.stdout.startsWith('{')) throw new Error(`the cruiser did not run: ${run.stderr}`)
  return JSON.parse(run.stdout) as Cruise
}

/** A spike page's import, which only an area's own rule refuses, in each folder an area must hold. */
const HOLDS = HELD_FOLDERS.map((folder) => ({ folder, at: `${folder}/spike.ts`, code: read('../spike/plain') }))

let tree = ''
/** The made tool's folder in it. */
let tool = ''
/** Each file reported as an error, by its path from the made tool's folder, with the rules that reported it. */
const reported = new Map<string, string[]>()
let cruised: string[] = []

beforeAll(() => {
  tree = realpathSync(mkdtempSync(join(tmpdir(), 'finisher-boundaries-')))
  tool = join(tree, 'finisher')
  const put = (path: string, text: string): void => {
    const file = join(tool, path)
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, text)
  }
  for (const name of ['@carbon/react', 'mediabunny', 'react', 'react-dom', 'vitest']) {
    put(`../node_modules/${name}/package.json`, `${JSON.stringify({ name, version: '1.0.0', main: 'index.js' })}\n`)
    put(`../node_modules/${name}/index.js`, 'module.exports = {}\n')
  }
  for (const edition of ['staff', 'student'])
    for (const tag of ['ms-MY', 'zh-Hans']) put(`../shared/i18n/tables/finisher-${edition}.${tag}.json`, '{}\n')
  put('tsconfig.json', '{ "compilerOptions": { "module": "esnext", "moduleResolution": "bundler" } }\n')
  // Two tests the cruiser never reads, each bringing in another tool by a cast name.
  put('test/example.test.ts', "await import('../../name-graphics/src/core/version-line' as const)\n")
  put('tests/a11y/example.test.ts', "await import('../../../name-graphics/src/core/version-line' as const)\n")
  put('src/spike/stray.ts', read('../../../shared/media/stray'))
  for (const [path, text] of Object.entries({ ...LEGAL, ...TARGETS })) put(path, text)
  for (const { at, code } of [...FAULTS, ...HOLDS]) put(at, code)

  const result = cruise(tool)
  cruised = result.modules.map(({ source }) => source)
  for (const { from, rule } of result.summary.violations)
    if (rule.severity === 'error') reported.set(from, [...new Set([...(reported.get(from) ?? []), rule.name])].toSorted())
}, 30_000)

afterAll(() => {
  if (tree) rmSync(tree, { recursive: true, force: true })
})

describe('the import boundaries', () => {
  it.each(Object.keys(LEGAL))('pass the legal imports of %s', (path) => {
    expect(cruised).toContain(path)
    expect(reported.get(path)).toBeUndefined()
  })

  it.each(FAULTS)('refuse $what imported by $at', ({ at, rules }) => {
    expect(reported.get(at)).toEqual(rules.toSorted())
  })

  it.each(HOLDS)('hold every file of $folder', ({ at }) => {
    expect(reported.get(at)).toHaveLength(1)
  })

  it('leave nothing unseen in the source', () => {
    const files = sourceOf(ROOT)
    // Any other extension the lint and the type checks would pass by. The pack's four are named, so a fifth fails.
    expect(files.filter((path) => !/\.tsx?$/.test(path)).toSorted()).toEqual(PACK_SCRIPTS)
    expect(files).toEqual(expect.arrayContaining([...Object.keys(NAMED), 'test/boundaries.test.ts', 'tests/a11y/helpers.ts']))
    expect(unseenIn(ROOT, files)).toEqual([])
  })

  it('find a test in test/ or tests/ that brings in another tool (VH-269)', () => {
    const outside = sourceOf(tool).filter((path) => !path.startsWith('src/'))
    expect(unseenIn(tool, outside)).toEqual(['test/example.test.ts: import()', 'tests/a11y/example.test.ts: import()'])
  })

  it('leave nothing unseen in the shared code it reaches (VH-266)', () => {
    const shared = sharedOf(cruise(ROOT).modules.map(({ source }) => source))
    expect(shared).toContain('../shared/media/kept-range-frames.ts')
    expect(unseenIn(ROOT, shared)).toEqual([])
  }, 30_000)

  it('refuse the page kit brought into an adapter by a glob in the shared file it imports (VH-266)', () => {
    expect(reported.get('src/adapters/globbing.ts')).toBeUndefined()
    expect(unseenIn(tool, [...codeIn(tool, 'src'), ...sharedOf(cruised)])).toEqual(['../shared/media/globbed.ts: import.meta.glob'])
  })

  it.each([
    ['an import whose name is cast', 'src/core/interface/feedback.ts', "void import('../../ui/toggletip' as const)", 'import()'],
    ['an import whose name is worked out', 'src/ui/late.ts', 'export const load = (name: string) => import(`../adapters/${name}.ts`)', 'import()'],
    ['another tool by a glob', 'src/main.ts', "import.meta.glob('../../name-graphics/src/core/version-line.ts', { eager: true })", 'import.meta.glob'],
    ['another tool by a glob, in a page of its own', 'src/spike/cards.ts', "import.meta.glob('../../../name-graphics/src/core/version-line.ts')", 'import.meta.glob'],
    ['an adapter by a glob beside the two allowed', 'src/ui/brand-assets.ts', "import.meta.glob<string>('../adapters/*.ts')", 'import.meta.glob'],
    ['another tool by a glob’s base', 'src/spike/cards.ts', "import.meta.glob('./version-line.ts', { base: '../../../name-graphics/src/core', eager: true })", 'import.meta.glob'],
    ['a glob whose options are spread', 'src/spike/cards.ts', "const at = { base: '../../../name-graphics/src/core' }\nimport.meta.glob('./version-line.ts', { ...at })", 'import.meta.glob'],
    ['another tool, in a test, by a name that is cast', 'src/i18n/tables.test.ts', "await import('../../../name-graphics/src/i18n/en-GB' as const)", 'import()'],
    ['another tool, in a test, by a glob', 'src/i18n/tables.test.ts', "import.meta.glob('../../../name-graphics/src/i18n/*.ts')", 'import.meta.glob'],
    ['another tool, in a test, by Vitest’s import of a cast name', 'src/config/staff-words.test.ts', "await vi.importActual('../../../name-graphics/src/i18n/en-GB' as const)", 'vi.import'],
    ['another tool, in a test, by Vitest’s import under a name of the test’s own', 'src/config/staff-words.test.ts', "await runner.importActual('../../../name-graphics/src/i18n/en-GB')", 'vi.import'],
    ['another tool, in a test’s helper, by Vitest’s import bound to a name', 'src/adapters/test-helpers/version.ts', "const load = vitest.importActual.bind(vitest)\nexport const version = () => load('../../../../name-graphics/src/core/version-line.ts')", 'vi.import'],
    ['another tool, in a test, by Vitest’s import called through another call', 'src/config/staff-words.test.ts', "await vi.importMock.call(vi, '../../../name-graphics/src/i18n/en-GB')", 'vi.import'],
    ['another tool, in a test, by Vitest’s import kept under a name', 'src/config/staff-words.test.ts', "const load = vi.importActual\nawait load('../../../name-graphics/src/i18n/en-GB')", 'vi.import'],
    ['another tool, in a test, by Vitest’s import taken out of its object', 'src/config/staff-words.test.ts', "const { importActual: load } = vi\nawait load('../../../name-graphics/src/i18n/en-GB')", 'vi.import'],
    ['another tool, in a test, by Vitest’s import looked up by its text', 'src/config/staff-words.test.ts', "await vi['importMock']('../../../name-graphics/src/i18n/en-GB')", 'vi.import'],
    ['another tool, in a test, by Vitest’s import with no name given', 'src/config/staff-words.test.ts', 'await vi.importActual()', 'vi.import'],
    ['another tool, in a test the cruiser does not read, by Vitest’s import', 'test/screen-text.test.ts', "await vi.importActual('../../name-graphics/src/i18n/en-GB')", 'vi.import'],
    ['another tool, in a test under tests/, by Vitest’s import', 'tests/a11y/example.test.ts', "await vi.importActual('../../../name-graphics/src/i18n/en-GB')", 'vi.import'],
    ['another tool, in a test, by Node’s own loader', 'tests/a11y/example.test.ts', "process.getBuiltinModule('node:module').createRequire(import.meta.url)('../../../name-graphics/src/core/version-line.ts')", 'require()'],
    ['another tool, in a test, by the loader Vitest hands it, kept under a name', 'tests/a11y/example.test.ts', "const load = require\nload('../../../name-graphics/src/core/version-line.ts')", 'require()'],
    ['another tool by a glob from the root', 'src/spike/cards.ts', "import.meta.glob('/../name-graphics/src/core/version-line.ts')", 'import.meta.glob'],
    ['a list of globs', 'src/ui/brand-assets.ts', "import.meta.glob(['../adapters/*.ts'])", 'import.meta.glob'],
    ['an adapter by its address', 'src/ui/worker.ts', "new Worker(new URL('../adapters/job.worker.ts', import.meta.url))", 'new URL()'],
    ['React, unsaid, in an adapter', 'src/adapters/label.tsx', 'export const Label = () => <span />', 'JSX'],
    ['React, unsaid, in shared code', '../shared/media/label.tsx', 'export const Label = () => <span />', 'JSX'],
    ['the page kit by a name worked out, in shared code', '../shared/media/late.ts', 'export const load = (name: string) => import(`../ui/${name}.ts`)', 'import()'],
    ['React, unsaid, in offline code', 'src/offline/label.tsx', 'export const Label = () => <span />', 'JSX'],
  ])('refuse %s', (_what, path, code, form) => {
    expect(unseen(path, `${code}\n`)).toEqual([form])
  })

  it('are part of the gate', () => {
    const { scripts } = JSON.parse(ts.sys.readFile(resolve(ROOT, 'package.json')) ?? '{}') as {
      scripts: Record<string, string>
    }
    expect(scripts.boundaries).toBe('depcruise --config .dependency-cruiser.cjs src')
    expect(scripts.check?.split(' && ')).toContain('npm run boundaries')
  })
})
