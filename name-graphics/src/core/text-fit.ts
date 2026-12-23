/**
 * Whether a graphic's words fit its style, and where each row sits (VNG-5, by
 * the owner's rulings in PLAN-18 and wish PLAN-18.6). The ink is measured by
 * the caller, in the face the export draws, so this stays free of the DOM:
 * the page measures on a canvas (`src/adapters/ink.ts`), and VNG-6's worker
 * can do the same and get the same rows.
 *
 * Nothing is ever shrunk or cut. A row too long for the style, or rows whose
 * letters are too tall to sit clear of each other, is a problem named at a
 * row of the form.
 */

import type { GraphicStyle, TextFace } from './graphic-style'
import { drawnRows, type GraphicForm, type GraphicRow, type RowId } from './name-graphic'

/** The way a row's script runs. */
export type Direction = 'ltr' | 'rtl'

/** A row's ink about the point it is set from, its text's left end on the baseline: how far it reaches each way, all but `leftPx` usually positive. */
export interface Ink {
  /** How far the ink reaches left of the point; negative where it starts to the right of it. */
  readonly leftPx: number
  readonly rightPx: number
  readonly abovePx: number
  readonly belowPx: number
}

/** Measures a row's ink in a face, set from its left end in a direction. */
export type MeasureInk = (text: string, face: TextFace, fontFamily: string, direction: Direction) => Ink

/** A row in its place, in pixels of the native frame: `xPx` its text's left end, `baselinePx` its baseline. */
interface PlacedRow extends GraphicRow {
  readonly face: TextFace
  readonly direction: Direction
  readonly xPx: number
  readonly baselinePx: number
}

/** Why a graphic cannot be made as typed, and the row of the form to say it at. */
type FitProblem =
  /** No name is typed: a graphic is a name and up to three lines (PLAN-18). */
  | { readonly kind: 'no-name'; readonly row: 'name' }
  | {
      readonly kind: 'too-long'
      readonly row: RowId
      /** The end of the row that does not fit, from a word's start where the row has one. */
      readonly over: string
    }
  | { readonly kind: 'too-tall'; readonly row: RowId }

/** The rows in their places, or every problem in the way. */
export type Fit =
  | { readonly fits: true; readonly rows: readonly PlacedRow[] }
  | { readonly fits: false; readonly problems: readonly FitProblem[] }

/** The scripts written right to left, by Unicode's script names. */
const RTL =
  /[\p{Script=Hebrew}\p{Script=Arabic}\p{Script=Syriac}\p{Script=Thaana}\p{Script=Nko}\p{Script=Samaritan}\p{Script=Mandaic}\p{Script=Adlam}\p{Script=Hanifi_Rohingya}\p{Script=Mende_Kikakui}\p{Script=Yezidi}]/u

/**
 * The way a row runs: its first letter's, as Unicode's bidirectional rule
 * gives a paragraph its direction; left to right where it has no letter.
 *
 * @param text - The row's text.
 * @returns The row's base direction.
 */
export function directionOf(text: string): Direction {
  const letter = /\p{L}/u.exec(text)?.[0]
  return letter !== undefined && RTL.test(letter) ? 'rtl' : 'ltr'
}

/** The next even whole number at or above a length, so half of it is whole at 1920 × 1080. */
const evenUp = (px: number): number => 2 * Math.ceil(px / 2)
/** The next even whole number at or below a length. */
const evenDown = (px: number): number => 2 * Math.floor(px / 2)

/** Whether a row's ink, set from the style's text start, lies inside the bounds. */
function isInside(ink: Ink, style: GraphicStyle): boolean {
  return style.textStartPx - ink.leftPx >= style.inkLeftPx && style.textStartPx + ink.rightPx <= style.inkRightPx
}

/**
 * The end of a row that does not fit: what is left after the longest start
 * that does, taken back to a word's start where that start holds a space. Cut
 * only between whole characters as a reader sees them, never inside a joined
 * letter or an emoji.
 */
