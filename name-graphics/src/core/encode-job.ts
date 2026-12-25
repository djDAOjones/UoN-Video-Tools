/**
 * What the page and the encoder's worker say to each other (VNG-6). The page
 * sends the graphic's pixels, never its words, so nothing the worker holds,
 * throws or logs can carry what was typed.
 */

import type { GraphicTiming } from '../../../shared/brand/graphic-style'
import type { GraphicForm } from './name-graphic'

/** An order for one file: the whole graphic, shown in full on a clear frame of the file's own size, and what to make of it. */
export interface EncodeOrder<Picture> {
  readonly picture: Picture
  readonly output: GraphicForm['output']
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

/**
 * A worker's message as the answer it is, or null for anything else, so a
 * broken answer ends the job as a failure and is never saved as a file.
 *
 * @param data - The message, of any shape.
 * @returns The answer, or null.
 */
export function readAnswer(data: unknown): EncodeAnswer | null {
  if (typeof data !== 'object' || data === null || !('type' in data)) return null
  if (data.type === 'progress' && 'share' in data) {
    const { share } = data
    return typeof share === 'number' && share >= 0 && share <= 1 ? { type: 'progress', share } : null
  }
  if (data.type === 'done' && 'file' in data) {
    const { file } = data
    return file instanceof ArrayBuffer && file.byteLength > 0 ? { type: 'done', file } : null
  }
  if (data.type === 'failure' && 'why' in data && 'cause' in data) {
    const { why, cause } = data
    return (why === 'no-encoder' || why === 'failed') && typeof cause === 'string' ? { type: 'failure', why, cause } : null
  }
  return null
}

/**
 * The name a file is saved under: what it is and its size, never the
 * person's name, which a downloads list would show.
 *
 * @param form - The form's output and size.
 * @returns The file's name.
 */
export function fileNameOf({ output, size }: Pick<GraphicForm, 'output' | 'size'>): string {
  return `name-graphic-${size === 'uhd' ? '4k' : 'hd'}.${output === 'video' ? 'webm' : 'png'}`
}
