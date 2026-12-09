// The language machinery that UVT-15 added to shared/core/language/ from the
// Finisher at f334d3f7 stays the Finisher's until the Finisher switches to it
// (its wish VH-254.2): compile.ts and intl.ts byte for byte; the remembered
// language's two routines and the switcher's segments, body for body, their
// types free to differ; the language tag, the default and the names,
// declaration for declaration. A change to one copy alone fails here. The
// comparison lives outside shared/, which reads no tool. A parent commit
// retires it just before the Finisher's switch commit lands, so each commit
// stays green.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'

/** A path from the repository's root. */
const root = (path) => fileURLToPath(new URL(`../${path}`, import.meta.url))

/** Each shared file beside the Finisher's copy it was added from, byte for byte. */
const FILES = [
  ['shared/core/language/compile.ts', 'finisher/src/i18n/compile.ts'],
  ['shared/core/language/intl.ts', 'finisher/src/i18n/intl.ts'],
]

/** Each shared routine beside the Finisher's: its body the same, its signature free to take other types. */
const ROUTINES = [
  [
    'shared/core/language/preference.ts',
    'finisher/src/i18n/preference.ts',
    'readLanguagePreference',
  ],
  [
    'shared/core/language/preference.ts',
    'finisher/src/i18n/preference.ts',
    'writeLanguagePreference',
  ],
  ['shared/core/language/options.ts', 'finisher/src/ui/language-switcher.ts', 'languageOptions'],
]

/** Each shared declaration beside the Finisher's: the whole statement the same, `export` and all. */
const DECLARATIONS = [
  ['shared/core/language/languages.ts', 'finisher/src/config/languages.ts', 'LanguageTag'],
  ['shared/core/language/languages.ts', 'finisher/src/config/languages.ts', 'DEFAULT_LANGUAGE'],
  ['shared/core/language/languages.ts', 'finisher/src/config/languages.ts', 'LANGUAGE_NAMES'],
]

/** Whether a statement carries a modifier of the kind given. */
const has = (statement, kind) =>
  ts.canHaveModifiers(statement) && (ts.getModifiers(statement) ?? []).some((m) => m.kind === kind)

/** The names a top-level statement declares in the module's own scope. */
const declaredBy = (statement) => {
  if (ts.isVariableStatement(statement)) {
    // Every name a declarator binds, destructured ones included: `const { a } = …` declares `a`.
    const bound = (name) =>
      ts.isIdentifier(name)
        ? [name.text]
        : name.elements.flatMap((e) => (ts.isOmittedExpression(e) ? [] : bound(e.name)))
    return statement.declarationList.declarations.flatMap((d) => bound(d.name))
  }
  const named =
    ts.isFunctionDeclaration(statement) ||
    ts.isClassDeclaration(statement) ||
    ts.isInterfaceDeclaration(statement) ||
    ts.isTypeAliasDeclaration(statement) ||
    ts.isEnumDeclaration(statement) ||
    ts.isModuleDeclaration(statement)
  return named && statement.name && ts.isIdentifier(statement.name) ? [statement.name.text] : []
}

/**
 * The one statement that declares `name` in a module's source and exports it
 * directly by that name. Any other way the name could be exported or declared
 * fails rather than being compared wrong: a second declaration of the name,
 * an overload, a namespace merged into it, a default export, an
 * `export { … }` or `export * as` that names it (a re-export, or another
 * function exported under its name), or a module augmentation. The source
 * is read twice: statement by statement, and by TypeScript's checker, whose
 * module symbol must hold the name with exactly one declaration, inside that
 * statement.
 *
 * @param {string} text the module's source
 * @param {string} path the module's path, for the message
 * @param {string} name the exported name
 * @returns {ts.Statement} the statement
 */
