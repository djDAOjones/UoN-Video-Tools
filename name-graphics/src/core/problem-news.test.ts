/** VNG-5: each problem said once, when it comes, whichever field brings it out. */

import { expect, it } from 'vitest'

import type { RowId } from './name-graphic'
import { problemNews } from './problem-news'
import type { FitProblem } from './text-fit'

const NO_NAME: FitProblem = { kind: 'no-name', row: 'name' }
const LONG: FitProblem = { kind: 'too-long', row: 0, over: 'Engineering' }
const TALL: FitProblem = { kind: 'too-tall', row: 2, canGo: true }
const NONE: ReadonlySet<string> = new Set()
const NO_ROWS: ReadonlySet<RowId> = new Set()

it('says a problem once, and not again while it stands', () => {
  const first = problemNews([LONG], NONE, new Set([0]))
  expect(first.fresh).toEqual([LONG])
  expect(problemNews([LONG], first.told, NO_ROWS).fresh).toEqual([])
  expect(problemNews([LONG], first.told, new Set([1])).fresh).toEqual([])
})

it('says a problem that leaving one field brings out at another', () => {
  const lines = problemNews([], NONE, new Set([2]))
  expect(problemNews([TALL], lines.told, new Set(['name'])).fresh).toEqual([TALL])
})

it('says every problem that is new, in the rows\' order', () => {
  expect(problemNews([NO_NAME, LONG], NONE, new Set([0])).fresh).toEqual([NO_NAME, LONG])
})

it('says a row\'s problem again after it was typed in and still stands, and one that was put right and came back', () => {
  const first = problemNews([LONG], NONE, new Set([0]))
  expect(problemNews([LONG], first.told, new Set([0])).fresh).toEqual([LONG])
  const right = problemNews([], first.told, new Set([0]))
  expect(problemNews([LONG], right.told, NO_ROWS).fresh).toEqual([LONG])
})

it('says a problem put right and brought back between two calls, where its row was typed in, and only there', () => {
  const first = problemNews([LONG, TALL], NONE, NO_ROWS)
  expect(problemNews([LONG, TALL], first.told, new Set([0])).fresh).toEqual([LONG])
})
