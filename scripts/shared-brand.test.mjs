// The brand files and the language-preference key that UVT-11's step 3 added
// to shared/ in the Finisher's bytes stay the Finisher's bytes until the
// Finisher switches to them (shared/brand/README.md). A change to one copy
// alone fails here. The comparison lives outside shared/, which reads no tool.
// A parent commit retires it just before the Finisher's switch commit lands,
// so each commit stays green.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'

/** A path from the repository's root. */
const root = (path) => fileURLToPath(new URL(`../${path}`, import.meta.url))

/** Each shared brand file beside the Finisher's copy it was added from. */
const PAIRS = [
  ['shared/brand/tokens.brand.css', 'finisher/src/styles/tokens.brand.css'],
  ['shared/brand/uon-logo-white.svg', 'finisher/src/assets/uon-logo-white.svg'],
  ['shared/brand/lora-bold.woff2', 'finisher/src/assets/lora-bold.woff2'],
  ['shared/brand/OFL.txt', 'finisher/src/assets/OFL.txt'],
]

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

for (const [shared, finisher] of PAIRS) {
  test(`${shared} is the Finisher's bytes`, () => {
    assert.ok(
      readFileSync(root(shared)).equals(readFileSync(root(finisher))),
      `${shared} differs from ${finisher}`,
    )
  })
}

test("the shared language-preference key is the Finisher's", () => {
  assert.equal(
    keyIn('shared/core/language-preference.ts'),
    keyIn('finisher/src/config/languages.ts'),
  )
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
