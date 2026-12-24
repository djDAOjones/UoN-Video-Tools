/** VNG-5: each problem said once, when it comes, whichever field brings it out. */

import { expect, it } from 'vitest'

import { problemNews } from './problem-news'
import type { FitProblem } from './text-fit'

const NO_NAME: FitProblem = { kind: 'no-name', row: 'name' }
const LONG: FitProblem = { kind: 'too-long', row: 0, over: 'Engineering' }
const TALL: FitProblem = { kind: 'too-tall', row: 2, canGo: true }
const NONE: ReadonlySet<string> = new Set()

it('says a problem once, and not again while it stands', () => {
  const first = problemNews([LONG], NONE, 0, true)
  expect(first.fresh).toEqual([LONG])
  expect(problemNews([LONG], first.told, 0, false).fresh).toEqual([])
  expect(problemNews([LONG], first.told, 1, true).fresh).toEqual([])
})

it('says a problem that leaving one field brings out at another', () => {
  const lines = problemNews([], NONE, 2, true)
  expect(problemNews([TALL], lines.told, 'name', true).fresh).toEqual([TALL])
})

it('says every problem that is new, in the rows\' order', () => {
  expect(problemNews([NO_NAME, LONG], NONE, 0, true).fresh).toEqual([NO_NAME, LONG])
})

it('says a row\'s problem again after it was typed in and still stands, and one that was put right and came back', () => {
  const first = problemNews([LONG], NONE, 0, true)
  expect(problemNews([LONG], first.told, 0, true).fresh).toEqual([LONG])
  const right = problemNews([], first.told, 0, true)
  expect(problemNews([LONG], right.told, 1, false).fresh).toEqual([LONG])
})
