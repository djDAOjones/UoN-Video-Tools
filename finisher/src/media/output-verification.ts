/**
 * The decoded-output audio contract from spec section 13 criterion 2.
 *
 * This is deliberately separate from the advisory warning thresholds in
 * `audio/warnings.ts`: a result may be worth warning about before it becomes
 * unacceptable, but a finished file either satisfies the release invariant or
 * it must not be reported as successful.
 */

import {
  INTEGRATED_TOLERANCE_LU,
  PEAK_RESCUE,
  TARGET_INTEGRATED_LUFS,
  TRUE_PEAK_CEILING_DBTP,
} from '../config/audio'

export type OutputAudioFailureCode =
  | 'missing-audio'
  | 'invalid-measurement'
  | 'loudness-out-of-range'
  | 'true-peak-exceeded'

export type OutputAudioVerification =
  | { readonly ok: true }
  | {
      readonly ok: false
      readonly code: OutputAudioFailureCode
      readonly integratedLufs: number | null
      readonly truePeakDbtp: number | null
    }

/** What the output check reads from a decoded finished file. */
export interface OutputAudioMeasurement {
  readonly integratedLufs: number
  readonly truePeakDbtp: number
}

/**
 * Checks a decoded finished file against the hard audio invariant.
 *
 * @param measurement - The decoded output measurements, or `null` when the
 * expected audio track is absent.
 * @param toleranceLu - How far from the target the loudness may land: the
 * contract's, or for a file whose sound was turned down to rescue it from the
 * peak ceiling, the owner's wider allowance (`PEAK_RESCUE`, VH-255). The
 * ceiling itself never widens.
 * @returns A fail-closed verdict suitable for both the worker and acceptance
 * harness.
 */
export function verifyOutputAudio(
  measurement: OutputAudioMeasurement | null,
  toleranceLu: number = INTEGRATED_TOLERANCE_LU,
): OutputAudioVerification {
  if (!measurement) {
    return { ok: false, code: 'missing-audio', integratedLufs: null, truePeakDbtp: null }
  }

  const { integratedLufs, truePeakDbtp } = measurement
  if (!Number.isFinite(integratedLufs) || !Number.isFinite(truePeakDbtp)) {
    return {
      ok: false,
      code: 'invalid-measurement',
      integratedLufs: Number.isFinite(integratedLufs) ? integratedLufs : null,
      truePeakDbtp: Number.isFinite(truePeakDbtp) ? truePeakDbtp : null,
    }
  }

  if (Math.abs(integratedLufs - TARGET_INTEGRATED_LUFS) > toleranceLu) {
    return { ok: false, code: 'loudness-out-of-range', integratedLufs, truePeakDbtp }
  }

  if (truePeakDbtp > TRUE_PEAK_CEILING_DBTP) {
    return { ok: false, code: 'true-peak-exceeded', integratedLufs, truePeakDbtp }
  }

  return { ok: true }
}

/**
 * How far to turn a finished file's sound down so it clears the true-peak
 * ceiling, or `null` when it cannot be rescued that way (VH-255).
 *
 * Only for a file whose sole fault is its peaks: the trim costs loudness one
 * for one, so it is allowed while it stays within `PEAK_RESCUE`'s maximum and
 * the loudness it leaves stays within the owner's allowance of the target. A
 * flat gain of N dB moves integrated loudness by N LU (BS.1770-4 §2.4 sums
 * mean-square power), which is why a trim in dB is taken from LUFS directly.
 *
 * @param measurement - The decoded file's measurements: the first file made,
 *   or the last remake when that was still over.
 * @param alreadyTrimmedDb - What the measured file's sound was already turned
 *   down by; zero for the first file.
 * @returns The whole trim to make the sound again with, in dB from the
 *   untrimmed sound, positive, or `null`.
 */
export function peakRescueTrimDb(
  measurement: OutputAudioMeasurement,
  alreadyTrimmedDb = 0,
): number | null {
  const { integratedLufs, truePeakDbtp } = measurement
  if (!Number.isFinite(integratedLufs) || !Number.isFinite(truePeakDbtp)) return null
  const excessDb = truePeakDbtp - TRUE_PEAK_CEILING_DBTP
  if (!(excessDb > 0)) return null
  const furtherDb = excessDb + PEAK_RESCUE.marginDb
  const trimDb = alreadyTrimmedDb + furtherDb
  const slackDb = PEAK_RESCUE.roundingSlackDb
  if (trimDb > PEAK_RESCUE.maximumTrimDb + slackDb) return null
  const leftLufs = integratedLufs - furtherDb
  if (Math.abs(leftLufs - TARGET_INTEGRATED_LUFS) > PEAK_RESCUE.loudnessToleranceLu + slackDb) return null
  return Math.min(trimDb, PEAK_RESCUE.maximumTrimDb)
}
