/**
 * Whether a graphic's words fit its style, and where each row sits (VNG-5, by
 * the owner's rulings in PLAN-18 and wish PLAN-18.6). The ink is measured by
 * the caller, in the face the export draws, so this stays free of the DOM:
 * the page measures on a canvas (`src/adapters/ink.ts`), and VNG-6's worker
 * can do the same and get the same rows.
 *
 * Nothing is ever shrunk, cut or drawn as an empty box. A row too long for
 * the style, rows whose letters are too tall to sit clear of each other, or a
 * letter the device has no typeface for, is a problem named at a row of the
 * form.
 */

import type { GraphicStyle, TextFace } from '../../../shared/brand/graphic-style'
import { drawnRows, isSeen, type GraphicForm, type GraphicRow, type RowId } from './name-graphic'
import { isStrong } from './strong-direction'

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

/** Measures text in a face, as the export will draw it. */
export interface TextRuler {
  /** A row's ink, set from its left end in a direction. */
  readonly inkOf: (text: string, face: TextFace, fontFamily: string, direction: Direction) => Ink
  /** Whether the device has a typeface that draws a character. */
  readonly canDraw: (character: string, face: TextFace, fontFamily: string) => boolean
}

/** A row in its place, in pixels of the native frame: `xPx` its text's left end, `baselinePx` its baseline. */
interface PlacedRow extends GraphicRow {
  readonly face: TextFace
  readonly direction: Direction
  readonly xPx: number
  readonly baselinePx: number
}

/** Why a graphic cannot be made as typed, and the row of the form to say it at. */
export type FitProblem =
  /** No name is typed: a graphic is a name and up to three lines (PLAN-18). */
  | { readonly kind: 'no-name'; readonly row: 'name' }
  | {
      readonly kind: 'too-long'
      readonly row: RowId
      /** The end of the row that does not fit, from a word's start where the row has one. */
      readonly over: string
    }
  /** `canGo` where the row is a line and leaving it empty lets the rest clear. */
  | { readonly kind: 'too-tall'; readonly row: RowId; readonly canGo: boolean }
  /** What no typeface on the device draws, each once, in the row's order: whole characters as a reader sees them, a joined emoji or an accented letter never in parts. */
  | { readonly kind: 'no-letters'; readonly row: RowId; readonly letters: string }

/** The rows in their places, or every problem in the way. */
export type Fit =
  | { readonly fits: true; readonly rows: readonly PlacedRow[] }
  | { readonly fits: false; readonly problems: readonly FitProblem[] }

/** The blocks Unicode keeps for scripts written right to left, whose every strong character is, one shared by several scripts among them; and the mark typed to set that direction. */
const RTL = /[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufefe\u{10800}-\u{10fff}\u{1e800}-\u{1efff}\u200f]/u

/** The marks that open a stretch of text isolated from the direction of what is around it, and the one that closes it. */
const ISOLATE = /[\u2066-\u2068]/u
const END_OF_ISOLATE = '\u2069'

/**
 * The way a row runs: its first strong character's, a letter or not, as
 * Unicode's bidirectional rule gives a paragraph its direction (P2 and P3),
 * so one inside an isolate does not count; left to right where none does.
 *
 * @param text - The row's text.
 * @returns The row's base direction.
 */
