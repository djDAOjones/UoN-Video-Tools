/**
 * The title card's text, fitted (UVT-12): the title and subtitle broken into
 * lines for the card's column, and the guard against text that will not fit.
 * The type never shrinks: a longer subtitle moves the block up a line at a
 * time, and text past the card's room is refused with what to cut. The page's
 * preview and the encoder's frames share this one routine, each with its own
 * measure of the same faces.
 */
import { CARD } from '../config/card'

/** Which of the card's two texts a measurement or a problem is about. */
export type CardField = 'title' | 'subtitle'

/** The width of a run of text set in a field's face, as a fraction of the frame's width. */
export type MeasureText = (text: string, field: CardField) => number

/** Why a card's text cannot be drawn as typed. */
export type CardProblem =
  | { readonly kind: 'title-missing' }
  | { readonly kind: 'word-too-long'; readonly field: CardField; readonly word: string }
  | {
      readonly kind: 'too-many-lines'
      readonly field: CardField
      /** The lines the text needs. */
      readonly lines: number
      /** The lines the card has room for. */
      readonly allowed: number
      /** The characters on the lines past the room: about how much to cut. */
      readonly overByCharacters: number
    }

/** A card's text as it will be drawn. */
export interface CardLayout {
  readonly titleLines: readonly string[]
  readonly subtitleLines: readonly string[]
  /** Each title line's baseline, top to bottom, as a fraction of the frame's height. */
  readonly titleBaselines: readonly number[]
  /** The rule's centre line. */
  readonly ruleCentreY: number
  /** Each subtitle line's baseline. */
  readonly subtitleBaselines: readonly number[]
  /** The first reason the text does not fit, or null when it does. */
  readonly problem: CardProblem | null
}

/** One field's text broken into lines, and a word too wide for any line. */
interface Wrapped {
  readonly lines: string[]
  readonly tooLongWord: string | null
}

/**
 * Break text into lines no wider than the card's column: at the line breaks
 * the user typed, then at spaces, never inside a word.
 */
function wrap(text: string, field: CardField, measure: MeasureText): Wrapped {
  const columnWidth = CARD.text.right - CARD.text.left
  const lines: string[] = []
  let tooLongWord: string | null = null
  for (const paragraph of text.split('\n')) {
    const words = paragraph.split(/\s+/).filter((word) => word.length > 0)
    let line = ''
    for (const word of words) {
      if (measure(word, field) > columnWidth) tooLongWord ??= word
      const candidate = line === '' ? word : `${line} ${word}`
      if (line !== '' && measure(candidate, field) > columnWidth) {
        lines.push(line)
        line = word
      } else {
        line = candidate
      }
    }
    if (line !== '') lines.push(line)
  }
  return { lines, tooLongWord }
}

/** The characters on the lines past the allowed number, spaces between them counted. */
function charactersOver(lines: readonly string[], allowed: number): number {
  return lines.slice(allowed).join(' ').length
}

/**
 * Fit a card's title and subtitle.
 *
 * @param title - The title as typed.
 * @param subtitle - The subtitle as typed; it may be empty, and may hold line breaks.
 * @param measure - The width of text in each field's face.
 * @returns The lines, where each sits, and the first problem if the text does not fit.
 */
export function layoutCard(title: string, subtitle: string, measure: MeasureText): CardLayout {
  const wrappedTitle = wrap(title, 'title', measure)
  const wrappedSubtitle = wrap(subtitle, 'subtitle', measure)
  const titleLines = wrappedTitle.lines
  const subtitleLines = wrappedSubtitle.lines

  const subtitleAllowed = Math.min(CARD.subtitle.maxLines, CARD.maxLinesTotal - Math.max(1, titleLines.length))
  let problem: CardProblem | null = null
  if (titleLines.length === 0) {
    problem = { kind: 'title-missing' }
  } else if (wrappedTitle.tooLongWord !== null) {
    problem = { kind: 'word-too-long', field: 'title', word: wrappedTitle.tooLongWord }
  } else if (wrappedSubtitle.tooLongWord !== null) {
    problem = { kind: 'word-too-long', field: 'subtitle', word: wrappedSubtitle.tooLongWord }
  } else if (titleLines.length > CARD.title.maxLines) {
    problem = {
      kind: 'too-many-lines',
      field: 'title',
      lines: titleLines.length,
      allowed: CARD.title.maxLines,
      overByCharacters: charactersOver(titleLines, CARD.title.maxLines),
    }
  } else if (subtitleLines.length > subtitleAllowed) {
    problem = {
      kind: 'too-many-lines',
      field: 'subtitle',
      lines: subtitleLines.length,
      allowed: subtitleAllowed,
      overByCharacters: charactersOver(subtitleLines, subtitleAllowed),
    }
  }

  // The block moves up a line for each subtitle line past the resting two, so
  // the last line keeps its place above the frame's bottom edge.
  const pushedLines = Math.max(0, subtitleLines.length - CARD.subtitle.linesBeforePush)
  const ruleCentreY = CARD.rule.centreY - pushedLines * CARD.subtitle.linePitch
  const lastTitleBaseline = ruleCentreY - CARD.title.baselineAboveRule
  const titleBaselines = titleLines.map(
    (_, index) => lastTitleBaseline - (titleLines.length - 1 - index) * CARD.title.linePitch,
  )
  const subtitleBaselines = subtitleLines.map(
    (_, index) => ruleCentreY + CARD.subtitle.baselineBelowRule + index * CARD.subtitle.linePitch,
  )
  return { titleLines, subtitleLines, titleBaselines, ruleCentreY, subtitleBaselines, problem }
}

/** A problem said to the person typing: what is wrong and what to do. */
export function describeProblem(problem: CardProblem): string {
  switch (problem.kind) {
    case 'title-missing':
      return 'Type a title for the card.'
    case 'word-too-long':
      return `“${problem.word}” is too long for one line of the ${problem.field}. Shorten it or split it.`
    case 'too-many-lines': {
      const room = problem.allowed === 1 ? '1 line' : `${problem.allowed} lines`
      return `The ${problem.field} needs ${problem.lines} lines and the card has room for ${room}. Cut about ${problem.overByCharacters} characters.`
    }
  }
}
