/**
 * What the log's callers are handed to prove that none of an error's words
 * are kept (VH-262): things thrown that carry what somebody typed, and the
 * problem report as the page makes it.
 */

import { expect } from 'vitest'

import { buildDiagnosticsBundle } from '../../../../shared/core/diagnostics'
import { REDACTED } from '../../../../shared/core/redact'
import { feedbackDetails } from '../../core/interface/feedback'

/** An error whose message, name and stack are all typed words. */
function typedError(): Error {
  const error = new Error('Marlowe, 20123456')
  error.name = 'Quillon'
  error.stack = 'Quillon: Marlowe, 20123456\n    at Thessaly (Ravensworth.js:1:2)'
  return error
}

/** Each kind of thing thrown, by what it is, and the kind it is kept as. */
export const THROWN: ReadonlyArray<readonly [what: string, thrown: unknown, kind: string]> = [
  ['an error made of typed words', typedError(), 'Unknown kind'],
  ['a thrown string', 'Marlowe, 20123456', 'Unknown kind'],
  [
    'a message of several lines',
    new TypeError('Marlowe\n20123456\n    at Thessaly (Ravensworth.js:1:2)'),
    'TypeError',
  ],
]

const TYPED = /marlowe|20123456|quillon|thessaly|ravensworth/i

/** The report a person could send now, having proved that nothing typed is in it or in what it is made from. */
export function reportWithoutWords(): string {
  const bundle = buildDiagnosticsBundle()
  const report = feedbackDetails(bundle, { browser: 'Chrome', fileNames: [], marker: REDACTED }).join('\n')
  expect(report).not.toMatch(TYPED)
  expect(JSON.stringify(bundle)).not.toMatch(TYPED)
  return report
}
