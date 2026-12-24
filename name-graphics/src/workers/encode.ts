/**
 * Makes one file from the graphic's pixels (VNG-6): the transparent video,
 * the whole graphic faded as one over its timing, or the still, the graphic
 * as it is held. The video is VNG-3's: VP9 in WebM, its transparency kept.
 */

import { BufferTarget, CanvasSource, Output, QUALITY_HIGH, WebMOutputFormat, canEncodeVideo } from 'mediabunny'

import type { EncodeOrder } from '../core/encode-job'
import { frameCount, opacityAt } from '../core/graphic-drawing'

/** The browser has no encoder for the video at the size asked. */
export class NoEncoderError extends Error {
  override readonly name = 'NoEncoderError'
}

/** The finished video, in memory. */
async function encodeVideo(
  { picture, timing, frameRate }: EncodeOrder<ImageBitmap>,
  canvas: OffscreenCanvas,
  surface: OffscreenCanvasRenderingContext2D,
  onProgress: (share: number) => void,
): Promise<ArrayBuffer> {
  const { width, height } = canvas
  if (!(await canEncodeVideo('vp9', { width, height, bitrate: QUALITY_HIGH }))) throw new NoEncoderError()
  const output = new Output({ format: new WebMOutputFormat(), target: new BufferTarget() })
  const source = new CanvasSource(canvas, { codec: 'vp9', bitrate: QUALITY_HIGH, alpha: 'keep' })
  output.addVideoTrack(source, { frameRate })
  await output.start()
  const frames = frameCount(timing, frameRate)
  for (let frame = 0; frame < frames; frame += 1) {
    surface.clearRect(0, 0, width, height)
    surface.globalAlpha = opacityAt(frame, timing, frameRate)
    surface.drawImage(picture, 0, 0)
    await source.add(frame / frameRate, 1 / frameRate)
    onProgress((frame + 1) / frames)
  }
  await output.finalize()
  if (output.target.buffer === null) throw new Error('the video has no bytes')
  return output.target.buffer
}

/**
 * Makes the file an order asks for, at the size of its picture.
 *
 * @param order - The picture, what to make of it and its timing.
 * @param onProgress - Told how far a video is, 0 to 1, after each frame.
 * @returns The file's bytes.
 */
export async function encode(order: EncodeOrder<ImageBitmap>, onProgress: (share: number) => void): Promise<ArrayBuffer> {
  const canvas = new OffscreenCanvas(order.picture.width, order.picture.height)
  const surface = canvas.getContext('2d')
  if (surface === null) throw new Error('no drawing surface')
  if (order.output === 'video') return encodeVideo(order, canvas, surface, onProgress)
  surface.drawImage(order.picture, 0, 0)
  return (await canvas.convertToBlob({ type: 'image/png' })).arrayBuffer()
}
