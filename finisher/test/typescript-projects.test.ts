/**
 * What the app and tests projects read, and what each refuses (VH-250 step 9).
 *
 * `scripts/check-projects.mjs` proves every file is read by some project. The
 * folder project reads all but the accessibility harness, and a test's project
 * reads whatever the test imports, so a page's file left out of the app project would still pass
 * there, its worker's or Node's names unseen. So each project's own list is
 * held to the files on the disk here.
 *
 * The base skips declaration files, and an unknown name in one turns to `any`
 * wherever it is used. Mediabunny's own do not pass here, so the projects keep
 * the skip and this folder's declaration files are checked below instead.
 *
 * A probe is a file only the compiler is told of; nothing is written.
 */

import { execFileSync } from 'node:child_process'
import { readdirSync, readFileSync } from 'node:fs'
import { matchesGlob, relative, resolve, sep } from 'node:path'
import ts from 'typescript'
import { describe, expect, it } from 'vitest'
import { configDefaults } from 'vitest/config'

import viteConfig from '../vite.config'

const ROOT = resolve(import.meta.dirname, '..')

/** A path from this folder, with forward slashes. */
const named = (path: string): string => relative(ROOT, resolve(path)).split(sep).join('/')

/** Each is written for the worker scope, so the folder project reads them until step 18. */
const WORKER_ENTRIES = ['src/adapters/job.worker.ts', 'src/offline/service-worker.ts', 'src/spike/estimate.worker.ts']

/** The names Vite puts in at build time, which no import reaches: both projects read them. */
const BUILD_NAMES = ['src/config/edition-define.d.ts', 'src/vite-env.d.ts']

/** The accessibility pack's copied harness, a project of its own. */
const HARNESS = (
  ts.readConfigFile(resolve(ROOT, 'tsconfig.json'), (path) => ts.sys.readFile(path)).config as { exclude: string[] }
).exclude

const isTest = (path: string): boolean => /\.test\.tsx?$/.test(path) || path.includes('/test-helpers/')

/** Every TypeScript file under a folder of this one. */
const under = (folder: string): string[] =>
  readdirSync(resolve(ROOT, folder), { recursive: true, encoding: 'utf8' })
    .filter((name) => /\.[mc]?tsx?$/.test(name))
    .map((name) => named(resolve(ROOT, folder, name)))

const SOURCE = under('src')

function project(name: string): ts.ParsedCommandLine {
  const config = ts.getParsedCommandLineOfConfigFile(
    resolve(ROOT, name),
    {},
    {
      ...ts.sys,
      onUnRecoverableConfigFileDiagnostic: (fault) => {
        throw new Error(ts.flattenDiagnosticMessageText(fault.messageText, '\n'))
      },
    },
  )
  if (!config) throw new Error(`no project ${name}`)
  return config
}

/**
 * What the compiler says of each probe, read beside the whole project, one
 * list for each; then of the project's own declaration files, in one list.
 */
function faults(name: string, probes: readonly string[], declaration: string) {
  const config = project(name)
  const options = { ...config.options, skipLibCheck: false }
  const texts = new Map(probes.map((text, at) => [resolve(ROOT, `src/ui/probe-${at}.ts`), text]))
  texts.set(resolve(ROOT, 'src/ui/probe-declared.d.ts'), declaration)
  const disk = ts.createCompilerHost(options)
  const program = ts.createProgram([...config.fileNames, ...texts.keys()], options, {
    ...disk,
    fileExists: (path) => texts.has(resolve(path)) || disk.fileExists(path),
    readFile: (path) => texts.get(resolve(path)) ?? disk.readFile(path),
    getSourceFile: (path, options, ...rest) => {
      const text = texts.get(resolve(path))
      return text === undefined
        ? disk.getSourceFile(path, options, ...rest)
        : ts.createSourceFile(path, text, options, true)
    },
  })
  const said = (path: string): string[] => {
    const file = program.getSourceFile(path)
    if (!file) throw new Error(`${name} does not read ${path}`)
    return program.getSemanticDiagnostics(file).map((fault) => ts.flattenDiagnosticMessageText(fault.messageText, '\n'))
  }
  return {
    probes: [...texts.keys()].map(said),
    declarations: config.fileNames.filter((path) => /\.d\.[mc]?ts$/.test(path)).flatMap(said),
  }
}

const EDITION = 'export const edition: string = __EDITION__\n'
const VERSION = 'export const version: string = __APP_VERSION__\n'
const PAGE = 'export const title: string = document.title\n'
const WORKER = "export const fonts = self.fonts\nexport const read = importScripts('x.js')\n"
const NODE = 'export const folder: string = process.cwd()\n'
/** In a declaration file, as a module: a global name here would reach the real ones. */
const NODE_TYPE = 'export type PageTimer = NodeJS.Timeout\n'

