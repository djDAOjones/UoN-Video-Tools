/**
 * What a graphic looks like, as data (VNG-6): where its logo, its bar and its
 * words go in the native frame, and how much of it shows in each frame. The preview, the still
 * and the video are all drawn from it, so they cannot differ. Pure: a canvas
 * draws it elsewhere, and every number comes in from the style and
 * `src/config/output.ts`.
 */

import type { FrameRect, GraphicStyle, GraphicTiming, LogoSquare, TextFace } from '../../../shared/brand/graphic-style'
import type { Direction, Fit } from './text-fit'

/** The bar, in pixels of the native frame. */
interface BarDrawing extends FrameRect {
  readonly colour: string
  readonly opacity: number
}

/** A row of words, set from its left end on its baseline, in pixels of the native frame. */
interface TextDrawing {
  readonly text: string
  readonly face: TextFace
  readonly fontFamily: string
  readonly direction: Direction
  readonly colour: string
  readonly xPx: number
  readonly baselinePx: number
}

/** The whole graphic, shown in full: the logo's square, where the style has one, the bar beside it, then the words over the bar. */
export interface GraphicDrawing {
  readonly logo?: LogoSquare
  readonly bar: BarDrawing
  readonly texts: readonly TextDrawing[]
}

/**
 * The graphic, shown in full. A smaller frame is the same drawing, scaled
 * whole by the canvas.
 *
 * @param rows - The rows in their places, from `fitForm`.
 * @param style - The style they were fitted to.
 * @returns The logo's square, the bar and the words, from the top.
 */
export function drawingOf(rows: Extract<Fit, { readonly fits: true }>['rows'], style: GraphicStyle): GraphicDrawing {
  const { logo, bar, colours, fontFamily } = style
  return {
    ...(logo === undefined ? {} : { logo }),
    bar: { ...bar, colour: colours.bar, opacity: colours.barOpacity },
    texts: rows.map(({ text, face, direction, xPx, baselinePx }) => ({
      text,
      face,
      fontFamily,
      direction,
      colour: colours.text,
      xPx,
      baselinePx,
    })),
  }
}

/** The video's frames: up to and with the one at the moment the graphic has gone, so its last is clear. */
export function frameCount({ fadeInSeconds, heldSeconds, fadeOutSeconds }: GraphicTiming, frameRate: number): number {
  return Math.round((fadeInSeconds + heldSeconds + fadeOutSeconds) * frameRate) + 1
}

/** A share, 0 to 1, eased to start and stop gently: at both ends its slope is nothing. */
const eased = (share: number): number => {
  const within = Math.min(1, Math.max(0, share))
  return within * within * (3 - 2 * within)
}

/**
 * How much of the whole graphic shows in a frame. It fades as one: the logo,
 * the bar and the words are drawn once and faded together, so the words never thin
 * against the bar.
 *
 * @param frame - The frame, from 0.
 * @param timing - The style's timing.
 * @param frameRate - Frames a second.
 * @returns Its opacity: 0 in the first frame and the last, 1 while it is held.
 */
export function opacityAt(frame: number, { fadeInSeconds, heldSeconds, fadeOutSeconds }: GraphicTiming, frameRate: number): number {
  const seconds = frame / frameRate
  const end = fadeInSeconds + heldSeconds + fadeOutSeconds
  return Math.min(eased(seconds / fadeInSeconds), eased((end - seconds) / fadeOutSeconds))
}
