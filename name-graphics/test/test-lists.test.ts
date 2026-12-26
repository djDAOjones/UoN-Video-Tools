/**
 * No test file is type-checked and never run, or run and never type-checked
 * (VNG-27). Three lists are compared, each taken from the program that acts
 * on it and never from the text of its globs: the files Git lists, what
 * Vitest and the accessibility gate's Playwright run, and what each
 * TypeScript project reads. A file that belongs to no runner here is refused
 * by name, so that one added tomorrow cannot pass the gate unread.
 *
 * `scripts/check-projects.mjs` proves some project reads each file of this
 * folder; it says nothing of what runs, or of the shared tests this gate runs.
 *
 * The files tried below are written to a temporary folder with copies of the
 * projects, for the compiler to find there; nothing is written in the tree.
 */

import { execFile, execFileSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, dirname, join, matchesGlob, relative, resolve, sep } from 'node:path'
import { pathToFileURL } from 'node:url'
import { promisify } from 'node:util'

import ts from 'typescript'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createVitest, type Vitest } from 'vitest/node'

const ROOT = resolve(import.meta.dirname, '..')
const REPOSITORY = resolve(ROOT, '..')
const { scripts } = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')) as { scripts: Record<string, string> }

/** The shared folders whose tests this gate runs, under this tool's build-time values. */
const SHARED = ['../shared/core', '../shared/brand']

/** The root's project that type-checks their `.test.ts` files, run by the root's own `typecheck`. */
const SHARED_PROJECT = '../shared/tsconfig.json'

/** Named as a test is, and none: the tests project's own configuration. By exact path, and nothing wider. */
const NO_TEST = 'tsconfig.test.json'

/** The accessibility pack's two specs for its other commands, `a11y:sample` and `--known-bad`, which the gate never starts. */
const OTHER_COMMANDS = ['tests/a11y/known-bad/known-bad.spec.ts', 'tests/a11y/sample.spec.ts']

/** What Vitest's list was before VNG-27, to show that each file tried below was missed or passed over. */
const LIST_BEFORE = [
  'test/**/*.test.ts',
  'src/**/*.test.ts',
  'src/core/**/*.test.tsx',
  '../shared/core/**/*.test.ts',
  '../shared/brand/**/*.test.ts',
]

/** `.test.`, `.spec.` or Vitest's type tests' `-d` forms, before the last extension or anywhere in a script's name. */
const MARKED = /\.(?:test|spec)(?:-d)?\.(?:[^.]+|.+\.[cm]?[jt]sx?)$/i
/** A script's near miss, which no runner takes: `.tests.`, `-test.`, `_spec.` and the like, or `tests.ts` alone. */
const NEARLY = /(?:^|[-._])(?:test|spec)s?(?:-d)?\.(?:.+\.)?[cm]?[jt]sx?$/i
const SCRIPT = /\.[cm]?[jt]sx?$/i

/** The environment without Git's own variables, which a hook sets and which would point Git elsewhere. */
const ENVIRONMENT = Object.fromEntries(Object.entries(process.env).filter(([name]) => !/^(?:GIT|A11Y)_/.test(name)))

/** What one file is compared against: its path is always from this folder, with forward slashes. */
interface Lists {
  runners: (path: string) => string[]
  projects: (path: string) => string[]
  read: (path: string) => string
  /** The names in the file's own folder. */
  beside: (path: string) => string[]
}

const named = (path: string, root: string): string => relative(root, resolve(path)).split(sep).join('/')

/** Each project `npm run typecheck` gives to the compiler with no flag that would loosen it, and the shared tests' own. */
const PROJECTS = [
  ...(scripts['typecheck'] ?? '').split(' && ').flatMap((run) => /^tsc --noEmit -p (\S+)$/.exec(run)?.[1] ?? []),
  SHARED_PROJECT,
].map((name) => (name.endsWith('.json') ? name : `${name}/tsconfig.json`))

