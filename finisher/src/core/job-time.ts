/**
 * How long a job will take (spec section 7.1), worked out from what
 * pre-flight measured. The measuring is `calibrationProbe`'s, which decodes
 * and encodes.
 */

import { CODEC_PROBE, GAIN_SOLVE } from '../config/audio'
import { AUDIO_STAGE_PASSES } from '../config/thresholds'

/** What the calibration probe measured, and the estimate made from it. */
export interface ProbeResult {
  /** False when too little was processed to believe the number. */
  readonly measured: boolean
  readonly framesEncoded: number
  readonly videoFramesPerSecond: number
  /** Seconds of audio analysed per second of wall clock, by pre-flight's analysis pass. */
  readonly audioRealtimeFactor: number | null
  /** Estimated wall-clock seconds for the whole job. `null` when unmeasured. */
  readonly estimatedSeconds: number | null
}

/** The time a job will take, stage by stage. */
export interface JobTimeEstimate {
  /** Decoding, conforming and encoding the kept part, at the probe's measured rate. */
  readonly videoSeconds: number
  /** The closing's frames, at the same rate. */
  readonly brandingSeconds: number
  /** "Analysing audio": passes A and B, the refinements, the re-measure, and the codec probe. */
  readonly audioPlanningSeconds: number
  /** Pass C, which runs on the encode's own thread. */
  readonly audioProcessingSeconds: number
  /** The decoded-output check: one analysis pass over the finished file's audio. */
  readonly verificationSeconds: number
  readonly totalSeconds: number
}

/**
 * The time a job will take, from what pre-flight measured.
 *
 * The video at the probe's rate, as before; the closing at the same rate,
 * because its frames are decoded, conformed and encoded like any other; and
 * every audio stage as a multiple of the analysis pass pre-flight timed
 * ({@link AUDIO_STAGE_PASSES}). The refinements are counted at their most,
 * {@link GAIN_SOLVE}'s limit, which five of six real recordings reached, and
 * so is the re-measure a lowered ceiling forces. The codec probe is priced by
 * what it covers, which is bounded.
 *
 * A job with no sound counts no audio stage. Audio that a three-second window
 * never reached used to divide by zero here and call the job "very long"
 * (VH-95's review); a pass over the whole kept part has no such window.
 */
export function jobTimeEstimate(measured: {
  readonly videoFrames: number
  readonly videoSeconds: number
  readonly frameRate: number
  /** Seconds of source the job keeps. */
  readonly durationSeconds: number
  /** Seconds of closing the output may carry. */
  readonly closingSeconds: number
  /**
   * Pre-flight's analysis pass over the kept part: the wall-clock seconds it
   * took, and the seconds of audio it covered — which can be fewer than the
   * picture's. `null` when the job carries no sound.
   */
  readonly analysis: { readonly wallSeconds: number; readonly audioSeconds: number } | null
}): JobTimeEstimate {
  const framesPerSecond = measured.videoFrames / measured.videoSeconds
  const videoSeconds = (measured.durationSeconds * measured.frameRate) / framesPerSecond
  const brandingSeconds = (measured.closingSeconds * measured.frameRate) / framesPerSecond

  const pass = measured.analysis?.wallSeconds ?? 0
  // Of the AUDIO the pass covered, which is what the probe encodes. Divided by
  // the picture instead, an hour of video with two minutes of sound was
  // charged a fifteenth of a probe that covers all of it (Codex review).
  const audioSeconds = measured.analysis?.audioSeconds ?? 0
  const probedFraction =
    audioSeconds > 0
      ? Math.min(1, (CODEC_PROBE.windowSeconds * CODEC_PROBE.maximumWindows) / audioSeconds)
      : 0
  const audioPlanningSeconds =
    pass *
    (1 +
      // B, every refinement, and the re-measure — conditional on the codec, so
      // counted, like the refinements, at the most a job can run.
      AUDIO_STAGE_PASSES.chain * (2 + GAIN_SOLVE.maximumRefinementPasses) +
      AUDIO_STAGE_PASSES.codecProbe * probedFraction)
  const audioProcessingSeconds = pass * AUDIO_STAGE_PASSES.chain
  // The check reads the finished file's audio, which is the kept part: every
  // closing is silent, and VH-23 would bring the first branding with a bed.
  const verificationSeconds = pass

  return {
    videoSeconds,
    brandingSeconds,
    audioPlanningSeconds,
    audioProcessingSeconds,
    verificationSeconds,
    totalSeconds:
      videoSeconds +
      brandingSeconds +
      audioPlanningSeconds +
      audioProcessingSeconds +
      verificationSeconds,
  }
}
