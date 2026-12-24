/**
 * The four anti-pumping properties from rationale 3.3, each tested on its own.
 * Any one of them missing turns this stage into the aggressive AGC the brief
 * was right to worry about.
 */

import { describe, expect, it } from 'vitest'

import {
  MacroLeveller,
  buildGainEnvelope,
  shouldApplyMacroLevelling,
  type MacroLevelInput,
} from '../../../shared/core/audio/macrolevel'
import { MACRO_LEVEL } from '../config/audio'

const STEP = 0.01

/** Exercise spec §5.2 step 3 with the same settings as the job. */
const envelopeFor = (input: MacroLevelInput) => buildGainEnvelope(input, MACRO_LEVEL)

/** A short-term curve at 10 ms, built from level segments given in seconds. */
function curve(segments: ReadonlyArray<readonly [seconds: number, lufs: number]>): number[] {
  const out: number[] = []
  for (const [seconds, lufs] of segments) {
    for (let i = 0; i < Math.round(seconds / STEP); i++) out.push(lufs)
  }
  return out
}

describe('property 1: conditional application', () => {
  it('does nothing at or below 9 LU, where most single-speaker recordings sit', () => {
    expect(shouldApplyMacroLevelling(9, MACRO_LEVEL)).toBe(false)
    expect(shouldApplyMacroLevelling(4, MACRO_LEVEL)).toBe(false)
    expect(shouldApplyMacroLevelling(9.1, MACRO_LEVEL)).toBe(true)
  })

  it('returns an empty envelope for consistent audio', () => {
    const envelope = envelopeFor({
      integratedLufs: -20,
      loudnessRangeLu: 5,
      shortTermLufs: curve([[60, -20]]),
      stepSeconds: STEP,
    })
    expect(envelope.gainDb).toHaveLength(0)
    expect(new MacroLeveller(envelope, 48000).isNoOp).toBe(true)
  })
})

describe('property 3: the slew limit', () => {
  it('never moves faster than 1 dB per second, however hard the envelope pulls', () => {
    // A brutal step: 20 dB down, instantly. The envelope must crawl.
    const envelope = envelopeFor({
      integratedLufs: -20,
      loudnessRangeLu: 20,
      shortTermLufs: curve([
        [30, -14],
        [30, -34],
      ]),
      stepSeconds: STEP,
    })

    const maxStep = MACRO_LEVEL.slewDbPerSecond * envelope.stepSeconds
    for (let i = 1; i < envelope.gainDb.length; i++) {
      const delta = Math.abs(envelope.gainDb[i]! - envelope.gainDb[i - 1]!)
      expect(delta).toBeLessThanOrEqual(maxStep + 1e-9)
    }
  })
})

describe('property 2 and the clamp', () => {
  it('never exceeds +/-6 dB', () => {
    const envelope = envelopeFor({
      integratedLufs: -20,
      loudnessRangeLu: 30,
      shortTermLufs: curve([
        [40, -50],
        [40, -8],
      ]),
      stepSeconds: STEP,
    })
    for (const value of envelope.gainDb) {
      expect(Math.abs(value)).toBeLessThanOrEqual(MACRO_LEVEL.clampDb + 1e-9)
    }
  })

  it('does not chase a brief dip, because the window is 15 s', () => {
    // Two seconds quieter in the middle of a steady recording. A short window
    // would ride it; a 15 s window barely notices.
    const envelope = envelopeFor({
      integratedLufs: -20,
      loudnessRangeLu: 12,
      shortTermLufs: curve([
        [30, -20],
        [2, -26],
        [30, -20],
      ]),
      stepSeconds: STEP,
    })
    const duringDip = envelope.gainDb[Math.round(31 / envelope.stepSeconds)]!
    expect(Math.abs(duringDip)).toBeLessThan(1)
  })
})