/** The projects' file lists, as the compiler reads them for a copy of this folder at `root`. */
function projectsAt(root: string) {
  const lists = PROJECTS.map((name) => {
    const config = ts.getParsedCommandLineOfConfigFile(resolve(root, name), {}, {
      ...ts.sys,
      onUnRecoverableConfigFileDiagnostic: (fault) => {
        throw new Error(ts.flattenDiagnosticMessageText(fault.messageText, '\n'))
      },
    })
    if (!config) throw new Error(`no project ${name}`)
    const files = new Set(config.fileNames.map((path) => named(path, root)))
    return { name, files, checks: config.options.noCheck !== true, errors: config.errors }
  })
  return {
    errors: lists.flatMap(({ errors }) => errors.map((fault) => ts.flattenDiagnosticMessageText(fault.messageText, '\n'))),
    projects: (path: string) => lists.filter(({ files, checks }) => checks && files.has(path)).map(({ name }) => name),
  }
}

/** The part of a parsed file that TypeScript keeps out of its types: what a `@ts-nocheck`, in any case, sets to false. */
interface Directive {
  checkJsDirective?: { enabled: boolean }
}

const parsed = (path: string, text: string): ts.SourceFile & Directive =>
  ts.createSourceFile(path, text, ts.ScriptTarget.Latest)

const RUNNERS = ['vitest', '@playwright/test', 'node:test']
const STARTERS = ['it', 'test', 'describe', 'suite', 'bench']
/** What may follow a starter and still start a test, as in `it.each(rows)(name, run)`; `extend` and the hooks do not. */
const VARIANTS = ['only', 'skip', 'todo', 'fails', 'fail', 'fixme', 'each', 'for', 'skipIf', 'runIf', 'concurrent', 'sequential', 'shuffle', 'serial', 'parallel']

/** Every node of a file, a parent before its children; `into` says whether to go inside one. */
function* nodes(node: ts.Node, into: (node: ts.Node) => boolean = () => true): Generator<ts.Node> {
  yield node
  if (!into(node)) return
  const children: ts.Node[] = []
  ts.forEachChild(node, (child) => void children.push(child))
  for (const child of children) yield* nodes(child, into)
}

/**
 * Whether a file has tests of its own, however it takes the runner and
 * whatever it calls it. It has where it starts one as it loads, a callback
 * such as `forEach`'s included; or anywhere, if it exports nothing, since no
 * other file could then ask for them. A fixture, which only extends `test`,
 * and exported cases that a test file calls are neither.
 */
