/**
 * What a name graphic's style is, as data: a brand pack holds its styles
 * (`<id>/styles.ts`), and a tool's form, preview and export read them alike.
 * Lengths are in pixels of the native 3840 × 2160 frame; the smaller size is
 * the same layout drawn at half. Name Graphics' `src/core/graphic-style.ts`
 * (VNG-5, VNG-6), brought here with the packs' styles (UVT-28).
 */

/** A rectangle: in the native frame, or in a picture where one is cut from it. */
export interface FrameRect {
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

/** The bar's and the text's colours, `#rrggbb`; the bar's opacity is its share of full, 0 to 1. The text is opaque. */
interface GraphicColours {
  readonly bar: string
  readonly barOpacity: number
  readonly text: string
}

/** A square cut from the pack's logo file, beside the bar. */
export interface LogoSquare {
  /** Where it stands in the frame. */
  readonly box: FrameRect
  /** The part of the logo's file drawn in it, in the file's own pixels. */
  readonly part: FrameRect
  /** The colour behind the part, `#rrggbb`, opaque: it shows where the logo is cut through. */
  readonly behind: string
}

/** How long the graphic takes to appear, stays whole, and takes to go. */
export interface GraphicTiming {
  readonly fadeInSeconds: number
  readonly heldSeconds: number
  readonly fadeOutSeconds: number
}

/** A style. */
export interface GraphicStyle {
  /** Its id, which is also the key of its name in the page's words. */
  readonly id: string
  /** The bar, one height whatever the number of lines (PLAN-18). */
  readonly bar: FrameRect
  /** The pack's logo beside the bar, where the style has one. */
  readonly logo?: LogoSquare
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
  readonly colours: GraphicColours
  readonly timing: GraphicTiming
}
