/**
 * What the form holds and its plain rules (VNG-5): a name, up to three lines
 * beneath it, a style, a size and an output. A graphic is a name and up to
 * three lines (PLAN-18): the name alone is complete, empty rows close up, and
 * what is typed keeps its spelling, its white space aside. Whether the words
 * fit a style's bar is `text-fit.ts`'s. Pure, so VNG-6's worker reads the
 * same rows as the page.
 */

/** The sizes a graphic is saved at, `OUTPUT_SIZES`'s names (`src/config/output.ts`). */
type SizeId = 'uhd' | 'hd'

/** What is saved: the transparent video, or the still picture. */
type OutputId = 'video' | 'still'

/** A row of the form that is typed into: the name, or a line beneath it by its place, 0 to 2. */
export type RowId = 'name' | 0 | 1 | 2

/** The three lines beneath the name, as typed; an unused one is empty. */
export type TypedLines = readonly [string, string, string]

/** Everything the form holds, as typed and chosen. */
export interface GraphicForm {
  readonly name: string
  readonly lines: TypedLines
  /** The chosen style's id, one of the styles the build offers. */
  readonly styleId: string
  readonly size: SizeId
  readonly output: OutputId
}

/** One row of text the graphic draws, tidied, and the row of the form it came from. */
export interface GraphicRow {
  readonly row: RowId
  readonly text: string
}

/**
 * A character with something to see: not white space, a control, a character
 * Unicode has fonts draw as nothing (joiners, variation selectors, fillers),
 * the blank Braille pattern (U+2800), or a mark that only frames other text
 * (U+FFF9 to U+FFFB, U+13430 to U+1343F). An Arabic number sign, a format character by category, is seen.
 */
const SEEN = /[^\p{White_Space}\p{Cc}\p{Default_Ignorable_Code_Point}\u2800\ufff9-\ufffb\u{13430}-\u{1343f}]/u

/**
 * Whether a character has something to see, so a typeface must have it.
 *
 * @param character - One character.
 * @returns False for white space, a control or a character drawn as nothing.
 */
export function isSeen(character: string): boolean {
  return SEEN.test(character)
}

/**
 * Typed text as the graphic draws it: each run of white space, a pasted line
 * break among them, one space; the ends trimmed; nothing else changed. Text
 * with nothing to see is empty.
 *
 * @param typed - The text as typed or pasted.
 * @returns The text to draw, or an empty string.
 */
export function tidy(typed: string): string {
  return isSeen(typed) ? typed.replace(/\p{White_Space}+/gu, ' ').trim() : ''
}

/**
 * The rows the graphic draws, from the top: the name, where there is one,
 * then each line with something to see, the empty ones closed up.
 *
 * @param form - The form's name and lines.
 * @returns The rows, each with the row of the form it came from.
 */
export function drawnRows({ name, lines }: Pick<GraphicForm, 'name' | 'lines'>): GraphicRow[] {
  const typed: readonly (readonly [RowId, string])[] = [
    ['name', name],
    [0, lines[0]],
    [1, lines[1]],
    [2, lines[2]],
  ]
  return typed.map(([row, text]) => ({ row, text: tidy(text) })).filter(({ text }) => text !== '')
}

/**
 * Whether two forms make the same file: the same rows drawn, in the same
 * style, size and output. White space the graphic does not draw is no change.
 *
 * @param one - A form.
 * @param other - Another.
 * @returns True where their files would be the same.
 */
export function isSameGraphic(one: GraphicForm, other: GraphicForm): boolean {
  const made = (form: GraphicForm): string => JSON.stringify([drawnRows(form).map(({ text }) => text), form.styleId, form.size, form.output])
  return made(one) === made(other)
}

/** What the diagnostics may hold of a form: counts and choices, never a word of what was typed. */
export interface FormFacts {
  readonly named: boolean
  readonly lineCount: number
  readonly styleId: string
  readonly size: SizeId
  readonly output: OutputId
}

/**
 * The form as the diagnostics may hold it (the rules' Always: never a typed
 * name or role). The one shape of the form that leaves the page's own state.
 *
 * @param form - The form.
 * @returns Whether it has a name, how many lines, and the three choices.
 */
export function formFacts(form: GraphicForm): FormFacts {
  const rows = drawnRows(form)
  const named = rows[0]?.row === 'name'
  return {
    named,
    lineCount: rows.length - (named ? 1 : 0),
    styleId: form.styleId,
    size: form.size,
    output: form.output,
  }
}