function startsTests(path: string, text: string): boolean {
  const source = parsed(path, text)
  const every = [...nodes(source)]
  const names = new Set(STARTERS)
  const isStarter = (called: ts.Expression): boolean => {
    if (ts.isIdentifier(called)) return names.has(called.text)
    if (ts.isPropertyAccessExpression(called)) {
      const member = called.name.text
      return STARTERS.includes(member) || (VARIANTS.includes(member) && isStarter(called.expression))
    }
    if (ts.isCallExpression(called)) return isStarter(called.expression)
    return ts.isTaggedTemplateExpression(called) && isStarter(called.tag)
  }
  let takesRunner = ts.preProcessFile(text).importedFiles.some(({ fileName }) => RUNNERS.includes(fileName))
  for (const node of every) {
    // `test as check`, from the runner or from a fixture's file, and `{ it: check }`.
    if (ts.isImportSpecifier(node) && STARTERS.includes((node.propertyName ?? node.name).text)) {
      takesRunner = true
      names.add(node.name.text)
    } else if (ts.isBindingElement(node) && node.propertyName && ts.isIdentifier(node.propertyName) && ts.isIdentifier(node.name)) {
      if (STARTERS.includes(node.propertyName.text)) names.add(node.name.text)
    } else if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer) {
      // `const check = base.extend(...).extend(...)`, or `it.skip`.
      let from = node.initializer
      while (ts.isCallExpression(from) || (ts.isPropertyAccessExpression(from) && from.name.text === 'extend')) from = from.expression
      if (isStarter(from)) names.add(node.name.text)
    }
  }
  if (!takesRunner) return false
  const starts = (node: ts.Node) => ts.isCallExpression(node) && node.arguments.length > 1 && isStarter(node.expression)
  const exports = every.some(
    (node) =>
      ts.isExportDeclaration(node) ||
      ts.isExportAssignment(node) ||
      (ts.canHaveModifiers(node) && ts.getModifiers(node)?.some(({ kind }) => kind === ts.SyntaxKind.ExportKeyword)),
  )
  if (!exports) return every.some(starts)
  // A function handed to a call, or called where it stands, runs as the file loads. Any other is kept for later,
  // unless what does run calls it by its name or hands it to a call.
  const run = new Set<ts.Node>()
  const label = new Map<ts.Node, string>()
  for (const node of every) {
    if (ts.isCallExpression(node)) {
      const called = ts.isParenthesizedExpression(node.expression) ? node.expression.expression : node.expression
      for (const one of [called, ...node.arguments]) run.add(one)
    }
    if ((ts.isVariableDeclaration(node) || ts.isPropertyAssignment(node)) && node.initializer && ts.isIdentifier(node.name)) {
      label.set(node.initializer, node.name.text)
    }
    if ((ts.isFunctionDeclaration(node) || ts.isMethodDeclaration(node)) && node.name && ts.isIdentifier(node.name)) {
      label.set(node, node.name.text)
    }
  }
  const kept = new Set(every.filter((node) => (ts.isFunctionLike(node) || ts.isClassLike(node)) && !run.has(node)))
  const starting = new Set<string>()
  const isStarting = (used: ts.Expression) =>
    (ts.isIdentifier(used) && starting.has(used.text)) || (ts.isPropertyAccessExpression(used) && starting.has(used.name.text))
  const startsAny = (node: ts.Node) =>
    starts(node) || (ts.isCallExpression(node) && [node.expression, ...node.arguments].some(isStarting))
  // One that calls another that starts a test starts it too, so until no more are found.
  for (let before = -1; before !== starting.size; ) {
    before = starting.size
    for (const node of kept) {
      const name = label.get(node)
      if (name !== undefined && [...nodes(node)].some(startsAny)) starting.add(name)
    }
  }
  // To export a function is not to run it.
  const passedOver = (node: ts.Node) => kept.has(node) || ts.isExportDeclaration(node) || ts.isExportAssignment(node)
  return [...nodes(source, (node) => !passedOver(node))].some(startsAny)
}

const BELONGS =
  'a test belongs in test/ or beside its source in src/, as .test.ts or .test.tsx; a check of the page in a browser belongs in tests/a11y/project.mjs'

/** Everything wrong with one file, each line naming it; nothing for a file that is no test. */
function faults(path: string, lists: Lists): string[] {
  if (path === NO_TEST) return []
  const say = (what: string) => `${path}: ${what}`
  const name = basename(path)
  if (!MARKED.test(name) && !NEARLY.test(name)) {
    if (!SCRIPT.test(name) || !startsTests(path, lists.read(path))) return []
    return [say(`it starts tests and is not named as one, so nothing runs it; ${BELONGS}`)]
  }
  if (/\.(?:test|spec)-d\./i.test(name)) return [say(`a type test, which this gate does not run; ${BELONGS}`)]
  if (!/\.(?:test|spec)\.tsx?$/.test(name)) return [say(`this gate runs no test of that name; ${BELONGS}`)]
  const found: string[] = []
  const source = parsed(path, lists.read(path))
  if (source.isDeclarationFile) found.push('.d. in its name makes it a declaration file, whose type errors are not reported')
  if (source.checkJsDirective?.enabled === false) found.push('its @ts-nocheck switches the type check off')
  const stem = (file: string) => file.replace(/\.tsx?$/i, '').toLowerCase()
  const twin = lists.beside(path).find((file) => file !== name && /\.tsx?$/i.test(file) && stem(file) === stem(name))
  if (twin !== undefined) found.push(`${twin} beside it has the same basename, and TypeScript reads one of the two`)
  const runners = lists.runners(path)
  if (runners.length !== 1 && !OTHER_COMMANDS.includes(path)) {
    found.push(`run by ${runners.join(' and ') || 'nothing'}, where one runner should; ${BELONGS}`)
  }
  const projects = lists.projects(path)
  if (projects.length !== 1) {
    found.push(`type-checked by ${projects.join(' and ') || 'no project'}, where one should; ${BELONGS}`)
  }
  return found.map(say)
}

