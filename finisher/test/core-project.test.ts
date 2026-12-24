/**
 * What `tsconfig.core.json` holds the core to (VH-250 step 5): every file it
 * names, and every file those reach, on ES libraries alone, with nothing read
 * from a package. The compiler alone passes a type taken from Mediabunny,
 * whose type packages bring the browser's names in for every core file; the
 * parent holds `shared/core/` the same way (`scripts/shared-core.test.mjs`).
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

/** The core project compiled, with a probe beside the settings where one is given. */
function compile(probe?: string, name = 'probe.ts') {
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
  const probePath = resolve(ROOT, 'src/config', name)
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
    /** Every file read that is neither this tool's source, `shared/core/` nor an ES library. */
    strangers: program
      .getSourceFiles()
      .map((file) => resolve(file.fileName))
      .filter((path) => !/^(src|\.\.\/shared\/core)\//.test(named(path)))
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
  it('reads every settings and sound file, the warnings among them, and passes', () => {
    const { own, strangers, errors } = compile()
    const expected = ['src/config', 'src/audio'].flatMap((folder) =>
      readdirSync(resolve(ROOT, folder), { recursive: true, encoding: 'utf8' })
        .filter((name) => name.endsWith('.ts') && !name.endsWith('.test.ts'))
        .map((name) => named(resolve(ROOT, folder, name))),
    )
    expect(expected).toContain('src/audio/warnings.ts')
    expect(own.toSorted()).toEqual([...expected, 'src/core/kept-silence.ts'].toSorted())
    expect(strangers).toEqual([])
    expect(errors).toEqual([])
  })

  it.each([
    ['a page’s name', 'export const title = document.title\n', 'probe.ts'],
    ['a timer', 'export const timer = setTimeout(() => undefined, 0)\n', 'probe.ts'],
    ['Node’s name', 'export const folder = process.cwd()\n', 'probe.ts'],
    ['a browser type in a declaration file', 'export type Config = VideoEncoderConfig\n', 'probe.d.ts'],
  ])('refuses %s', (_what, probe, name) => {
    const { errors } = compile(probe, name)
    expect(errors.filter((fault) => fault.startsWith(`src/config/${name}: `))).not.toEqual([])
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
