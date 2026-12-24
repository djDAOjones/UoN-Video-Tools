/**
 * VNG-20: which letters the page takes as drawn, on a surface that answers
 * with the boxes GitHub's Linux machine measured in Chromium 141 on
 * 2026-12-24 (its run 51636957335), in the name's face. What a browser
 * measures is the built page's checks.
 */

import { expect, it } from 'vitest'

import { rulerOn } from './ink'

/** The four sides of a character's ink: left, right, above, below. */
type Box = readonly [left: number, right: number, above: number, below: number]

const FACE = { sizePx: 128, weight: 700 } as const

/** Liberation Sans's own empty box, drawn for a letter no typeface has. */
const EMPTY: Box = [-12, 84, 89, 0]
/** Unifont's picture of a code point's number, drawn for one Unicode has not filled. */
const NUMBER: Box = [-6, 122, 106, 10]
/** Its picture of a place that is no character, as WebKit 26 measured it there. */
const NO_CHARACTER: Box = [2, 130, 114, 18]
/** The dotted circle a lone mark is set on, before the empty box and after it. */
const CIRCLE_THEN_BOX: Box = [-6, 160.063, 89, 0]
const BOX_THEN_CIRCLE: Box = [-12, 166, 89, 0]

/** A ruler over a surface that has these characters, and the empty box for any other. */
const rulerWith = (drawn: Readonly<Record<string, Box>>) => {
  const measureText = (text: string) => {
    const [left, right, above, below] = drawn[text] ?? EMPTY
    return { actualBoundingBoxLeft: left, actualBoundingBoxRight: right, actualBoundingBoxAscent: above, actualBoundingBoxDescent: below }
  }
  // @ts-expect-error -- a stand-in: the ruler reads a measurement's four sides and no more
  return rulerOn({ font: '', textAlign: 'start', textBaseline: 'top', direction: 'inherit', measureText })
}

/** Linux with Unifont, as Playwright installs it, and with only the typefaces beside it. */
const LETTERS: Readonly<Record<string, Box>> = { A: [-3, 90, 89, 0], 'ا': [-10, 26, 100, 2], 电: [-7, 129, 108, 16], '😀': [0, 160, 119, 32] }
const withUnifont = rulerWith({ ...LETTERS, '\u0378': NUMBER, '\u0530': NUMBER, '\u03a2': NUMBER, '\u{1d455}': NUMBER, ᲀ: NUMBER, '\ufdd0': NO_CHARACTER })
const CIRCLES: Readonly<Record<string, Box>> = { '\u25cc\uffff': CIRCLE_THEN_BOX, '\uffff\u25cc': BOX_THEN_CIRCLE }
const without = rulerWith({ ...LETTERS, ...CIRCLES, '\u17b6': CIRCLE_THEN_BOX, '\u17c1': BOX_THEN_CIRCLE })

it.each([
  ['with Unifont', withUnifont],
  ['without it', without],
])('refuses a letter no typeface has, on Linux %s', (_, { canDraw }) => {
  for (const missing of ['\uffff', '\ufdd0', '\u0378', '\u0530', '\u{13000}']) expect(canDraw(missing, FACE, 'Arial'), missing).toBe(false)
  for (const letter of Object.keys(LETTERS)) expect(canDraw(letter, FACE, 'Arial'), letter).toBe(true)
})

it('refuses a vowel sign no typeface has, drawn as a dotted circle and the empty box', () => {
  for (const sign of ['\u17b6', '\u17c1']) expect(without.canDraw(sign, FACE, 'Arial'), sign).toBe(false)
  expect(rulerWith({ ...CIRCLES, '\u17b6': [-6, 118, 89, 12] }).canDraw('\u17b6', FACE, 'Arial')).toBe(true)
})

// U+1C80 stands for one: the box is the picture's, the letter is Unicode's.
it('keeps a real letter that fills the same box as the picture of a number', () => {
  expect(withUnifont.canDraw('ᲀ', FACE, 'Arial')).toBe(true)
})

it('keeps a letter newer than the browser, unassigned to it, that a typeface draws', () => {
  // U+0378 stands for it, which this device draws and the browser does not know.
  const { canDraw } = rulerWith({ ...LETTERS, '\u0378': [-4, 80, 90, 1], '\u03a2': NUMBER, '\u{1d455}': NUMBER })
  expect(canDraw('\u0378', FACE, 'Arial')).toBe(true)
})