/** What the accessibility gate gives Playwright, read in a process with only the gate's own variables. */
async function ordinarySpecs(): Promise<(path: string) => boolean> {
  const config = pathToFileURL(join(ROOT, 'tests/a11y/playwright.config.ts')).href
  const script = `import(${JSON.stringify(config)}).then(({ default: c }) => console.log(JSON.stringify([c, ...c.projects].map(({ testDir, testMatch, testIgnore }) => ({ testDir, testMatch, testIgnore })))))`
  const { stdout } = await promisify(execFile)(process.execPath, ['--input-type=module', '--eval', script], {
    cwd: ROOT,
    env: { ...ENVIRONMENT, A11Y_RUN_DIR: tmpdir() },
  })
  const [whole, ...projects] = JSON.parse(stdout) as { testDir?: string; testMatch?: string[]; testIgnore?: string[] }[]
  // One browser with no list of its own, or the reading below is no longer the gate's.
  expect(projects).toEqual([{}])
  expect(whole).toEqual({ testDir: '.', testMatch: expect.arrayContaining(['states.spec.ts']) as string[] })
  // As Playwright takes a name with no folder: at any depth.
  return (path) => (whole?.testMatch ?? []).some((name) => matchesGlob(path, `tests/a11y/**/${name}`))
}

let vitest: Vitest
let vitestBefore: Vitest
let playwrightRuns: (path: string) => boolean
/** The files Vitest itself finds on the disk. */
let vitestFiles: string[]

/** Vitest, or the accessibility gate, by the lists given: what a file at this path would be run by. */
const runnersBy = (runner: Vitest) => (path: string) => [
  ...runner.projects.filter((project) => project.matchesTestGlob(join(ROOT, path))).map(() => 'Vitest'),
  ...(playwrightRuns(path) ? ['Playwright'] : []),
]

beforeAll(async () => {
  playwrightRuns = await ordinarySpecs()
  vitest = await createVitest({ root: ROOT, watch: false })
  vitestFiles = (await vitest.globTestSpecifications()).map(({ moduleId }) => named(moduleId, ROOT))
  vitestBefore = await createVitest({ root: ROOT, watch: false, include: LIST_BEFORE })
}, 60_000)

afterAll(async () => {
  await vitest.close()
  await vitestBefore.close()
})

describe('every test file Git lists', () => {
  // New files too, so nothing is passed by but what .gitignore keeps out of a commit; one deleted and not yet staged is gone.
  const list = ['ls-files', '-z', '--cached', '--others', '--exclude-standard', '--', '.', ...SHARED]
  const files = [...new Set(execFileSync('git', list, { cwd: ROOT, env: ENVIRONMENT, encoding: 'utf8' }).split('\0'))].filter(
    (path) => path !== '' && existsSync(join(ROOT, path)),
  )

  it('is run by one runner and type-checked by one project', () => {
    const { errors, projects } = projectsAt(ROOT)
    expect(errors).toEqual([])
    const lists: Lists = {
      runners: (path) => [
        ...vitestFiles.filter((file) => file === path).map(() => 'Vitest'),
        ...(playwrightRuns(path) ? ['Playwright'] : []),
      ],
      projects,
      read: (path) => readFileSync(join(ROOT, path), 'utf8'),
      beside: (path) => readdirSync(join(ROOT, dirname(path))),
    }
    for (const path of ['test/test-lists.test.ts', 'tests/a11y/states.spec.ts', '../shared/core/redact.test.ts', '../shared/brand/packs.test.ts']) {
      expect(files).toContain(path)
    }
    expect(files.flatMap((path) => faults(path, lists))).toEqual([])
  })

  it('is given to each runner and project by the gate, with nothing that narrows the run', () => {
    expect(scripts['test']).toBe('vitest run --maxWorkers=3')
    expect(scripts['a11y']).toMatch(/ && node tools\/a11y-run\.mjs$/)
    expect((scripts['check'] ?? '').split(' && ')).toEqual(
      expect.arrayContaining(['npm run typecheck', 'npm run test', 'npm run a11y']),
    )
    const root = JSON.parse(readFileSync(join(REPOSITORY, 'package.json'), 'utf8')) as { scripts: Record<string, string> }
    expect((root.scripts['typecheck'] ?? '').split(' && ')).toContain('tsc -p shared')
    expect((root.scripts['check:root'] ?? '').split(' && ')).toContain('npm run typecheck')
  })
})

