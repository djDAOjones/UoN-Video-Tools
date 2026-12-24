/**
 * The calibration probe, spec section 7.1.
 *
 * Decodes and re-encodes three seconds of the user's actual file on the
 * user's actual device, then extrapolates. Rationale section 5: the binding
 * constraint is not file size, it is time on this particular machine, and
 * throughput varies by an order of magnitude between a managed Windows laptop
 * and an Apple-silicon MacBook. A fixed limit is simultaneously too strict for
 * one and too permissive for the other.
 *
 * The audio is not sampled here. Pre-flight has already run the analysis pass
 * over the whole kept part, and its wall time prices every audio stage of the
 * job far better than three seconds of it could (VH-100).
 */

import type { Input } from 'mediabunny'

import { errorKind } from '../../../shared/core/error-kind'
import { log } from '../../../shared/core/logger'
import { probeVideo, warmedUpTiming } from '../../../shared/media/probe'
import { videoEncodingSettingsFor, type OutputShape } from '../config/presets'
import {
  CALIBRATION_PROBE_SECONDS,
  CALIBRATION_PROBE_WARM_UP_FRACTION,
  MINIMUM_CREDIBLE_PROBE_FRAMES,
} from '../config/thresholds'
import { jobTimeEstimate, type ProbeResult } from '../core/job-time'

const UNMEASURED: ProbeResult = {
  measured: false,
  framesEncoded: 0,
  videoFramesPerSecond: 0,
  audioRealtimeFactor: null,
  estimatedSeconds: null,
}

/**
 * Measures throughput on the real file and extrapolates to the whole job.
 *
 * @param options - The job and the measurements already made in pre-flight.
 * @param options.input - The user's chosen file, opened read-only.
 * @param options.shape - The output the job will actually produce. The probe encodes
 *   at exactly this configuration or the measurement means nothing.
 * @param options.durationSeconds - Length to extrapolate to, either the whole
 *   file or the kept range.
 * @param options.fromSeconds - Start at the in-point of a trim so the
 *   probe times material that will actually be encoded (VH-95). Zero otherwise.
 * @param options.closingSeconds - The most closing the output may carry. Pre-flight
 *   runs before the closing is chosen.
 * @param options.analysis - What pre-flight's analysis pass over the kept part took,
 *   and how much audio it covered. `null` when the job carries no sound.
 * @param options.signal - Stops the probe when the job is cancelled.
 * @returns The measured rates and estimate, or an unmeasured result if the probe fails.
 */
export async function calibrationProbe(options: {
  readonly input: Input
  readonly shape: OutputShape
  readonly durationSeconds: number
  readonly fromSeconds?: number
  readonly closingSeconds: number
  readonly analysis: { readonly wallSeconds: number; readonly audioSeconds: number } | null
  readonly signal?: AbortSignal
}): Promise<ProbeResult> {
  const { input, shape, durationSeconds, closingSeconds, analysis, signal } = options
  const fromSeconds = options.fromSeconds ?? 0

  try {
    const videoTrack = await input.getPrimaryVideoTrack()
    if (!videoTrack) return UNMEASURED

    const video = await probeVideo(
      videoTrack,
      shape,
      { probeSeconds: CALIBRATION_PROBE_SECONDS, encoding: videoEncodingSettingsFor(shape) },
      signal,
      fromSeconds,
    )
    const timed = warmedUpTiming(video, CALIBRATION_PROBE_WARM_UP_FRACTION)
    if (video.frames < MINIMUM_CREDIBLE_PROBE_FRAMES || timed.seconds <= 0) {
      log.warn('probe', 'too few frames to trust the measurement', { frames: video.frames })
      return { ...UNMEASURED, framesEncoded: video.frames }
    }

    const estimate = jobTimeEstimate({
      videoFrames: timed.frames,
      videoSeconds: timed.seconds,
      frameRate: shape.frameRate,
      durationSeconds,
      closingSeconds,
      analysis,
    })
    const videoFramesPerSecond = timed.frames / timed.seconds
    const audioRealtimeFactor =
      analysis !== null && analysis.wallSeconds > 0
        ? analysis.audioSeconds / analysis.wallSeconds
        : null

    const result: ProbeResult = {
      measured: true,
      framesEncoded: video.frames,
      videoFramesPerSecond,
      audioRealtimeFactor,
      estimatedSeconds: Math.round(estimate.totalSeconds),
    }
    const tenths = (seconds: number): number => Math.round(seconds * 10) / 10
    log.info('probe', 'calibration complete', {
      framesEncoded: result.framesEncoded,
      videoFramesPerSecond: Math.round(videoFramesPerSecond),
      audioRealtimeFactor: audioRealtimeFactor === null ? null : Math.round(audioRealtimeFactor),
      estimatedSeconds: result.estimatedSeconds,
      // Stage by stage, so an estimate can be held against the job it
      // described (VH-100).
      videoSeconds: tenths(estimate.videoSeconds),
      brandingSeconds: tenths(estimate.brandingSeconds),
      audioPlanningSeconds: tenths(estimate.audioPlanningSeconds),
      audioProcessingSeconds: tenths(estimate.audioProcessingSeconds),
      verificationSeconds: tenths(estimate.verificationSeconds),
    })
    return result
  } catch (cause) {
    // A probe that fails is not a job that fails: the estimate is unavailable,
    // pre-flight warns, and the user may still proceed.
    log.warn('probe', 'calibration probe failed', {
      reason: errorKind(cause),
    })
    return UNMEASURED
  }
}
