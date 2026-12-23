/**
 * What a graphic's style is, as data (VNG-5): a brand pack holds its styles
 * (`brands/<id>/styles.ts`), and the form, the preview and the export read
 * them alike. Lengths are in pixels of the native 3840 × 2160 frame; the
 * smaller size is the same layout drawn at half. VNG-5 needs what the text is
 * measured against; VNG-6 adds what is drawn.
 */

/** A rectangle in the native frame. */
interface FrameRect {
  readonly leftPx: number
  readonly topPx: number
  readonly widthPx: number
  readonly heightPx: number
}

/** How one kind of row is set. */
export interface TextFace {
  readonly sizePx: number
  readonly weight: number
}

/** The baselines, down from the bar's top, for a graphic of each number of rows: the name alone, then with one, two and three lines. */
type Baselines = readonly [
  readonly [number],
  readonly [number, number],
  readonly [number, number, number],
  readonly [number, number, number, number],
]

/** A style. */
export interface GraphicStyle {
  /** Its id, which is also the key of its name in the page's words. */
  readonly id: string
  /** The bar, one height whatever the number of lines (PLAN-18). */
  readonly bar: FrameRect
  /** The font stack every row is set in, one for the page's measuring, the preview and the export. */
  readonly fontFamily: string
  readonly name: TextFace
  readonly line: TextFace
  /** Where every row starts: the left side of its text, whichever way its script runs. */
  readonly textStartPx: number
  /** The bounds, left and right, no row's ink may pass. */
  readonly inkLeftPx: number
  readonly inkRightPx: number
  /** The least clear ink between rows, and between a row and the bar's top or bottom. */
  readonly clearInkPx: number
  readonly baselinesPx: Baselines
}
