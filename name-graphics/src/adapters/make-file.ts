/**
 * Makes one file of a graphic (VNG-6): draws it once, on the page, where its
 * words and typefaces are, and sends the pixels to a worker of its own, which
 * makes the video or the still. The words go no further than the drawing.
 */

import type { EncodeAnswer, EncodeFailure, EncodeOrder } from '../core/encode-job'
import type { GraphicDrawing } from '../core/graphic-drawing'
import { drawGraphic } from './draw-graphic'

/** What to make: the graphic, the file's frame and the native frame's width, which the graphic's lengths are in. */
export interface FileRequest extends Omit<EncodeOrder<never>, 'picture'> {
  readonly drawing: GraphicDrawing
  readonly width: number
  readonly height: number
  readonly nativeWidth: number
}

/** Told how it goes: `onProgress` any number of times, then one of the others, once; nothing after a cancel. */
export interface FileEvents {
  readonly onProgress: (share: number) => void
  readonly onFile: (file: Blob) => void
  /** `cause` is for the log: an error's name alone, since its message could, as some browser puts it, quote what was drawn. */
  readonly onFailure: (why: EncodeFailure, cause: string) => void
}

const TYPES = { video: 'video/webm', still: 'image/png' } as const

/** The graphic, shown in full, on a clear frame of the file's size. */
function pictureOf({ drawing, width, height, nativeWidth }: FileRequest): ImageBitmap {
  const canvas = new OffscreenCanvas(width, height)
  const surface = canvas.getContext('2d')
  if (surface === null) throw new Error('no drawing surface')
  drawGraphic(surface, drawing, width / nativeWidth)
  return canvas.transferToImageBitmap()
}

/**
 * Starts making a file.
 *
 * @param request - What to make.
 * @param events - Told how it goes, never before this returns.
 * @returns Stops it at once, whatever it is doing, and silences it.
 */
export function makeFile(request: FileRequest, events: FileEvents): () => void {
  let worker: Worker | null = null
  let over = false
  const stop = (): void => {
    over = true
    worker?.terminate()
    worker = null
  }
  const settle = (tell: () => void): void => {
    if (over) return
    stop()
    tell()
  }
  const fail = (why: EncodeFailure, cause: string): void => settle(() => events.onFailure(why, cause))

  const start = (): void => {
    const picture = pictureOf(request)
    const started = new Worker(new URL('../workers/encode.worker.ts', import.meta.url), { type: 'module' })
    worker = started
    started.addEventListener('error', () => fail('failed', 'worker error'))
    started.addEventListener('messageerror', () => fail('failed', 'unreadable message'))
    started.addEventListener('message', ({ data }: MessageEvent<EncodeAnswer>) => {
      if (over) return
      if (data.type === 'progress') events.onProgress(data.share)
      else if (data.type === 'failure') fail(data.why, data.cause)
      else settle(() => events.onFile(new Blob([data.file], { type: TYPES[request.output] })))
    })
    const { output, timing, frameRate } = request
    started.postMessage({ picture, output, timing, frameRate } satisfies EncodeOrder<ImageBitmap>, [picture])
  }
  // A graphic that cannot be drawn, or a worker that cannot be made or sent to, is a failure like any other, told
  // after this has returned.
  queueMicrotask(() => {
    if (over) return
    try {
      start()
    } catch (cause) {
      fail('failed', cause instanceof Error ? cause.name : 'unknown')
    }
  })
  return stop
}