describe('a test file added tomorrow', () => {
  const folders = ['test', 'test/a/b', 'src', 'src/ui', 'src/core', 'src/core/a/b', '../shared/core', '../shared/core/a/b', '../shared/brand', '../shared/brand/uon']
  const taken = folders.flatMap((folder) => [`${folder}/plain.test.ts`, `${folder}/drawn.test.tsx`])
  const unchecked = '// @TS-NOCHECK\nexport const n: number = "wrong"\n'
  const refused: [path: string, why: RegExp, text?: string][] = [
    ['test/example.test.mts', /no test of that name/],
    ['test/example.test.cts', /no test of that name/],
    ['test/example.test.js', /no test of that name/],
    ['test/example.test.d.ts', /no test of that name/],
    ['test/Example.Test.ts', /no test of that name/],
    ['../shared/core/example.spec.mjs', /no test of that name/],
    ['test/example.test-d.tsx', /a type test/],
    ['src/core/example.spec-d.ts', /a type test/],
    ['test/example.d.test.ts', /a declaration file/],
    ['test/unchecked.test.ts', /@ts-nocheck/, unchecked],
    ['../shared/brand/unchecked.test.tsx', /@ts-nocheck/, unchecked],
    ['test/pair.test.ts', /pair\.test\.tsx beside it/],
    ['test/pair.test.tsx', /pair\.test\.ts beside it/],
    ['test/example.spec.ts', /run by nothing/],
    ['tests/a11y/example.test.ts', /run by nothing/],
    ['tests/a11y/extra/sample.spec.ts', /run by nothing/],
    ['tests/a11y/known-bad/example.spec.ts', /run by nothing/],
    ['src/workers/example.test.ts', /type-checked by src\/workers\/tsconfig\.json and tsconfig\.test\.json/],
    ['scripts/example.test.ts', /type-checked by no project/],
    ['test/.hidden/example.test.ts', /type-checked by no project/],
    ['test/example.tests.ts', /no test of that name/],
    ['test/example_test.ts', /no test of that name/],
    ['../shared/brand/neutral/opacity-test.ts', /no test of that name/],
    ['../shared/brand/neutral/tests.ts', /no test of that name/],
    ['test/plain.ts', /not named as one/, "import { it } from 'vitest'\nit('x', () => {})\n"],
    ['test/awaited.tsx', /not named as one/, "const { it } = await import('vitest')\nit('x', () => {})\n"],
    ['test/renamed.ts', /not named as one/, "import { test as check } from 'vitest'\ncheck.each([1])('x', () => {})\n"],
    ['../shared/brand/looped.ts', /not named as one/, "import { it } from 'vitest'\nexport const rows = [1]\nrows.forEach((row) => {\n  it(`${row}`, () => {})\n})\n"],
    ['../shared/brand/handed.ts', /not named as one/, "import { it } from 'vitest'\nexport const rows = [1]\nfunction check(row: number) {\n  it(`${row}`, () => {})\n}\nrows.forEach(check)\n"],
    ['test/chained.ts', /not named as one/, "import { test } from 'vitest'\nexport const check = test.extend('a', () => 1).extend('b', () => 2)\ncheck('x', () => {})\n"],
    ['test/called.ts', /not named as one/, "import { it } from 'vitest'\nfunction check(word: string) {\n  it(word, () => {})\n}\ncheck('x')\n"],
    ['test/extended.ts', /not named as one/, "import { test as base } from './fixtures'\nconst check = base.extend('dir', () => 'x')\ncheck('x', () => {})\n"],
  ]
  /** No tests, though each takes the runner: a fixture, and cases a test file asks for. */
  const helpers: [path: string, text: string][] = [
    ['test/fixtures.ts', "import { test as base } from 'vitest'\nexport const test = base.extend('dir', () => 'x')\ntest.afterEach(({ dir }) => void dir, 30_000)\n"],
    ['test/cases.ts', "import { describe, it } from 'vitest'\nexport const cases = () => describe('x', () => it('y', () => {}))\n"],
    ['../shared/brand/collection.ts', "import { it } from 'vitest'\nfunction opacity(is: number) {\n  it(`${is}`, () => {})\n}\nexport const checks = { opacity }\n"],
    ['../shared/brand/listed.ts', "import { it } from 'vitest'\nexport const checks = [(is: number) => it(`${is}`, () => {})]\n"],
    ['test/shared-cases.ts', "import { it } from 'vitest'\nfunction one() {\n  it('y', () => {})\n}\nconst cases = () => {\n  one()\n}\nexport { cases }\n"],
  ]
  /** The files Codex named, each missed or passed over by the lists before; the last three are taken now. */
  const NAMED = [
    'test/example.test.mts',
    'test/example.d.test.ts',
    'test/example.test-d.tsx',
    'test/unchecked.test.ts',
    'tests/a11y/extra/sample.spec.ts',
    'test/drawn.test.tsx',
    'src/ui/drawn.test.tsx',
    '../shared/core/drawn.test.tsx',
  ]

  let folder: string
  let lists: Lists

  beforeAll(() => {
    folder = realpathSync(mkdtempSync(join(tmpdir(), 'test-lists-')))
    const root = join(folder, 'name-graphics')
    const place = (path: string) => {
      mkdirSync(dirname(join(root, path)), { recursive: true })
      return join(root, path)
    }
    const configs = (at: string) => readdirSync(join(ROOT, at)).filter((name) => /^tsconfig.*\.json$/.test(name)).map((name) => join(at, name))
    for (const path of ['..', '.', '../shared', 'src/workers', 'tests/a11y'].flatMap(configs)) copyFileSync(join(ROOT, path), place(path))
    for (const path of taken) writeFileSync(place(path), 'export {}\n')
    for (const [path, , text = 'export {}\n'] of refused) writeFileSync(place(path), text)
    for (const [path, text] of helpers) writeFileSync(place(path), text)
    lists = {
      runners: runnersBy(vitest),
      projects: projectsAt(root).projects,
      read: (path) => readFileSync(join(root, path), 'utf8'),
      beside: (path) => readdirSync(join(root, dirname(path))),
    }
  })

  afterAll(() => {
    rmSync(folder, { recursive: true, force: true })
  })

  it.each(taken)('%s is run and type-checked', (path) => {
    expect(faults(path, lists)).toEqual([])
  })

  it.each(refused)('%s is refused by name', (path, why) => {
    const found = faults(path, lists)
    expect(found.join('\n')).toMatch(why)
    expect(found.filter((line) => !line.startsWith(`${path}: `))).toEqual([])
  })

  it.each(helpers)('%s, which a test file uses, is let be', (path) => {
    expect(faults(path, lists)).toEqual([])
  })

  it.each(NAMED)('%s was missed or passed over by the list before', (path) => {
    expect(faults(path, { ...lists, runners: runnersBy(vitestBefore) })).not.toEqual([])
  })
})
