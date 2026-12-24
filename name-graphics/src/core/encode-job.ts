/**
 * What the page and the encoder's worker say to each other (VNG-6). The page
 * sends the graphic's pixels, never its words, so nothing the worker holds,
 * throws or logs can carry what was typed.
 */

import type { GraphicTiming } from './graphic-style'

/** An order for one file: the whole graphic, shown in full on a clear frame of the file's own size, and what to make of it. */
export interface EncodeOrder<Picture> {
  readonly picture: Picture
  readonly output: 'video' | 'still'
  readonly timing: GraphicTiming
  readonly frameRate: number
}

/** Why no file came: the browser has no encoder for the video at this size, or making it failed. */
export type EncodeFailure = 'no-encoder' | 'failed'

/** What the worker answers: how far it is, 0 to 1; then the file, or why there is none. */
export type EncodeAnswer =
  | { readonly type: 'progress'; readonly share: number }
  | { readonly type: 'done'; readonly file: ArrayBuffer }
  | { readonly type: 'failure'; readonly why: EncodeFailure; readonly cause: string }
