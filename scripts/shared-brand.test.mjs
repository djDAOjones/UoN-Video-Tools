// The University's brand files, a protected trademark among them, and the one
// language-preference key every tool shares. No byte of a brand file changes
// unnoticed: each is held to a fixed SHA-256, and the key to its exact value,
// since a changed key forgets every choice people have made. The digests are
// those the files had in the Finisher and in shared/ when the two were still
// compared here (UVT-11), and are changed only with a decision that names the
// new file (shared/brand/README.md).
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'

/** A path from the repository's root. */
const root = (path) => fileURLToPath(new URL(`../${path}`, import.meta.url))

/** Each file of the University's brand, with the SHA-256 of its bytes. */
const DIGESTS = {
  'shared/brand/uon/tokens.css': '3734582655ccc9c9420fe537e2b36a0b3ea0459b9bc43417f49a6f2238bf66f3',
  'shared/brand/uon/assets/logo.svg': '956f2d19136400bcd8b391a921c4256a117dd7c16179cb97c7f0025afb763549',
  'shared/brand/uon/assets/lora-bold.woff2': 'c05fd5289492ed310ed882259b944ca5287e76e572a65d92d3941f9f44f0342a',
  'shared/brand/uon/assets/OFL.txt': '948aed765160f7b974105606c21994715a171f89fca48e57bf1e0a23aca0bef1',
}

/**
 * The string a module's text exports as `LANGUAGE_PREFERENCE_KEY`, read by
 * TypeScript's own parser, so comments never count. Exactly one exported
 * `const` of that name must exist, and its whole initializer must be one string
 * literal, so a computed, continued or repeated key fails rather than being
 * read wrong.
 *
 * @param {string} text the module's source
 * @param {string} path the module's path, for the message
 * @returns {string} the key
 */
const keyOf = (text, path) => {
  const file = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, false, ts.ScriptKind.TS)
  const found = file.statements.flatMap((statement) =>
    ts.isVariableStatement(statement) &&
    statement.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword) &&
    (statement.declarationList.flags & ts.NodeFlags.Const) !== 0
      ? statement.declarationList.declarations.filter(
          (d) => ts.isIdentifier(d.name) && d.name.text === 'LANGUAGE_PREFERENCE_KEY',
        )
      : [],
  )
  assert.equal(found.length, 1, `${path} exports const LANGUAGE_PREFERENCE_KEY once`)
  const value = found[0].initializer
  assert.ok(
    value && ts.isStringLiteral(value),
    `${path}: LANGUAGE_PREFERENCE_KEY is one string literal`,
  )
  return value.text
}

/** The key a module in the checkout exports. */
const keyIn = (path) => keyOf(readFileSync(root(path), 'utf8'), path)

for (const [path, digest] of Object.entries(DIGESTS)) {
  test(`${path} is the file that was checked, byte for byte`, () => {
    assert.equal(
      createHash('sha256').update(readFileSync(root(path))).digest('hex'),
      digest,
      `${path} has changed: a brand file changes only by a decision (shared/brand/README.md)`,
    )
  })
}

test('the shared language-preference key is the one browsers already hold', () => {
  assert.equal(keyIn('shared/core/language-preference.ts'), 'uon-video-helper:language')
})

test('a key that is computed, continued, repeated, commented out, not exported or missing is refused', () => {
  assert.equal(keyOf("export const LANGUAGE_PREFERENCE_KEY = 'k'\n", 'plain'), 'k')
  assert.equal(
    keyOf("// a note\nexport const LANGUAGE_PREFERENCE_KEY = 'k' // the key\n", 'noted'),
    'k',
  )
  for (const text of [
    "export const LANGUAGE_PREFERENCE_KEY = PREFIX + 'k'\n",
    "export const LANGUAGE_PREFERENCE_KEY = 'k'\n  + '-changed'\n",
    "export const LANGUAGE_PREFERENCE_KEY = 'k'\nexport const LANGUAGE_PREFERENCE_KEY = 'j'\n",
    "/*\nexport const LANGUAGE_PREFERENCE_KEY = 'k'\n*/\n",
    "const LANGUAGE_PREFERENCE_KEY = 'k'\n",
    "export let LANGUAGE_PREFERENCE_KEY = 'k'\n",
    '',
  ]) {
    assert.throws(() => keyOf(text, 'bad'), assert.AssertionError, JSON.stringify(text))
  }
})
