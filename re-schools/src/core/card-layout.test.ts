import { describe, expect, it } from 'vitest'

import { CARD } from '../config/card'
import { describeProblem, layoutCard, type MeasureText } from './card-layout'

/** A measure where every character is as wide as a fortieth of the column, so a line holds 40. */
const COLUMN = CARD.text.right - CARD.text.left
const measure: MeasureText = (text) => (text.length * COLUMN) / 40

describe('layoutCard', () => {
  it('keeps the example card where the example video has it', () => {
    const layout = layoutCard('Studying Nonreligion', '6. Interview with a Humanist:\nMark Salter, University Chaplain', measure)
    expect(layout.problem).toBeNull()
    expect(layout.titleLines).toEqual(['Studying Nonreligion'])
    expect(layout.subtitleLines).toEqual(['6. Interview with a Humanist:', 'Mark Salter, University Chaplain'])
    expect(layout.ruleCentreY).toBeCloseTo(790 / 1080, 6)
    expect(layout.titleBaselines[0]).toBeCloseTo(748 / 1080, 6)
    expect(layout.subtitleBaselines).toHaveLength(2)
    expect(layout.subtitleBaselines[0]).toBeCloseTo(893 / 1080, 6)
    expect(layout.subtitleBaselines[1]).toBeCloseTo(988 / 1080, 6)
  })

  it('breaks at spaces, never inside a word', () => {
    const layout = layoutCard('Title', 'aaaaaaaaaa bbbbbbbbbb cccccccccc dddddddddd eeeeeeeeee', measure)
    expect(layout.subtitleLines).toEqual(['aaaaaaaaaa bbbbbbbbbb cccccccccc', 'dddddddddd eeeeeeeeee'])
  })

  it('pushes the block up a line for each subtitle line past two, the last line keeping its place', () => {
    const two = layoutCard('Title', 'one\ntwo', measure)
    const four = layoutCard('Title', 'one\ntwo\nthree\nfour', measure)
    expect(four.problem).toBeNull()
    expect(four.ruleCentreY).toBeCloseTo(two.ruleCentreY - 2 * CARD.subtitle.linePitch, 6)
    expect(four.subtitleBaselines[3]).toBeCloseTo(two.subtitleBaselines[1] ?? Number.NaN, 6)
    expect(four.titleBaselines[0]).toBeCloseTo((two.titleBaselines[0] ?? Number.NaN) - 2 * CARD.subtitle.linePitch, 6)
  })

  it('keeps the title clear of the logo at the card’s limit', () => {
    const logoBottom = CARD.logo.top + CARD.logo.maxHeight
    for (const [title, subtitle] of [
      ['Title', 'one\ntwo\nthree\nfour'],
      ['A title of two lines that runs on past the first', 'one\ntwo\nthree'],
    ] as const) {
      const layout = layoutCard(title, subtitle, measure)
      expect(layout.problem).toBeNull()
      const firstBaseline = layout.titleBaselines[0] ?? Number.NaN
      expect(firstBaseline - CARD.title.size).toBeGreaterThan(logoBottom)
    }
  })

  it('refuses a subtitle past the room and says how much to cut', () => {
    const layout = layoutCard('Title', 'one\ntwo\nthree\nfour\nfive five', measure)
    expect(layout.problem).toEqual({ kind: 'too-many-lines', field: 'subtitle', lines: 5, allowed: 4, overByCharacters: 9 })
  })

  it('gives a two-line title one subtitle line fewer', () => {
    const layout = layoutCard('A title of two lines that runs on past the first', 'one\ntwo\nthree\nfour', measure)
    expect(layout.titleLines).toHaveLength(2)
    expect(layout.problem).toMatchObject({ kind: 'too-many-lines', field: 'subtitle', allowed: 3 })
  })

  it('refuses a title of three lines', () => {
    const layout = layoutCard('a'.repeat(30) + ' ' + 'b'.repeat(30) + ' ' + 'c'.repeat(30), '', measure)
    expect(layout.problem).toMatchObject({ kind: 'too-many-lines', field: 'title', lines: 3, allowed: 2 })
  })

  it('refuses a word wider than the column, and an empty title', () => {
    expect(layoutCard('x'.repeat(41), '', measure).problem).toEqual({ kind: 'word-too-long', field: 'title', word: 'x'.repeat(41) })
    expect(layoutCard('  ', 'subtitle', measure).problem).toEqual({ kind: 'title-missing' })
  })

  it('takes an empty subtitle', () => {
    const layout = layoutCard('Title', '', measure)
    expect(layout.problem).toBeNull()
    expect(layout.subtitleLines).toEqual([])
    expect(layout.ruleCentreY).toBeCloseTo(CARD.rule.centreY, 6)
  })
})

describe('describeProblem', () => {
  it('says what is wrong and what to do', () => {
    expect(describeProblem({ kind: 'too-many-lines', field: 'subtitle', lines: 5, allowed: 4, overByCharacters: 9 })).toBe(
      'The subtitle needs 5 lines and the card has room for 4 lines. Cut about 9 characters.',
    )
    expect(describeProblem({ kind: 'title-missing' })).toBe('Type a title for the card.')
  })
})