const declarationIn = (text, path, name) => {
  const file = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS)
  const exportsByList = file.statements.filter(
    (s) =>
      ts.isExportDeclaration(s) &&
      (s.exportClause === undefined ||
        (ts.isNamedExports(s.exportClause) &&
          s.exportClause.elements.some((e) => e.name.text === name)) ||
        (ts.isNamespaceExport(s.exportClause) && s.exportClause.name.text === name)),
  )
  if (exportsByList.length > 0)
    throw new Error(`${path}: ${name} is exported by an export list or a star export, not directly`)
  // A module augmentation or a global block can merge into a name from outside its one statement.
  if (
    file.statements.some(
      (s) =>
        ts.isModuleDeclaration(s) &&
        (ts.isStringLiteral(s.name) || (s.flags & ts.NodeFlags.GlobalAugmentation) !== 0),
    )
  ) {
    throw new Error(`${path}: a module augmentation or global block, which can merge into ${name}`)
  }
  const declaring = file.statements.filter((s) => declaredBy(s).includes(name))
  if (declaring.length !== 1)
    throw new Error(`${path}: ${name} is declared ${declaring.length} times, not once`)
  const [statement] = declaring
  if (
    !has(statement, ts.SyntaxKind.ExportKeyword) ||
    has(statement, ts.SyntaxKind.DefaultKeyword)
  ) {
    throw new Error(`${path}: ${name} is not a direct, named export`)
  }
  const symbol = exportedSymbol(file, name)
  const declarations = symbol?.declarations ?? []
  const inside = (node) => node !== undefined && (node === statement || inside(node.parent))
  if (declarations.length !== 1 || !inside(declarations[0])) {
    throw new Error(
      `${path}: the module exports ${name} with ${declarations.length} declaration(s), not its one statement`,
    )
  }
  return statement
}

/**
 * The symbol a module exports under `name`, as TypeScript's checker sees the
 * file alone: no other file read, no library, so nothing outside it merges in.
 *
 * @param {ts.SourceFile} file the module, parsed
 * @param {string} name the exported name
 * @returns {ts.Symbol | undefined} the symbol, if the module exports one
 */
const exportedSymbol = (file, name) => {
  const host = {
    getSourceFile: (fileName) => (fileName === file.fileName ? file : undefined),
    getDefaultLibFileName: () => 'lib.d.ts',
    writeFile: () => {},
    getCurrentDirectory: () => '/',
    getCanonicalFileName: (fileName) => fileName,
    useCaseSensitiveFileNames: () => true,
    getNewLine: () => '\n',
    fileExists: (fileName) => fileName === file.fileName,
    readFile: () => undefined,
  }
  const program = ts.createProgram({
    rootNames: [file.fileName],
    options: { noLib: true, noResolve: true, types: [] },
    host,
  })
  const checker = program.getTypeChecker()
  const module = checker.getSymbolAtLocation(file)
  return module ? checker.getExportsOfModule(module).find((s) => s.name === name) : undefined
}

/** The one direct, named export of `name` in a module of the checkout. */
const declarationOf = (path, name) => declarationIn(readFileSync(root(path), 'utf8'), path, name)

/**
 * A function's body as written, from its one declaration; a failure where the
 * name is not a function with a body.
 *
 * @param {ts.Statement} declaration the statement declaring it
 * @param {string} where the module and name, for the message
 * @returns {string} the body's text
 */
const bodyIn = (declaration, where) => {
  assert.ok(
    ts.isFunctionDeclaration(declaration) && declaration.body,
    `${where} is a function with a body`,
  )
  // A generator or async function runs its body only when awaited or advanced: the same text, another routine.
  assert.ok(
    !declaration.asteriskToken && !has(declaration, ts.SyntaxKind.AsyncKeyword),
    `${where} is a plain function, neither a generator nor async`,
  )
  return declaration.body.getText()
}

/** A function's body in a module of the checkout. */
const bodyOf = (path, name) => bodyIn(declarationOf(path, name), `${path}: ${name}`)

