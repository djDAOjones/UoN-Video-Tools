/**
 * The UoN pack's language settings (VNG-4): its key is the one the Finisher
 * and the lobbies remember the page language under (the parent's
 * `shared/core/language-preference.ts`, UVT-11), so a choice made on one of
 * the University's pages carries to the others on the same site; and better
 * wording goes where the Finisher's goes (the parent's decision of
 * 2026-12-04, UVT-11's step 4: "Same as Finisher").
 */

import { readFileSync } from 'node:fs'

import ts from 'typescript'
import { describe, expect, it } from 'vitest'

import { LANGUAGE_PREFERENCE_KEY } from '../../../shared/core/language-preference'
import { readPack } from '../../scripts/brand-packs.mjs'

/**
 * The Finisher's address for better wording, read from its source as the
 * parent's lobby test reads it (`scripts/build-lobby.test.mjs`): a tool never
 * imports another (the parent's rules, Always), so the file is parsed, not run.
 */
function finisherAddress(): string {
  const path = new URL('../../../finisher/src/config/feedback.ts', import.meta.url)
  const file = ts.createSourceFile(
    'feedback.ts',
    readFileSync(path, 'utf8'),
    ts.ScriptTarget.Latest,
    true,
  )
  const exportedConst = (statement: ts.Statement): statement is ts.VariableStatement =>
    ts.isVariableStatement(statement) &&
    (statement.declarationList.flags & ts.NodeFlags.Const) !== 0 &&
    (ts.getModifiers(statement) ?? []).some((m) => m.kind === ts.SyntaxKind.ExportKeyword)
  const found = file.statements.flatMap((statement) =>
    exportedConst(statement)
      ? statement.declarationList.declarations.flatMap((d) =>
          ts.isIdentifier(d.name) &&
          d.name.text === 'TRANSLATION_FEEDBACK_ADDRESS' &&
          d.initializer &&
          ts.isStringLiteral(d.initializer)
            ? [d.initializer.text]
            : [],
        )
      : [],
  )
  expect(found, 'the Finisher exports its address once, a const string').toHaveLength(1)
  return found[0] ?? ''
}

describe('the UoN pack’s language settings', () => {
  const pack = readPack('uon')

  it('remembers the language under the key every University page shares', () => {
    expect(pack.languageKey).toBe(LANGUAGE_PREFERENCE_KEY)
  })

  it('sends better wording where the Finisher sends it', () => {
    expect(pack.translationFeedback).toBe(finisherAddress())
  })
})
