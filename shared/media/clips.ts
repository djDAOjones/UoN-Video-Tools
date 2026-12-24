/**
 * A clip joined to the video, before it or after it: its frames fitted to the
 * output, its sound faded at the join, both placed on the output's clock.
 *
 * Which clip, where it is loaded from and how long it holds are the tool's.
 *
 * The Finisher's (`finisher/src/media/branding.ts`, UVT-34).
 * The section numbers are its specification's, the VH IDs its record's.
 */

import {
  AudioSampleSink,
  VideoSample,
  VideoSampleSink,
  type AudioSample,
  type Input,
  type VideoSampleSource,
} from 'mediabunny'

import { fitRectangle } from '../core/media/conform'
import { toPlanar, toSample } from './audio-frames'

/** An opened clip, as much of it as the feeds need. */
export interface Clip {
  readonly input: Input
  readonly durationSeconds: number
}

/** The output picture's size, in pixels. */
export interface FrameSize {
  readonly width: number
  readonly height: number
}

/**
 * Draws a clip's frames into the output frame, scaled to fit and padded with
 * a background colour.
 *
 * Mediabunny's `fit: 'contain'` scales correctly but offers no choice of
 * padding colour, and spec 4.3 requires a brand background behind a
 * source whose shape does not match — which is most 4:3 and vertical sources.
 * The canvas is held open across frames rather than allocated per frame.
 */
export class ClipRenderer {
  private readonly shape: FrameSize
  private readonly backgroundColour: string
  private readonly canvas: OffscreenCanvas
  private readonly context: OffscreenCanvasRenderingContext2D

  constructor(shape: FrameSize, backgroundColour: string) {
    this.shape = shape
    this.backgroundColour = backgroundColour
    this.canvas = new OffscreenCanvas(shape.width, shape.height)
    const context = this.canvas.getContext('2d', { alpha: false })
    if (!context) throw new Error('Could not create a 2D context to draw a clip')
    this.context = context
  }

  /** @returns A sample the caller owns and must close. */
  render(sample: VideoSample, timestampSeconds: number, durationSeconds: number): VideoSample {
    const fit = fitRectangle(
      { width: sample.displayWidth, height: sample.displayHeight },
      this.shape,
    )

    this.context.fillStyle = this.backgroundColour
    this.context.fillRect(0, 0, this.shape.width, this.shape.height)
    sample.draw(this.context, fit.x, fit.y, fit.width, fit.height)

    return new VideoSample(this.canvas, {
      timestamp: timestampSeconds,
      duration: durationSeconds,
    })
  }
}

/**
 * Applies a fade at a segment boundary, spec 4.4 and decision D3.
 *
 * A hard cut between two unrelated pieces of audio clicks. D3 chose a hard
 * cut with a short fade on each side rather than a crossfade or ducking:
 * simplest, most predictable, and impossible to get audibly wrong.
 */
export function applyBoundaryFade(
  channels: readonly Float32Array[],
  options: {
    /** Time of this chunk's first frame, relative to the start of its segment. */
    readonly chunkStartSeconds: number
    readonly segmentDurationSeconds: number
    readonly sampleRate: number
    readonly fadeIn: boolean
    readonly fadeOut: boolean
    /** How long each fade lasts. */
    readonly fadeMs: number
  },
): void {
  const fade = options.fadeMs / 1000
  if (fade <= 0) return
  const frameCount = channels[0]?.length ?? 0

  for (let i = 0; i < frameCount; i++) {
    const t = options.chunkStartSeconds + i / options.sampleRate
    let gain = 1
    if (options.fadeIn && t < fade) gain = Math.min(gain, t / fade)
    if (options.fadeOut) {
      const remaining = options.segmentDurationSeconds - t
      if (remaining < fade) gain = Math.min(gain, Math.max(0, remaining / fade))
    }
    if (gain >= 1) continue
    for (const channel of channels) channel[i]! *= gain
  }
}

/**
 * Feeds one clip's video into the output at `offsetSeconds`.
 *
 * Timestamps are normalised against the track's own first sample. A track does
 * not necessarily start at zero — AAC in particular carries encoder priming as
 * a negative first timestamp, around -21 ms at 48 kHz — and a segment placed
 * at an offset must start exactly at that offset, not a little before it.
 */
export async function feedClipVideo(
  clip: Clip,
  target: VideoSampleSource,
  offsetSeconds: number,
  renderer: ClipRenderer,
  signal: AbortSignal | undefined,
): Promise<void> {
  const track = await clip.input.getPrimaryVideoTrack()
  if (!track) return
  const sink = new VideoSampleSink(track)
  let origin: number | null = null

  for await (const sample of sink.samples()) {
    // Closed before breaking: leaving the loop closes no sample already handed over.
    if (signal?.aborted) {
      sample.close()
      break
    }
    origin ??= sample.timestamp
    const conformed = renderer.render(
      sample,
      offsetSeconds + Math.max(0, sample.timestamp - origin),
      sample.duration,
    )
    try {
      await target.add(conformed)
    } finally {
      conformed.close()
      sample.close()
    }
  }
}

/**
 * Feeds one clip's audio into the output at `offsetSeconds`.
 *
 * Passed through untouched apart from the boundary fade — no high-pass, no
 * levelling, no compression. The clip is taken to be at its target already.
 *
 * Emitted through a callback rather than added to the source directly, so
 * whatever a tool does to its own sound's timing it does to the clip's too. A
 * clip that skipped it would sit at a different offset from the speech.
 */
export async function feedClipAudio(
  clip: Clip,
  emit: (sample: AudioSample) => Promise<void>,
  offsetSeconds: number,
  fades: { readonly fadeIn: boolean; readonly fadeOut: boolean; readonly fadeMs: number },
  signal: AbortSignal | undefined,
): Promise<void> {
  const track = await clip.input.getPrimaryAudioTrack()
  if (!track) return
  const [sampleRate, channelCount] = await Promise.all([
    track.getSampleRate(),
    track.getNumberOfChannels(),
  ])
  const sink = new AudioSampleSink(track)
  let origin: number | null = null

  for await (const sample of sink.samples()) {
    // Closed before breaking: leaving the loop closes no sample already handed over.
    if (signal?.aborted) {
      sample.close()
      break
    }
    try {
      origin ??= sample.timestamp
      const relative = Math.max(0, sample.timestamp - origin)
      const channels = toPlanar(sample, channelCount)
      applyBoundaryFade(channels, {
        chunkStartSeconds: relative,
        segmentDurationSeconds: clip.durationSeconds,
        sampleRate,
        fadeIn: fades.fadeIn,
        fadeOut: fades.fadeOut,
        fadeMs: fades.fadeMs,
      })
      await emit(toSample(channels, sampleRate, offsetSeconds + relative))
    } finally {
      sample.close()
    }
  }
}