function overOf(text: string, fits: (start: string) => boolean): string {
  const characters = [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(text)].map(
    ({ segment }) => segment,
  )
  // The longest start that fits, by halving: a start's width grows with its length, near enough for a hint.
  let kept = 0
  let refused = characters.length
  while (refused - kept > 1) {
    const middle = Math.floor((kept + refused) / 2)
    if (fits(characters.slice(0, middle).join(''))) kept = middle
    else refused = middle
  }
  const isSpace = (character: string | undefined): boolean => character === ' '
  if (!isSpace(characters[kept])) {
    const space = characters.slice(0, kept).lastIndexOf(' ')
    if (space > 0) kept = space
  }
  return characters.slice(kept).join('').trim()
}

/**
 * The baselines for rows with this ink: the style's own where every row
 * clears, otherwise as near them as the clear ink allows, on even pixels;
 * null where the bar cannot hold the rows clear of each other.
 */
function baselinesFor(inks: readonly Ink[], defaults: readonly number[], style: GraphicStyle): number[] | null {
  const clear = style.clearInkPx
  // The least step from the row before to each row; the first from the bar's top.
  const steps = inks.map((ink, index) => evenUp((inks[index - 1]?.belowPx ?? 0) + clear + ink.abovePx))
  const lowest = evenDown(style.bar.heightPx - clear - (inks.at(-1)?.belowPx ?? 0))
  // Down the rows, each pushed below its style's baseline only as far as the row before asks.
  const placed: number[] = []
  for (const [index, step] of steps.entries())
    placed.push(Math.max(defaults[index] ?? 0, (placed[index - 1] ?? 0) + step))
  // Then up from the bar's bottom, each lifted only as far as the row after asks.
  let limit = lowest
  const settled = placed.reduceRight<number[]>((below, baseline, index) => {
    const lifted = Math.min(baseline, limit)
    limit = lifted - (steps[index] ?? 0)
    return [lifted, ...below]
  }, [])
  // What is left above the first row: negative where the rows ask for more than the bar's height.
  return limit >= 0 ? settled : null
}

/**
 * Lays a form's words out in a style, or says everything that stops them.
 *
 * @param form - The form's name and lines, as typed.
 * @param style - The style they are drawn in.
 * @param measure - Measures a row's ink in the face the export draws.
 * @returns Each row in its place; or the problems, each at its row of the form, from the top.
 */
export function fitForm(form: Pick<GraphicForm, 'name' | 'lines'>, style: GraphicStyle, measure: MeasureInk): Fit {
  const rows = drawnRows(form).map((row) => {
    const face = row.row === 'name' ? style.name : style.line
    const direction = directionOf(row.text)
    const inkOf = (text: string): Ink => measure(text, face, style.fontFamily, direction)
    return { ...row, face, direction, inkOf, ink: inkOf(row.text) }
  })

  const problems: FitProblem[] = rows[0]?.row === 'name' ? [] : [{ kind: 'no-name', row: 'name' }]
  for (const { row, text, inkOf, ink } of rows)
    if (!isInside(ink, style))
      problems.push({ kind: 'too-long', row, over: overOf(text, (start) => isInside(inkOf(start), style)) })

  const inks = rows.map(({ ink }) => ink)
  const last = rows.at(-1)
  const baselines = baselinesFor(inks, style.baselinesPx[rows.length - 1] ?? [], style)
  if (last !== undefined && baselines === null) problems.push({ kind: 'too-tall', row: last.row })

  if (problems.length > 0 || baselines === null) return { fits: false, problems }
  return {
    fits: true,
    rows: rows.map(({ row, text, face, direction }, index) => ({
      row,
      text,
      face,
      direction,
      xPx: style.textStartPx,
      baselinePx: style.bar.topPx + (baselines[index] ?? 0),
    })),
  }
}