export function directionOf(text: string): Direction {
  let isolates = 0
  for (const character of text)
    if (ISOLATE.test(character)) isolates += 1
    else if (character === END_OF_ISOLATE) isolates = Math.max(0, isolates - 1)
    else if (isolates === 0 && isStrong(character)) return RTL.test(character) ? 'rtl' : 'ltr'
  return 'ltr'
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
 * The most of a count that fits, 0 to the count itself: by halving, then by
 * looking on, from as far again back to there, for one more that does, since a
 * joined letter can make a longer start the narrower.
 */
function mostThatFits(count: number, fits: (many: number) => boolean): number {
  let kept = 0
  let refused = count + 1
  while (refused - kept > 1) {
    const middle = Math.floor((kept + refused) / 2)
    if (fits(middle)) kept = middle
    else refused = middle
  }
  for (let many = Math.min(count, 2 * kept + 1); many > kept; many -= 1) if (fits(many)) return many
  return kept
}

/** A text's characters as a reader sees them: a joined letter, an accented one or an emoji is one. */
const charactersOf = (text: string): string[] =>
  [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(text)].map(({ segment }) => segment)

/** The characters with nothing to see that may still be as wide as a letter: the blank Braille pattern and the Hangul fillers. */
const BLANK_WITH_ROOM = /[\u2800\u115f\u1160\u3164\uffa0]/

/**
 * A text's characters as the places it can be cut: one that takes no room
 * goes with the one before it, though never with one that holds a space,
 * which is a place to cut by itself. A pasted run of thousands is then one
 * place.
 */
const cutsOf = (text: string): string[] => {
  const cuts: string[] = []
  for (const character of charactersOf(text)) {
    const before = cuts.at(-1)
    const takesRoom = character.startsWith(' ') || isSeen(character) || BLANK_WITH_ROOM.test(character)
    const joins = !takesRoom && before !== undefined && !before.includes(' ')
    if (joins) cuts.pop()
    cuts.push(joins ? before + character : character)
  }
  return cuts
}

/**
 * The end of a row that does not fit: the words after the last that does, or,
 * where not even the first fits, the characters. Words are measured whole,
 * since a joined letter can be wider while its word is unfinished. A space is
 * a break between them whatever is joined to it: a mark or a joiner after it
 * is one character with it (UAX #29, GB9) and is kept with the word it
 * stands before; so is a sign before it that joins to what follows (GB9b),
 * which ends the word before. What has nothing to see is no word. Cut only
 * between whole characters as a reader sees them, never inside a joined
 * letter, an accented one or an emoji.
 */
function overOf(text: string, fits: (start: string) => boolean): string {
  const characters = cutsOf(text)
  const startOf = (length: number): string => characters.slice(0, length).join('')
  /** Each space: where the word before it ends, and where what is said of the words after it starts; a space alone is in neither. */
  const spaces = characters.flatMap((character, index) => {
    if (character === ' ') return [{ end: index, next: index + 1 }]
    if (character.startsWith(' ')) return [{ end: index, next: index }]
    return character.includes(' ') ? [{ end: index + 1, next: index + 1 }] : []
  })
  const firstSeen = characters.findIndex(isSeen)
  const breaks = spaces.filter(({ end }) => end > firstSeen)
  const words = mostThatFits(breaks.length, (many) => fits(startOf(breaks[many - 1]?.end ?? 0)))
  const next = breaks[words - 1]?.next
  if (next !== undefined) return characters.slice(next).join('')
  const firstWord = breaks[0]?.end ?? characters.length
  return characters.slice(mostThatFits(firstWord - 1, (many) => fits(startOf(many)))).join('')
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

/** How tall a row's ink is. */
const heightOf = (ink: Ink): number => ink.abovePx + ink.belowPx

/**
 * The row to name where the bar cannot hold them all: the last whose text,
 * taken out alone, lets the rest clear; where no one row's does, the tallest.
 */
function tooTall(rows: readonly { readonly row: RowId; readonly ink: Ink }[], style: GraphicStyle): FitProblem[] {
  const clearWithout = (row: RowId): boolean => {
    const rest = rows.filter((other) => other.row !== row).map(({ ink }) => ink)
    return rest.length > 0 && baselinesFor(rest, [], style) !== null
  }
  const last = rows.filter(({ row }) => clearWithout(row)).at(-1)
  if (last !== undefined) return [{ kind: 'too-tall', row: last.row, canGo: last.row !== 'name' }]
  const [tallest] = rows.toSorted((one, other) => heightOf(other.ink) - heightOf(one.ink))
  return tallest === undefined ? [] : [{ kind: 'too-tall', row: tallest.row, canGo: false }]
}

/**
 * Lays a form's words out in a style, or says everything that stops them.
 *
 * @param form - The form's name and lines, as typed.
 * @param style - The style they are drawn in.
 * @param ruler - Measures text in the face the export draws.
 * @returns Each row in its place; or the problems, each at its row of the form, from the top.
 */
export function fitForm(form: Pick<GraphicForm, 'name' | 'lines'>, style: GraphicStyle, ruler: TextRuler): Fit {
  const rows = drawnRows(form).map((row) => {
    const face = row.row === 'name' ? style.name : style.line
    const direction = directionOf(row.text)
    const inkOf = (text: string): Ink => ruler.inkOf(text, face, style.fontFamily, direction)
    const draws = (one: string): boolean => !isSeen(one) || ruler.canDraw(one, face, style.fontFamily)
    const letters = [...new Set(charactersOf(row.text))].filter((whole) => ![...whole].every(draws)).join('')
    return { ...row, face, direction, inkOf, letters, ink: inkOf(row.text) }
  })

  const problems: FitProblem[] = rows[0]?.row === 'name' ? [] : [{ kind: 'no-name', row: 'name' }]
  for (const { row, text, inkOf, letters, ink } of rows)
    if (letters !== '') problems.push({ kind: 'no-letters', row, letters })
    else if (!isInside(ink, style))
      problems.push({ kind: 'too-long', row, over: overOf(text, (start) => isInside(inkOf(start), style)) })

  const inks = rows.map(({ ink }) => ink)
  const baselines = baselinesFor(inks, style.baselinesPx[rows.length - 1] ?? [], style)
  if (baselines === null) problems.push(...tooTall(rows, style))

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