describe('the app project', () => {
  it('names every file of src/ but the tests, their helpers and the three workers', () => {
    const expected = SOURCE.filter((path) => !isTest(path) && !WORKER_ENTRIES.includes(path))
    expect(expected).toContain('src/main.ts')
    expect(expected).toContain('src/root.tsx')
    expect(project('tsconfig.app.json').fileNames.map(named).toSorted()).toEqual(expected.toSorted())
  })

  it('knows the page and the build’s names, and refuses a worker’s and Node’s', () => {
    const { probes, declarations } = faults('tsconfig.app.json', [EDITION, VERSION, PAGE, WORKER, NODE], NODE_TYPE)
    const [edition, version, page, worker, node, declared] = probes
    expect([edition, version, page]).toEqual([[], [], []])
    expect(worker).toHaveLength(2)
    expect(node).toHaveLength(1)
    expect(declared).toHaveLength(1)
    expect(declarations).toEqual([])
  })
})

describe('the tests project', () => {
  it('names every test and its helpers, the build’s names, the scripts’ declarations and Vite’s settings', () => {
    const expected = [
      ...under('test'),
      ...SOURCE.filter(isTest),
      ...BUILD_NAMES,
      ...under('scripts'),
      ...under('tests/a11y').filter((path) => !HARNESS.includes(path)),
      'vite.config.ts',
    ]
    expect(expected).toContain('src/adapters/test-helpers/typed-words.ts')
    expect(project('tsconfig.test.json').fileNames.map(named).toSorted()).toEqual(expected.toSorted())
  })

  it('knows the build’s, the page’s, a worker’s and Node’s names', () => {
    const { probes, declarations } = faults('tsconfig.test.json', [EDITION, VERSION, PAGE, WORKER, NODE], NODE_TYPE)
    expect(probes).toEqual([[], [], [], [], [], []])
    expect(declarations).toEqual([])
  })
})

describe('Vitest', () => {
  const { include = [], exclude = configDefaults.exclude } = viteConfig({ command: 'serve', mode: 'test' }).test ?? {}
  // Vitest's own matcher stops at a line break in a name, where Node's does not.
  const runs = (path: string): boolean =>
    /^.+$/.test(path) &&
    include.some((glob) => matchesGlob(path, glob)) && !exclude.some((glob) => matchesGlob(path, glob))

  it('runs every test file of this folder and of the shared code it takes', () => {
    // Git's list, new files too, so no name or folder is passed by but what .gitignore keeps out of a commit.
    const wanted = ['', '../shared/core/', '../shared/media/'].flatMap((at) => [`${at}*.test.ts`, `${at}*.test.tsx`])
    const list = ['ls-files', '-z', '--cached', '--others', '--exclude-standard', '--', ...wanted]
    const tests = execFileSync('git', list, { cwd: ROOT, encoding: 'utf8' }).split('\0').filter(Boolean)
    expect(tests).toContain('test/typescript-projects.test.ts')
    expect(tests).toContain('../shared/core/audio/limiter.test.ts')
    expect(tests.filter((path) => !runs(path))).toEqual([])
  })

  // One that passed the type check and never ran would say nothing when it fails (VH-267).
  it.each(['src', 'test', 'tests', 'tests/a11y', '../shared/core', '../shared/media'])(
    'would run a new test in %s, with JSX or without, at any depth',
    (folder) => {
      const added = ['example.test.ts', 'example.test.tsx', 'a/b/example.test.ts', 'a/b/example.test.tsx']
      expect(added.map((name) => `${folder}/${name}`).filter((path) => !runs(path))).toEqual([])
    },
  )
})

it('typecheck gives every project to the compiler and to the check that no file is left out', () => {
  const { scripts } = JSON.parse(readFileSync(resolve(ROOT, 'package.json'), 'utf8')) as {
    scripts: { typecheck: string }
  }
  // A run with any other flag, `--noCheck` say, is not one of these.
  const compiled = scripts.typecheck.split(' && ').flatMap((run) => {
    const [whole, name] = /^tsc --noEmit(?: -p (\S+))?$/.exec(run) ?? []
    if (whole === undefined) return []
    return name === undefined ? 'tsconfig.json' : name.endsWith('.json') ? name : `${name}/tsconfig.json`
  })
  const checked = [...scripts.typecheck.matchAll(/--project (\S+)/g)].map(([, name]) => name)
  // The scripts' JSDoc is the ratchet's, run last.
  const here = readdirSync(ROOT).filter((name) => /^tsconfig.*\.json$/.test(name) && name !== 'tsconfig.jsdoc.json')
  const every = [...here, 'tests/a11y/tsconfig.json'].toSorted()
  expect(compiled.toSorted()).toEqual(every)
  expect(checked.toSorted()).toEqual(every)
})
