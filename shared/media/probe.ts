/**
 * Timing the encoder on the user's own file, spec section 7.1.
 *
 * Decodes and re-encodes a few seconds of the actual file on the actual
 * device, for a tool to extrapolate from. Rationale section 5: the binding
 * constraint is not file size, it is time on this particular machine, and
 * throughput varies by an order of magnitude between a managed Windows laptop
 * and an Apple-silicon MacBook. A fixed limit is simultaneously too strict for
 * one and too permissive for the other.
 *
 * What a whole job takes is the tool's own sum, since its stages are its own.
 *
 * The Finisher's (`finisher/src/media/probe.ts`, UVT-34).
 * The section numbers are its specification's, the VH IDs its record's.
 */

import {
  Mp4OutputFormat,
  NullTarget,
  Output,
  VideoSampleSink,
  VideoSampleSource,
  type InputVideoTrack,
} from 'mediabunny'

import { videoEncodingConfigFor, type EncodeShape, type VideoEncodingSettings } from './encoding'

/** How long a probe runs, and the settings the job itself will encode with. */
export interface VideoProbeSettings {
  readonly probeSeconds: number
  readonly encoding: VideoEncodingSettings
}

/**
 * Encodes the first few seconds exactly as the pipeline would.
 *
 * Uses the same `Output`, the same `VideoSampleSource` and the same encoding
 * config the real job uses — into a `NullTarget`, which discards the bytes.
 * Measuring a cheaper path than the job will actually run is the one way a
 * calibration probe can be worse than no probe at all.
 *
 * @param shape - The output the job will actually produce, or the measurement
 *   means nothing.
 * @param fromSeconds - Where to start: the in-point of a trim, so the probe
 *   times material that will actually be encoded (VH-95).
 */
export async function probeVideo(
  track: InputVideoTrack,
  shape: EncodeShape,
  settings: VideoProbeSettings,
  signal: AbortSignal | undefined,
  fromSeconds: number,
): Promise<{
  frames: number
  seconds: number
  /** When each frame was accepted, in seconds from the probe's start. */
  acceptedAtSeconds: readonly number[]
}> {
  const output = new Output({
    format: new Mp4OutputFormat({ fastStart: false }),
    target: new NullTarget(),
  })
  const source = new VideoSampleSource(videoEncodingConfigFor(shape, settings.encoding))
  output.addVideoTrack(source, { frameRate: shape.frameRate })

  const sink = new VideoSampleSink(track)
  let frames = 0
  const acceptedAtSeconds: number[] = []
  const startedAt = performance.now()

  try {
    await output.start()
    for await (const sample of sink.samples(fromSeconds, fromSeconds + settings.probeSeconds)) {
      // Closed before breaking: leaving the loop closes no sample already handed over.
      if (signal?.aborted) {
        sample.close()
        break
      }
      try {
        await source.add(sample)
      } finally {
        sample.close()
      }
      frames++
      acceptedAtSeconds.push((performance.now() - startedAt) / 1000)
    }
    source.close()
    await output.finalize()
  } catch (cause) {
    await output.cancel().catch(() => undefined)
    throw cause
  }

  return { frames, seconds: (performance.now() - startedAt) / 1000, acceptedAtSeconds }
}

/**
 * The probe's frames and seconds as the estimate counts them: from after its
 * first `warmUpFraction` of frames, so the encoder's start-up, which a job pays once, is not extrapolated over all of it
 * (VH-116). Every frame is still encoded in the same window; only the clock
 * starts later. A probe too short to have a whole frame in that fraction is
 * timed whole.
 */
export function warmedUpTiming(
  probe: {
    readonly frames: number
    readonly seconds: number
    readonly acceptedAtSeconds: readonly number[]
  },
  warmUpFraction: number,
): { frames: number; seconds: number } {
  const skipped = Math.floor(probe.frames * warmUpFraction)
  const clockFromSeconds = skipped > 0 ? (probe.acceptedAtSeconds[skipped - 1] ?? 0) : 0
  return { frames: probe.frames - skipped, seconds: probe.seconds - clockFromSeconds }
}