describe('property 4: the pause freeze', () => {
  it('does not turn a pause up into room tone', () => {
    // Twelve seconds of near-silence. Without the freeze this reads as
    // "40 dB too quiet" and the envelope climbs to its +6 dB clamp.
    const envelope = envelopeFor({
      integratedLufs: -20,
      loudnessRangeLu: 15,
      shortTermLufs: curve([
        [30, -20],
        [12, -60],
        [30, -20],
      ]),
      stepSeconds: STEP,
    })
    const duringPause = envelope.gainDb[Math.round(36 / envelope.stepSeconds)]!
    expect(duringPause).toBeLessThan(0.5)
  })

  it('holds the last real value through the pause rather than resetting', () => {
    const envelope = envelopeFor({
      integratedLufs: -20,
      loudnessRangeLu: 15,
      shortTermLufs: curve([
        [40, -25],
        [20, -70],
      ]),
      stepSeconds: STEP,
    })
    // The speech before the pause wants a boost; the pause must not undo it.
    const beforePause = envelope.gainDb[Math.round(38 / envelope.stepSeconds)]!
    const insidePause = envelope.gainDb[Math.round(52 / envelope.stepSeconds)]!
    expect(beforePause).toBeGreaterThan(0.5)
    expect(insidePause).toBeGreaterThan(beforePause - 0.5)
  })
})

/**
 * VH-61 / review R-10. The freeze was applied to the raw correction only, and
 * the 15 s window is CENTRED — so speech on the far side of a pause reached
 * back and moved the gain inside it, which is the pumping the freeze exists to
 * prevent, arriving by a longer route.
 */
describe('property 4 again: the freeze holds the FINISHED envelope', () => {
  const gainAt = (envelope: ReturnType<typeof buildGainEnvelope>, seconds: number) =>
    envelope.gainDb[Math.round(seconds / envelope.stepSeconds)]!

  it('does not move the gain during a pause between two speech levels', () => {
    // Loud, pause, quiet. The quiet half wants a boost; the centred window
    // used to start delivering it while the pause was still running.
    const envelope = envelopeFor({
      integratedLufs: -20,
      loudnessRangeLu: 15,
      shortTermLufs: curve([
        [40, -14],
        [12, -70],
        [40, -26],
      ]),
      stepSeconds: STEP,
    })
    const entering = gainAt(envelope, 40)
    for (const t of [42, 45, 48, 51]) {
      expect(gainAt(envelope, t), `${t}s into the pause`).toBeCloseTo(entering, 9)
    }
  })

  it('leaves the silence before the first word at unity', () => {
    // Nothing has been measured yet, so there is nothing to correct toward.
    // The centred window used to lift this to +1.85 dB from speech that had
    // not started.
    const envelope = envelopeFor({
      integratedLufs: -20,
      loudnessRangeLu: 15,
      shortTermLufs: curve([
        [10, -70],
        [60, -26],
      ]),
      stepSeconds: STEP,
    })
    for (const t of [1, 4, 8]) expect(gainAt(envelope, t), `${t}s`).toBe(0)
  })

  it('resumes from where it froze, without a jump the slew limit forbids', () => {
    const envelope = envelopeFor({
      integratedLufs: -20,
      loudnessRangeLu: 15,
      shortTermLufs: curve([
        [40, -14],
        [12, -70],
        [40, -26],
      ]),
      stepSeconds: STEP,
    })
    const maxStep = 1 * envelope.stepSeconds
    for (let i = 1; i < envelope.gainDb.length; i++) {
      expect(Math.abs(envelope.gainDb[i]! - envelope.gainDb[i - 1]!)).toBeLessThanOrEqual(
        maxStep + 1e-9,
      )
    }
  })

  it('still corrects the drift once speech comes back', () => {
    // The freeze must not become "never move again".
    const envelope = envelopeFor({
      integratedLufs: -20,
      loudnessRangeLu: 15,
      shortTermLufs: curve([
        [40, -14],
        [12, -70],
        [60, -28],
      ]),
      stepSeconds: STEP,
    })
    expect(gainAt(envelope, 100)).toBeGreaterThan(gainAt(envelope, 45) + 1)
  })
})

describe('correcting real drift', () => {
  it('lifts a speaker who moved away from the microphone', () => {
    const envelope = envelopeFor({
      integratedLufs: -20,
      loudnessRangeLu: 14,
      shortTermLufs: curve([
        [40, -17],
        [60, -26],
      ]),
      stepSeconds: STEP,
    })
    // By the end of the quiet stretch the envelope should have climbed —
    // slowly, but it should have got there.
    expect(envelope.gainDb.at(-1)!).toBeGreaterThan(3)
  })
})
