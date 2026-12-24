/**
 * What `tsconfig.core.json` holds the core to (VH-250 step 5): every file it
 * names, and every file those reach, on ES libraries alone, with nothing read
 * from a package. The compiler alone passes a type taken from Mediabunny,
 * whose type packages bring the browser's names in for every core file; the
 * parent holds `shared/core/` the same way (`scripts/shared-core.test.mjs`).
 * The one thing it reads from elsewhere is data: the Finisher's four generated
 * language tables (step 7), each allowed by its own name.
 *
 * A probe is a file only the compiler is told of; nothing is written.
 */

import { readdirSync } from 'node:fs'
import { dirname, relative, resolve, sep } from 'node:path'
import ts from 'typescript'
import { describe, expect, it } from 'vitest'

const ROOT = resolve(import.meta.dirname, '..')
const LIBRARIES = dirname(ts.getDefaultLibFilePath({}))

/** A path from this folder, with forward slashes. */
const named = (path: string): string => relative(ROOT, resolve(path)).split(sep).join('/')

/** The folders the project holds, every one of them whole. */
const FOLDERS = ['src/config', 'src/audio', 'src/core', 'src/i18n']

/** The tables `src/i18n/register-tables.ts` reads: data alone, never the register's code beside them. */
const TABLES = ['staff', 'student'].flatMap((edition) =>
  ['ms-MY', 'zh-Hans'].map((tag) => `../shared/i18n/tables/finisher-${edition}.${tag}.json`),
)

/** The core project compiled, with a probe in one of its folders where one is given. */
function compile(probe?: string, at = 'src/config/probe.ts') {
  const config = ts.getParsedCommandLineOfConfigFile(
    resolve(ROOT, 'tsconfig.core.json'),
    {},
    {
      ...ts.sys,
      onUnRecoverableConfigFileDiagnostic: (fault) => {
        throw new Error(ts.flattenDiagnosticMessageText(fault.messageText, '\n'))
      },
    },
  )
  if (!config) throw new Error('no core project')
  const disk = ts.createCompilerHost(config.options)
  const probePath = resolve(ROOT, at)
  const isProbe = (path: string): boolean => probe !== undefined && resolve(path) === probePath
  const host: ts.CompilerHost = {
    ...disk,
    fileExists: (path) => isProbe(path) || disk.fileExists(path),
    readFile: (path) => (isProbe(path) ? probe : disk.readFile(path)),
    getSourceFile: (path, options, ...rest) =>
      probe !== undefined && isProbe(path)
        ? ts.createSourceFile(path, probe, options, true)
        : disk.getSourceFile(path, options, ...rest),
  }
  const program = ts.createProgram(
    probe === undefined ? config.fileNames : [...config.fileNames, probePath],
    config.options,
    host,
  )
  return {
    own: config.fileNames.map(named),
    /** Every file read that is neither in the folders above, `shared/core/`, a table nor an ES library. */
    strangers: program
      .getSourceFiles()
      .map((file) => resolve(file.fileName))
      .filter((path) => ![...FOLDERS, '../shared/core'].some((folder) => named(path).startsWith(`${folder}/`)) && !TABLES.includes(named(path)))
      .filter(
        (path) =>
          dirname(path) !== LIBRARIES || !/^lib\.(es|decorators)[\w.]*\.d\.ts$/.test(path.slice(LIBRARIES.length + 1)),
      ),
    errors: ts
      .getPreEmitDiagnostics(program)
      .map(
        (fault) =>
          `${fault.file ? named(fault.file.fileName) : ''}: ${ts.flattenDiagnosticMessageText(fault.messageText, '\n')}`,
      ),
  }
}

describe('the core project', () => {
  it('reads every file of settings, sound, decisions and words, and passes', () => {
    const { own, strangers, errors } = compile()
    const expected = FOLDERS.flatMap((folder) =>
      readdirSync(resolve(ROOT, folder), { recursive: true, encoding: 'utf8' })
        .filter((name) => name.endsWith('.ts') && !name.endsWith('.test.ts'))
        .map((name) => named(resolve(ROOT, folder, name))),
    )
    expect(expected).toContain('src/audio/warnings.ts')
    expect(expected).toContain('src/core/title-card.ts')
    expect(expected).toContain('src/core/interface/feedback.ts')
    expect(expected).toContain('src/i18n/index.ts')
    expect(own.toSorted()).toEqual(expected.toSorted())
    expect(strangers).toEqual([])
    expect(errors).toEqual([])
  })

  it.each([
    ['a page’s name', 'export const title = document.title\n', 'probe.ts'],
    ['a timer', 'export const timer = setTimeout(() => undefined, 0)\n', 'probe.ts'],
    ['Node’s name', 'export const folder = process.cwd()\n', 'probe.ts'],
    ['a browser type in a declaration file', 'export type Config = VideoEncoderConfig\n', 'probe.d.ts'],
  ])('refuses %s', (_what, probe, name) => {
    const { errors } = compile(probe, `src/config/${name}`)
    expect(errors.filter((fault) => fault.startsWith(`src/config/${name}: `))).not.toEqual([])
  })

  it.each(['src/core', 'src/core/interface', 'src/i18n'])(
    'refuses a page’s name, a store’s and a type from Mediabunny in %s',
    (folder) => {
      const at = `${folder}/probe.ts`
      for (const probe of [
        'export const title = document.title\n',
        "export const kept = (store: Pick<Storage, 'getItem'>) => store.getItem('key')\n",
      ]) {
        const { errors } = compile(probe, at)
        expect(errors.filter((fault) => fault.startsWith(`${at}: `))).not.toEqual([])
      }
      const { strangers } = compile("import type { Input } from 'mediabunny'\nexport type Source = Input\n", at)
      expect(strangers.some((path) => path.includes(`${sep}mediabunny${sep}`))).toBe(true)
    },
  )

  it('finds an adapter, or the page’s drawing, that the core reads', () => {
    const reads = (path: string): string[] =>
      compile(`import * as read from '${path}'\nexport const held = read\n`, 'src/core/probe.ts').strangers.map(named)
    // Both are plain enough to compile here, so only where they live tells.
    expect(reads('../adapters/branding-error')).toEqual(['src/adapters/branding-error.ts'])
    expect(reads('../ui/toggletip')).toEqual(['src/ui/toggletip.ts'])
  })

  it('allows the four tables by name, and nothing else beside them', () => {
    const reads = (path: string): string[] =>
      compile(`import * as read from '${path}'\nexport const held = read\n`, 'src/i18n/probe.ts').strangers.map(named)
    // The register itself, its code, and another tool's table in the same folder.
    expect(reads('../../../shared/i18n/register.json')).toContain('../shared/i18n/register.json')
    expect(reads('../../../shared/i18n/tables.ts')).toContain('../shared/i18n/tables.ts')
    expect(reads('../../../shared/i18n/tables/name-graphics.ms-MY.json')).toContain(
      '../shared/i18n/tables/name-graphics.ms-MY.json',
    )
  })

  it('finds what a type from Mediabunny, or the browser’s library by name, brings in', () => {
    const packaged = compile("import type { Input } from 'mediabunny'\nexport type Source = Input\n")
    expect(packaged.strangers.some((path) => path.includes(`${sep}mediabunny${sep}`))).toBe(true)
    const asked = compile('/// <reference lib="dom" />\nexport const title = document.title\n')
    // The compiler passes it, so only the list of what was read can tell.
    expect(asked.errors).toEqual([])
    expect(asked.strangers).not.toEqual([])
  })
})
