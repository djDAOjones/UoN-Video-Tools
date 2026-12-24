/**
 * Settings for the sound tests here. A tool's own live in its config; these are
 * the tests' values, ones a speech recording would take, since the signals in
 * the tests are made to sit either side of them.
 */

import type { CompressorSettings } from '../compressor'
import type { GainSolveSettings } from '../gain-solve'
import type { LimiterSettings } from '../limiter'
import type { MacroLevelSettings } from '../macrolevel'

export const CLIPPING_DBTP = -0.1
export const HIGH_PASS_HZ = 80
export const TARGET_LUFS = -16
/** Beyond this, in dBFS, a decoded sample is damage. */
export const DAMAGE_ABOVE_DBFS = 6

export const COMPRESSOR: CompressorSettings = {
  ratio: 2,
  thresholdDbfs: -18,
  attackMs: 20,
  releaseMs: 200,
  kneeDb: 6,
  detectorMs: 10,
}

export const LIMITER: LimiterSettings = { ceilingDbtp: -3, lookAheadMs: 5, releaseMs: 50 }

export const MACRO_LEVEL: MacroLevelSettings = {
  applyAboveLraLu: 9,
  windowSeconds: 15,
  clampDb: 6,
  slewDbPerSecond: 1,
  freezeBelowLufs: -45,
  envelopeStepSeconds: 0.1,
}

export const GAIN_SOLVE: GainSolveSettings = {
  toleranceLu: 0.1,
  maximumRefinementPasses: 6,
  minimumResponseLuPerDb: 0.05,
  maximumStepDb: 6,
}
