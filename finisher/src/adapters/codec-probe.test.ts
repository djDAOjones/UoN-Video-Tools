/**
 * The Finisher's AAC budget and the ceiling it sets after measuring the
 * encode (VH-83). The general cases live in `shared/media/codec-probe.test.ts`.
 */

import { describe, expect, it } from 'vitest'

import * as probe from '../../../shared/media/codec-probe'
import {
  CODEC_PROBE,
  ENCODE_TRUE_PEAK_HEADROOM_DB,
  LIMITER,
  LIMITER_CEILING_SETTINGS,
  TRUE_PEAK_CEILING_DBTP,
} from '../config/audio'

const planProbeWindows = (totalFrames: number, sampleRate: number) =>
  probe.planProbeWindows(totalFrames, sampleRate, CODEC_PROBE)
const limiterCeilingFor = (overshootDb: number | null) =>
  probe.limiterCeilingFor(overshootDb, LIMITER_CEILING_SETTINGS)

const RATE = 48_000
const seconds = (value: number) => Math.round(value * RATE)
const budgetFrames = seconds(5) * 48

describe('planProbeWindows (VH-83)', () => {
  it('probes whole right up to the budget, and samples just past it', () => {
    expect(planProbeWindows(budgetFrames, RATE)).toHaveLength(1)
    expect(planProbeWindows(budgetFrames + 1, RATE)).toHaveLength(48)
  })

  it('holds the amount of audio fixed however long the source is', () => {
    // The streaming rule: nothing may scale with the file.
    for (const hours of [1, 3, 8]) {
      const windows = planProbeWindows(seconds(hours * 3600), RATE)
      const total = windows.reduce((sum, window) => sum + (window.end - window.start), 0)
      expect(total).toBe(budgetFrames)
    }
  })
})

describe('WindowRouter (VH-83)', () => {
  it('routes a planned hour exactly to the budget', () => {
    const total = seconds(3600)
    const planned = planProbeWindows(total, RATE)
    const router = new probe.WindowRouter(planned)
    let got = 0
    // Decoder-sized blocks, without materialising an hour of samples at once.
    const size = 1024
    for (let at = 0; at < total; at += size) {
      const frames = Math.min(size, total - at)
      for (const piece of router.route([new Float32Array(frames)])) got += piece[0]!.length
    }
    expect(got).toBe(budgetFrames)
  })
})

describe('limiterCeilingFor (VH-83)', () => {
  // Spec 5.1's ceiling, -2.0 dBTP, is the FINISHED file's. What the limiter
  // must hold to deliver it depends on what the encode adds.

  it('reserves 1 to 3 dB below the file ceiling, allowing 0.5 dB above the overshoot', () => {
    expect(limiterCeilingFor(null)).toBe(-3)
    expect(limiterCeilingFor(0)).toBe(-3)
    expect(limiterCeilingFor(1)).toBe(-3.5)
    expect(limiterCeilingFor(4)).toBe(-5)
  })

  it('holds the standing ceiling when nothing was measured', () => {
    expect(limiterCeilingFor(null)).toBe(LIMITER.ceilingDbtp)
    expect(limiterCeilingFor(Number.NaN)).toBe(LIMITER.ceilingDbtp)
    expect(limiterCeilingFor(Number.NEGATIVE_INFINITY)).toBe(LIMITER.ceilingDbtp)
  })

  it('never gives headroom back for a codec that overshoots little', () => {
    // 0.03 dB was measured at 192 kbps stereo. The allowance is a floor:
    // less headroom buys nothing, because loudness is solved after the
    // limiter, and too little is a job refused at the very end.
    for (const overshoot of [-0.2, 0, 0.03, 0.39, ENCODE_TRUE_PEAK_HEADROOM_DB - CODEC_PROBE.overshootMarginDb]) {
      expect(limiterCeilingFor(overshoot)).toBeCloseTo(LIMITER.ceilingDbtp, 10)
    }
  })

  it('lowers the ceiling for the mono lecture the smaller output refused', () => {
    // CULT1027 at 96 kbps mono: 1.19 and 1.41 dB measured. Limited to -3.0,
    // the file came out at -1.81 dBTP and the job failed verification.
    for (const overshoot of [1.19, 1.41]) {
      const ceiling = limiterCeilingFor(overshoot)
      expect(ceiling).toBeLessThan(LIMITER.ceilingDbtp)
      // Whatever the limiter holds, plus what the codec adds, stays under the
      // published ceiling with the margin to spare.
      expect(ceiling + overshoot).toBeCloseTo(
        TRUE_PEAK_CEILING_DBTP - CODEC_PROBE.overshootMarginDb,
        10,
      )
    }
  })

  it('caps the headroom, so a wild measurement cannot crush the programme', () => {
    expect(limiterCeilingFor(40)).toBe(TRUE_PEAK_CEILING_DBTP - CODEC_PROBE.maximumHeadroomDb)
    expect(limiterCeilingFor(Number.POSITIVE_INFINITY)).toBe(LIMITER.ceilingDbtp)
  })

  it('is never above the published ceiling', () => {
    for (const overshoot of [null, -5, 0, 0.5, 1, 2, 5, 50]) {
      expect(limiterCeilingFor(overshoot)).toBeLessThan(TRUE_PEAK_CEILING_DBTP)
    }
  })
})
