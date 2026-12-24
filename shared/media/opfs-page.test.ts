/**
 * The store compiles for a page. `shared/tsconfig.worker.json` holds it to a
 * worker's types; this holds it to a page's, which have no name for a worker's
 * file access handle, so a tool that opens a workspace on its page can be
 * type-checked (UVT-34).
 */

import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import ts from 'typescript'
import { expect, it } from 'vitest'

const MEDIA = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(MEDIA, '..', '..')
/** A file only the compiler is told of. */
const PROBE = join(MEDIA, 'page-probe.ts')

/** What the page's types find wrong with the store and, where given, a probe beside it. */
function faults(probe?: string): string[] {
  const read = ts.readConfigFile(join(ROOT, 'tsconfig.app.json'), (path) => ts.sys.readFile(path))
  const { options, errors } = ts.parseJsonConfigFileContent(read.config, ts.sys, ROOT)
  expect(errors.filter((fault) => fault.code !== 18003)).toEqual([])
  const host = ts.createCompilerHost(options)
  const fileExists = host.fileExists.bind(host)
  const readFile = host.readFile.bind(host)
  const getSourceFile = host.getSourceFile.bind(host)
  host.fileExists = (path) => (probe !== undefined && resolve(path) === PROBE) || fileExists(path)
  host.readFile = (path) => (resolve(path) === PROBE ? probe : readFile(path))
  host.getSourceFile = (path, language, ...rest) =>
    resolve(path) === PROBE
      ? ts.createSourceFile(path, probe ?? '', language, true)
      : getSourceFile(path, language, ...rest)
  const files = [join(MEDIA, 'opfs.ts'), join(ROOT, 'shared', 'env.d.ts')]
  const program = ts.createProgram(probe === undefined ? files : [...files, PROBE], options, host)
  return ts
    .getPreEmitDiagnostics(program)
    .map((fault) => ts.flattenDiagnosticMessageText(fault.messageText, '\n'))
}

it('compiles with the names a page has', { timeout: 120_000 }, () => {
  expect(faults()).toEqual([])
})

it('would fail on the name only a worker has', { timeout: 120_000 }, () => {
  expect(faults('export type Handle = FileSystemSyncAccessHandle\n')).toEqual([
    expect.stringContaining("Cannot find name 'FileSystemSyncAccessHandle'"),
  ])
})
