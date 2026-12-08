/** The finished video's frame (UVT-12): its size from the recording's, and its rate. */
import { STANDARD_FRAME_RATES, VIDEO } from '../config/media'

/** A rectangle in pixels. */
export interface Box {
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
}

/** The frame's size, and where the recording's picture sits in it. */
export interface FrameFit {
  readonly width: number
  readonly height: number
  readonly picture: Box
}

/** The nearest even whole number at or above a length: an encoder's frame has even sides. */
const even = (length: number): number => 2 * Math.ceil(length / 2)

/**
 * The 16:9 frame a recording is finished in: the recording's own size where
 * it is 16:9, and otherwise the smallest 16:9 frame that holds it whole, the
 * picture centred and never scaled.
 */
export function fitFrame(sourceWidth: number, sourceHeight: number): FrameFit {
  const { width: across, height: down } = VIDEO.aspect
  const wide = sourceWidth * down >= sourceHeight * across
  const width = even(wide ? sourceWidth : (sourceHeight * across) / down)
  const height = even(wide ? (sourceWidth * down) / across : sourceHeight)
  return {
    width,
    height,
    picture: {
      x: Math.floor((width - sourceWidth) / 2),
      y: Math.floor((height - sourceHeight) / 2),
      width: sourceWidth,
      height: sourceHeight,
    },
  }
}

/**
 * A measured frame rate as the nearest standard rate it is within tolerance
 * of, or itself where it is near none; the fallback where nothing was measured.
 */
export function snapFrameRate(measured: number): number {
  if (!Number.isFinite(measured) || measured <= 0) return VIDEO.fallbackFrameRate
  // The nearest, not the first: 24 and 23.976 are both within tolerance of either.
  let near = measured
  let nearestGap = Number.POSITIVE_INFINITY
  for (const rate of STANDARD_FRAME_RATES) {
    const gap = Math.abs(measured - rate)
    if (gap / rate <= VIDEO.frameRateTolerance && gap < nearestGap) {
      near = rate
      nearestGap = gap
    }
  }
  return near
}

/** The picture's bitrate for a frame's size and rate, held between the floor and the ceiling. */
export function videoBitsPerSecond(width: number, height: number, frameRate: number): number {
  const wanted = Math.round(width * height * frameRate * VIDEO.bitsPerPixel)
  return Math.min(VIDEO.maxBitsPerSecond, Math.max(VIDEO.minBitsPerSecond, wanted))
}

/** A box of the given shape, as large as fits inside the limits. */
export function fitInside(shapeWidth: number, shapeHeight: number, maxWidth: number, maxHeight: number): { width: number; height: number } {
  if (shapeWidth <= 0 || shapeHeight <= 0) return { width: 0, height: 0 }
  const scale = Math.min(maxWidth / shapeWidth, maxHeight / shapeHeight)
  return { width: shapeWidth * scale, height: shapeHeight * scale }
}
