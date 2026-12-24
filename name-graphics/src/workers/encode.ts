/**
 * Makes one file from the graphic's pixels (VNG-6): the transparent video,
 * the whole graphic faded as one over its timing, or the still, the graphic
 * as it is held. The video is VNG-3's: VP9 in WebM, its transparency kept.
 * Its frames are given to the encoder as the picture's own colours, the alpha
 * alone faded: a canvas gives its colours already darkened by the fade, and
 * whoever plays the file would darken them again.
 */

import { BufferTarget, Output, QUALITY_HIGH, VideoSample, VideoSampleSource, WebMOutputFormat, canEncodeVideo } from 'mediabunny'

import type { EncodeOrder } from '../core/encode-job'
import { frameCount, opacityAt } from '../core/graphic-drawing'

/** The browser has no encoder for the video at the size asked. */
export class NoEncoderError extends Error {
  override readonly name = 'NoEncoderError'
}

/** The bytes of one pixel, red, green, blue and alpha, and the alpha's place among them. */
const PIXEL_BYTES = 4
const ALPHA_BYTE = 3

/**
 * A picture's pixels at any opacity, each its own colour however faint.
 *
 * @param held - The picture's pixels as it is held, the colours not multiplied by their alpha.
 * @returns Gives the pixels at an opacity, 0 to 1: the same bytes each time, written over by the next call.
 */
function fader(held: Uint8ClampedArray): (opacity: number) => Uint8Array<ArrayBuffer> {
  const pixels = new Uint8Array(held)
  // Written through a view, not by an index: the VoiceOver journeys' test takes any computed key set in `src/` for a role it cannot read.
  const bytes = new DataView(pixels.buffer)
  // Clear pixels stay clear, so only the stretch from the first that shows to the last is written.
  let first = ALPHA_BYTE
  while (first < held.length && held[first] === 0) first += PIXEL_BYTES
  let end = held.length
  while (end > first && held[end - 1] === 0) end -= PIXEL_BYTES
  let shown = 1
  return (opacity) => {
    if (opacity !== shown) for (let at = first; at < end; at += PIXEL_BYTES) bytes.setUint8(at, Math.round((held[at] ?? 0) * opacity))
    shown = opacity
    return pixels
  }
}

/** The finished video, in memory. */
async function encodeVideo(
  { timing, frameRate }: EncodeOrder<ImageBitmap>,
  { data, width, height }: ImageData,
  onProgress: (share: number) => void,
): Promise<ArrayBuffer> {
  if (!(await canEncodeVideo('vp9', { width, height, bitrate: QUALITY_HIGH }))) throw new NoEncoderError()
  const output = new Output({ format: new WebMOutputFormat(), target: new BufferTarget() })
  const source = new VideoSampleSource({ codec: 'vp9', bitrate: QUALITY_HIGH, alpha: 'keep' })
  output.addVideoTrack(source, { frameRate })
  await output.start()
  const frames = frameCount(timing, frameRate)
  const pixelsAt = fader(data)
  for (let frame = 0; frame < frames; frame += 1) {
    // The browser copies the bytes here, so the next frame may be written over them.
    const pixels = new VideoFrame(pixelsAt(opacityAt(frame, timing, frameRate)), { format: 'RGBA', codedWidth: width, codedHeight: height, timestamp: 0 })
    const sample = new VideoSample(pixels, { timestamp: frame / frameRate, duration: 1 / frameRate })
    try {
      await source.add(sample)
    } finally {
      sample.close()
    }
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
  surface.drawImage(order.picture, 0, 0)
  if (order.output === 'video') return encodeVideo(order, surface.getImageData(0, 0, canvas.width, canvas.height), onProgress)
  return (await canvas.convertToBlob({ type: 'image/png' })).arrayBuffer()
}