/**
 * A shared routine's parameters against the Finisher's: the same names, in the
 * same order, rest and optional alike; their types free to differ. The shared
 * copy takes every parameter as given, never a default nor a `?`, so its key
 * is always the caller's (UVT-15), where the Finisher's may default it.
 *
 * @param {ts.Statement} shared the shared routine's declaration
 * @param {ts.Statement} finisher the Finisher's routine's declaration
 * @param {string} where the module and name, for the message
 */
const assertParameters = (shared, finisher, where) => {
  assert.ok(
    ts.isFunctionDeclaration(shared) && ts.isFunctionDeclaration(finisher),
    `${where} are functions`,
  )
  const shape = (parameter) => ({
    name: parameter.name.getText(),
    rest: parameter.dotDotDotToken !== undefined,
    optional: parameter.questionToken !== undefined,
  })
  assert.deepEqual(
    shared.parameters.map(shape),
    finisher.parameters.map(shape).map((p) => ({ ...p, optional: false })),
    `${where} takes the Finisher's parameters, in its order, none optional`,
  )
  for (const parameter of shared.parameters) {
    assert.ok(
      parameter.initializer === undefined,
      `${where}: ${parameter.name.getText()} has no default`,
    )
  }
}

/**
 * The statements a module holds besides imports: each must be one of the
 * declarations named, so nothing after them changes what they export.
 *
 * @param {string} text the module's source
 * @param {string} path the module's path, for the message
 * @param {string[]} names the declarations it may hold
 */
const assertOnly = (text, path, names) => {
  const file = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS)
  for (const statement of file.statements) {
    if (ts.isImportDeclaration(statement)) continue
    const declared = declaredBy(statement)
    assert.ok(
      declared.length > 0 && declared.every((name) => names.includes(name)),
      `${path}: holds only ${names.join(', ')}; found \`${statement.getText().slice(0, 60)}\``,
    )
  }
}

for (const [shared, finisher] of FILES) {
  test(`${shared} is the Finisher's bytes`, () => {
    assert.ok(
      readFileSync(root(shared)).equals(readFileSync(root(finisher))),
      `${shared} differs from ${finisher}`,
    )
  })
}

for (const [shared, finisher, name] of ROUTINES) {
  test(`${shared}'s ${name} has the Finisher's body and parameters`, () => {
    assert.equal(bodyOf(shared, name), bodyOf(finisher, name))
    assertParameters(
      declarationOf(shared, name),
      declarationOf(finisher, name),
      `${shared}: ${name}`,
    )
  })
}

for (const [shared, finisher, name] of DECLARATIONS) {
  test(`${shared}'s ${name} is the Finisher's declaration`, () => {
    assert.equal(declarationOf(shared, name).getText(), declarationOf(finisher, name).getText())
  })
}

test('shared/core/language/languages.ts holds the three declarations and nothing else', () => {
  const path = 'shared/core/language/languages.ts'
  assertOnly(
    readFileSync(root(path), 'utf8'),
    path,
    DECLARATIONS.map(([, , name]) => name),
  )
})

test("the shared language names and default are the Finisher's when the modules run", async () => {
  // Node strips the types; neither module imports another, so each loads alone.
  const shared = await import(new URL('../shared/core/language/languages.ts', import.meta.url).href)
  const finisher = await import(
    new URL('../finisher/src/config/languages.ts', import.meta.url).href
  )
  assert.deepEqual(shared.LANGUAGE_NAMES, finisher.LANGUAGE_NAMES)
  assert.equal(shared.DEFAULT_LANGUAGE, finisher.DEFAULT_LANGUAGE)
})

// The resolver itself, on fixtures: each way a copy could diverge while its
// name still resolves must fail, and the plain case must pass.
const FUNCTION = 'export function pick(items) {\n  return items[0]\n}\n'

