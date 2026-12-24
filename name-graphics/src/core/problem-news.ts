/**
 * Which of the form's problems are news (VNG-5): said once each, when a field
 * is left or another style chosen (VNG-7), and not again while they stand.
 * Leaving one field can bring out a problem at another, a name grown too tall
 * for the lines beneath it, so the news is of every problem shown, not of the
 * field left alone. Pure.
 */

import type { RowId } from './name-graphic'
import type { FitProblem } from './text-fit'

/** A problem as it was said: the same row, kind and words at fault are the same problem. */
const markOf = (problem: FitProblem): string => JSON.stringify(problem)

/** What there is to say now, and the marks of all that has been said and still stands. */
interface News {
  readonly fresh: readonly FitProblem[]
  readonly told: ReadonlySet<string>
}

/**
 * What to say when a field is left, or another style chosen.
 *
 * @param shown - The problems the form shows now, in the rows' order.
 * @param told - The marks the last call gave.
 * @param retyped - The rows being left that were typed in since they were last left, whose own problems are said again:
 *   one may have been put right in between, unseen by the last call, and come back.
 * @returns The problems to say, and the marks to give the next call: a problem put right is forgotten, so it is news if it returns.
 */
export function problemNews(
  shown: readonly FitProblem[],
  told: ReadonlySet<string>,
  retyped: ReadonlySet<RowId>,
): News {
  const fresh = shown.filter((problem) => !told.has(markOf(problem)) || retyped.has(problem.row))
  return { fresh, told: new Set(shown.map(markOf)) }
}
