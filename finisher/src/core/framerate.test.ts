/**
 * The five rates this tool rounds to (spec 6.3), through the shared rounding.
 * The rounding's own cases are `shared/core/media/framerate.test.ts`'s, on
 * rates of its own (VH-250).
 */

import { describe, expect, it } from 'vitest'

import * as rates from '../../../shared/core/media/framerate'
import { STANDARD_FRAME_RATES } from '../config/presets'

const nearestStandardFrameRate = (rate: number) =>
  rates.nearestStandardFrameRate(rate, STANDARD_FRAME_RATES)
const conformedFrameRate = (rate: number) => rates.conformedFrameRate(rate, STANDARD_FRAME_RATES)
const conformCost = (rate: number) => rates.conformCost(rate, STANDARD_FRAME_RATES)

describe('nearestStandardFrameRate', () => {
  it('snaps the NTSC rates to their nominal neighbours', () => {
    expect(nearestStandardFrameRate(23.976)).toBe(24)
    expect(nearestStandardFrameRate(29.97)).toBe(30)
    expect(nearestStandardFrameRate(59.94)).toBe(60)
  })

  it('snaps typical screen-recording rates', () => {
    expect(nearestStandardFrameRate(23.5)).toBe(24)
    expect(nearestStandardFrameRate(26)).toBe(25)
    expect(nearestStandardFrameRate(48)).toBe(50)
  })
})

describe('conformCost', () => {
  it('costs nothing on a Teams recording, which is the point of VH-24', () => {
    // This assertion used to read `toBe(24)` with a 0.6 delta ratio, pinning
    // the defect rather than the rule: 16.000 fps became 24, duplicating half
    // the output frames. Spec 6.3 was reconciled on 2026-08-25 and this now
    // pins the corrected rule.
    const decision = conformCost(16)
    expect(decision.frameRate).toBe(16)
    expect(decision.frameDeltaRatio).toBe(0)
  })

  it('still reports the small drop a PowerPoint export implies', () => {
    // 1000/33. Above the floor, so the standard-value rule still applies and
    // 30 is the right answer — a 1% drop, not a 50% invention.
    const decision = conformCost(1000 / 33)
    expect(decision.frameRate).toBe(30)
    expect(decision.sourceFrameRate).toBeCloseTo(30.303, 3)
    expect(decision.frameDeltaRatio).toBeCloseTo(-0.01, 2)
  })
})

describe('conformedFrameRate', () => {
  // The two real corpus rates, named so a reader does not have to guess where
  // the numbers came from. Both were measured 2026-08-25; see tickets/VH-43.md.
  const TEAMS_MEETING_FPS = 16
  const POWERPOINT_EXPORT_FPS = 1000 / 33

  it('leaves a Teams recording at its own measured rate', () => {
    expect(conformedFrameRate(TEAMS_MEETING_FPS)).toBe(16)
  })

  it('rounds a PowerPoint export to the standard rate above the floor', () => {
    expect(conformedFrameRate(POWERPOINT_EXPORT_FPS)).toBe(30)
  })

  it('never rounds upward from below the lowest standard rate', () => {
    for (const rate of [1, 5, 10, 12, 15, 16, 20, 23.9]) {
      expect(conformedFrameRate(rate)).toBe(rate)
    }
  })

  it('rounds at and above the floor, so the rule has no gap at its edge', () => {
    expect(conformedFrameRate(24)).toBe(24)
    expect(conformedFrameRate(24.5)).toBe(24)
    expect(conformedFrameRate(26)).toBe(25)
  })
})
