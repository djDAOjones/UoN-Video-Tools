// shared/core/ names no browser (UVT-31), run by `node --test` in the root gate: shared/tsconfig.core.json reads every
// file there but the tests and the six it names, on ES libraries alone, and a probe for each fault fails.
// shared/tsconfig.worker.json holds the same folder to what a worker has. A probe is a file only the compiler is told of;
// nothing is written.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const CORE = join(ROOT, 'shared', 'core')
const ts = createRequire(join(ROOT, 'package.json'))('typescript')
const LIBS = dirname(ts.getDefaultLibFilePath({}))

/** The files that name the browser, the console or a build constant, and came before the check. Never add to them. */
const SIX = [
  'diagnostics.ts',
  'egress.ts',
  'language/preference.ts',
  'logger.ts',
  'redact.ts',
  'version.ts',
]

/** A probe's name, which no file has: a file of the same name would have its importers fail in the probe's place. */
const PROBE = 'probe-that-no-file-is-named'

/** Paths as a program and the disk both give them: from shared/core/, with forward slashes. */
const inCore = (path) => relative(CORE, resolve(path)).split(sep).join('/')

/** One of shared/'s projects compiled, with a probe file beside its own where one is given. */
function compile(project, probe, name = `${PROBE}.ts`) {
  const file = join(ROOT, 'shared', project)
  const config = ts.getParsedCommandLineOfConfigFile(
    file,
    {},
    {
      ...ts.sys,
      onUnRecoverableConfigFileDiagnostic: (d) =>
        assert.fail(ts.flattenDiagnosticMessageText(d.messageText, '\n')),
    },
  )
  assert.deepEqual(config.errors, [])
  const host = ts.createCompilerHost(config.options)
  const probePath = join(CORE, 'media', name)
  if (probe !== undefined) {
    assert.ok(!existsSync(probePath), `${name} is a probe's name, so no file may have it`)
    const { fileExists, readFile, getSourceFile } = host
    host.fileExists = (path) => resolve(path) === probePath || fileExists(path)
    host.readFile = (path) => (resolve(path) === probePath ? probe : readFile(path))
    host.getSourceFile = (path, ...rest) =>
      resolve(path) === probePath
        ? ts.createSourceFile(path, probe, rest[0], true)
        : getSourceFile(path, ...rest)
  }
  const program = ts.createProgram(
    probe === undefined ? config.fileNames : [...config.fileNames, probePath],
    config.options,
    host,
  )
  return {
    own: config.fileNames.map(inCore),
    /** What the program read from outside shared/core/ that is not one of TypeScript's ES libraries. */
    strangers: program
      .getSourceFiles()
      .map((f) => resolve(f.fileName))
      .filter((path) => inCore(path).startsWith('..'))
      .filter(
        (path) =>
          !(
            dirname(path) === LIBS &&
            /^lib\.(es|decorators)[\w.]*\.d\.ts$/.test(path.slice(LIBS.length + 1))
          ),
      ),
    errors: ts
      .getPreEmitDiagnostics(program)
      .map(
        (d) =>
          `${d.file ? inCore(d.file.fileName) : ''}: ${ts.flattenDiagnosticMessageText(d.messageText, '\n')}`,
      ),
  }
}

test('every file in shared/core/ but the six is held to ES libraries, and passes', () => {
  const { own, strangers, errors } = compile('tsconfig.core.json')
  const expected = readdirSync(CORE, { recursive: true, withFileTypes: true })
    .filter(
      (entry) =>
        entry.isFile() && /\.[cm]?tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name),
    )
    .map((entry) => inCore(join(entry.parentPath, entry.name)))
    .filter((path) => !SIX.includes(path))
  assert.ok(expected.length > 0)
  assert.deepEqual([...own].sort(), expected.sort())
  assert.deepEqual(strangers, [])
  assert.deepEqual(errors, [])
})

for (const [what, probe] of [
  ["a page's name", 'export const title = document.title\n'],
  ['a timer', 'export const timer = setTimeout(() => undefined, 0)\n'],
  ["Node's name", 'export const folder = process.cwd()\n'],
  ['a browser type', 'export type Config = VideoEncoderConfig\n'],
]) {
  test(`${what} in shared/core/ fails`, () => {
    const { errors } = compile('tsconfig.core.json', probe)
    assert.ok(
      errors.some((e) => e.startsWith(`media/${PROBE}.ts: `)),
      errors.join('\n'),
    )
  })
}

test('a browser type in a declaration file in shared/core/ fails', () => {
  const { errors } = compile(
    'tsconfig.core.json',
    'export type Config = VideoEncoderConfig\n',
    `${PROBE}.d.ts`,
  )
  assert.ok(
    errors.some((e) => e.startsWith(`media/${PROBE}.d.ts: `)),
    errors.join('\n'),
  )
})

for (const six of SIX) {
  test(`a checked file that imports ${six} fails`, () => {
    const { errors } = compile(
      'tsconfig.core.json',
      `export type * from '../${six.replace(/\.ts$/, '')}'\n`,
    )
    assert.ok(
      errors.some((e) => e.startsWith(`${six}: `)),
      errors.join('\n'),
    )
  })
}

test('a type from mediabunny brings in files from outside shared/core/, and is refused', () => {
  const { strangers } = compile(
    'tsconfig.core.json',
    "import type { Input } from 'mediabunny'\nexport type Source = Input\n",
  )
  assert.ok(strangers.some((path) => path.includes(`${sep}mediabunny${sep}`)))
})

// The compiler passes this one: it brings the browser's names in for every file after it.
test("the browser's library asked for by name is refused, though the compiler passes it", () => {
  const { errors, strangers } = compile(
    'tsconfig.core.json',
    '/// <reference lib="dom" />\nexport const title = document.title\n',
  )
  assert.deepEqual(errors, [])
  assert.ok(strangers.length > 0)
})

test('shared/core/ but the language preference compiles as a worker reads it, and a page name fails there', () => {
  const { own, errors } = compile('tsconfig.worker.json')
  assert.deepEqual(
    SIX.filter((path) => !own.includes(path)),
    ['language/preference.ts'],
  )
  assert.deepEqual(errors, [])
  // The missing name itself, at the probe: any other error would pass a worker project that knew a page's names.
  const probed = compile('tsconfig.worker.json', 'export const title = document.title\n').errors
  assert.ok(
    probed.some((e) => e.startsWith(`media/${PROBE}.ts: Cannot find name 'document'.`)),
    probed.join('\n'),
  )
})
