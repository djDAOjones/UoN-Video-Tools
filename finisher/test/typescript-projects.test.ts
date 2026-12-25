/**
 * What the app and tests projects read, and what each refuses (VH-250 step 9).
 *
 * `scripts/check-projects.mjs` proves every file is read by some project. The
 * folder project reads them all, and a test's project reads whatever the test
 * imports, so a page's file left out of the app project would still pass
 * there, its worker's or Node's names unseen. So each project's own list is
 * held to the files on the disk here.
 *
 * A probe is a file only the compiler is told of; nothing is written.
 */

import { readdirSync, readFileSync } from 'node:fs'
import { relative, resolve, sep } from 'node:path'
import ts from 'typescript'
import { describe, expect, it } from 'vitest'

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

/** What the compiler says of each probe, read beside the whole project: one list for each. */
function faults(name: string, probes: readonly string[]): string[][] {
  const config = project(name)
  const texts = new Map(probes.map((text, at) => [resolve(ROOT, `src/ui/probe-${at}.ts`), text]))
  const disk = ts.createCompilerHost(config.options)
  const program = ts.createProgram([...config.fileNames, ...texts.keys()], config.options, {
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
  return [...texts.keys()].map((path) =>
    program
      .getSemanticDiagnostics(program.getSourceFile(path))
      .map((fault) => ts.flattenDiagnosticMessageText(fault.messageText, '\n')),
  )
}

const EDITION = 'export const edition: string = __EDITION__\n'
const VERSION = 'export const version: string = __APP_VERSION__\n'
const PAGE = 'export const title: string = document.title\n'
const WORKER = "export const fonts = self.fonts\nexport const read = importScripts('x.js')\n"
const NODE = 'export const folder: string = process.cwd()\n'

describe('the app project', () => {
  it('names every file of src/ but the tests, their helpers and the three workers', () => {
    const expected = SOURCE.filter((path) => !isTest(path) && !WORKER_ENTRIES.includes(path))
    expect(expected).toContain('src/main.ts')
    expect(expected).toContain('src/root.tsx')
    expect(project('tsconfig.app.json').fileNames.map(named).toSorted()).toEqual(expected.toSorted())
  })

  it('knows the page and the build’s names, and refuses a worker’s and Node’s', () => {
    const [edition, version, page, worker, node] = faults('tsconfig.app.json', [EDITION, VERSION, PAGE, WORKER, NODE])
    expect([edition, version, page]).toEqual([[], [], []])
    expect(worker).toHaveLength(2)
    expect(node).toHaveLength(1)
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
    expect(faults('tsconfig.test.json', [EDITION, VERSION, PAGE, WORKER, NODE])).toEqual([[], [], [], [], []])
  })
})

it('typecheck gives every project to the compiler and to the check that no file is left out', () => {
  const { scripts } = JSON.parse(readFileSync(resolve(ROOT, 'package.json'), 'utf8')) as {
    scripts: { typecheck: string }
  }
  const compiled = [...scripts.typecheck.matchAll(/tsc --noEmit(?: -p (\S+))?/g)].map(([, name]) =>
    name === undefined ? 'tsconfig.json' : name.endsWith('.json') ? name : `${name}/tsconfig.json`,
  )
  const checked = [...scripts.typecheck.matchAll(/--project (\S+)/g)].map(([, name]) => name)
  // The scripts' JSDoc is the ratchet's, run last.
  const here = readdirSync(ROOT).filter((name) => /^tsconfig.*\.json$/.test(name) && name !== 'tsconfig.jsdoc.json')
  const every = [...here, 'tests/a11y/tsconfig.json'].toSorted()
  expect(compiled.toSorted()).toEqual(every)
  expect(checked.toSorted()).toEqual(every)
})