test('a direct, named export resolves, and its body is compared as written', () => {
  const body = bodyIn(declarationIn(FUNCTION, 'fixture.ts', 'pick'), 'fixture')
  assert.equal(body, '{\n  return items[0]\n}')
  const commented = FUNCTION.replace('return', '// changed\n  return')
  assert.notEqual(bodyIn(declarationIn(commented, 'fixture.ts', 'pick'), 'fixture'), body)
})

for (const [why, text] of [
  [
    'a default export with another function exported under the name',
    'export default function pick(items) {\n  return items[0]\n}\nfunction other() {}\nexport { other as pick }\n',
  ],
  ['a re-export of the name', "export { pick } from './elsewhere'\n"],
  ['a star export beside the declaration', `${FUNCTION}export * from './elsewhere'\n`],
  [
    'a namespace merged into the function',
    `${FUNCTION}export namespace pick {\n  export const extra = 1\n}\n`,
  ],
  ['an overload', `export function pick(items: string[]): string\n${FUNCTION}`],
  ['a second declaration', `${FUNCTION}${FUNCTION}`],
  ['a declaration that is not exported', 'function pick(items) {\n  return items[0]\n}\n'],
  [
    'a destructured second declaration',
    `${FUNCTION}export const { pick: other, ...rest } = {}\nexport const { pick } = { pick: 42 }\n`,
  ],
  [
    'a local function exported by a list',
    'function pick(items) {\n  return items[0]\n}\nexport { pick }\n',
  ],
  ['a namespace export under the name', `${FUNCTION}export * as pick from './elsewhere'\n`],
  [
    'a module augmentation',
    `${FUNCTION}declare module './fixture' {\n  interface pick {\n    extra: number\n  }\n}\n`,
  ],
  [
    'a global block',
    `${FUNCTION}declare global {\n  interface pick {\n    extra: number\n  }\n}\n`,
  ],
  ['an import-equals under the name', `${FUNCTION}export import pick = elsewhere.pick\n`],
]) {
  test(`the resolver fails on ${why}`, () => {
    assert.throws(() => declarationIn(text, 'fixture.ts', 'pick'))
  })
}

for (const [why, text] of [
  ['a generator', 'export function* pick(items) {\n  return items[0]\n}\n'],
  ['an async function', 'export async function pick(items) {\n  return items[0]\n}\n'],
]) {
  test(`a body is not compared for ${why}`, () => {
    assert.throws(() => bodyIn(declarationIn(text, 'fixture.ts', 'pick'), 'fixture'))
  })
}

const ROUTINE = (parameters) => `export function pick(${parameters}) {\n  return items[0]\n}\n`
const routine = (parameters) => declarationIn(ROUTINE(parameters), 'fixture.ts', 'pick')

test("the parameters pass when they are the Finisher's but for a default and the types", () => {
  assert.doesNotThrow(() =>
    assertParameters(
      routine('items: string[], key: string'),
      routine("items, key = 'k'"),
      'fixture',
    ),
  )
})

for (const [why, parameters] of [
  ['swapped', 'key: string, items: string[]'],
  ['given a default', "items: string[], key = 'k'"],
  ['made optional', 'items: string[], key?: string'],
  ['one fewer', 'items: string[]'],
]) {
  test(`the parameters fail when ${why}`, () => {
    assert.throws(() =>
      assertParameters(routine(parameters), routine("items, key = 'k'"), 'fixture'),
    )
  })
}

test('a module that changes a declaration after it fails', () => {
  const text = "export const NAMES = { a: 'A' }\nObject.assign(NAMES, { a: 'B' })\n"
  assert.throws(() => assertOnly(text, 'fixture.ts', ['NAMES']))
  assert.doesNotThrow(() =>
    assertOnly("import x from './x'\nexport const NAMES = { a: 'A' }\n", 'fixture.ts', ['NAMES']),
  )
})

test('the resolver takes a direct export that a list also exports under another name', () => {
  assert.doesNotThrow(() =>
    declarationIn(`${FUNCTION}export { pick as alternate }\n`, 'fixture.ts', 'pick'),
  )
})
