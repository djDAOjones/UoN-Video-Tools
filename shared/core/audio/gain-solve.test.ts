/**
 * The solver's rules, over measurements made up for each: no chain is needed.
 * `chain.test.ts` solves one against the chain that runs.
 */

import { describe, expect, it } from 'vitest'

import { GAIN_SOLVE, TARGET_LUFS } from './test/settings'
import { gainStepDb, solveChainGainDb } from './gain-solve'

describe('a limited pass that measures no level (VH-193.2)', () => {
  const UNLIMITED_LUFS = -30

  it.each([
    ['silence', Number.NEGATIVE_INFINITY],
    ['not a number', Number.NaN],
  ])('stops at the first estimate, with nothing measured: %s', async (_name, limitedLufs) => {
    const asked: Array<number | null> = []
    const solution = await solveChainGainDb(
      (gainDb) => {
        asked.push(gainDb)
        return Promise.resolve(gainDb === null ? UNLIMITED_LUFS : limitedLufs)
      },
      TARGET_LUFS,
      GAIN_SOLVE,
    )
    // One limited pass and no more: a step sized from no level would be the
    // largest step six times over, or no number at all.
    const firstEstimateDb = TARGET_LUFS - UNLIMITED_LUFS
    expect(asked).toEqual([null, firstEstimateDb])
    expect(solution).toEqual({
      gainDb: firstEstimateDb,
      unlimitedLufs: UNLIMITED_LUFS,
      measuredLufs: null,
      refinementPasses: 1,
      converged: false,
    })
  })
})

describe('solving the gain', () => {
  it('reaches the target by correcting a measurement, not by predicting one', async () => {
    // The proof that the loop is load-bearing rather than decorative: a chain
    // whose limiter costs 1.2 LU is solved to target, and the first estimate —
    // the value the product used before VH-50 — is not.
    const limiterCostLu = 1.2
    const solution = await solveChainGainDb(
      (gainDb) => Promise.resolve(gainDb === null ? -30 : -30 + gainDb - limiterCostLu),
      TARGET_LUFS,
      GAIN_SOLVE,
    )
    expect(solution.converged).toBe(true)
    expect(solution.gainDb).toBeCloseTo(14 + limiterCostLu, 6)
    expect(solution.measuredLufs).toBeCloseTo(TARGET_LUFS, 6)
    expect(solution.refinementPasses).toBe(2)
  })

  it('lands on the target it is given', async () => {
    const solution = await solveChainGainDb(
      (gainDb) => Promise.resolve(-30 + (gainDb ?? 0)),
      -23,
      GAIN_SOLVE,
    )
    expect(solution).toMatchObject({ gainDb: 7, measuredLufs: -23, converged: true })
  })

  it('sizes each correction by the measured response, bounded (VH-106)', () => {
    // No response known yet: the bare shortfall, as before.
    expect(gainStepDb(1.2, null, GAIN_SOLVE)).toBeCloseTo(1.2, 9)
    // A usable response divides it: 0.9 LU short at 0.3 LU per dB is 3 dB.
    expect(gainStepDb(0.9, 0.3, GAIN_SOLVE)).toBeCloseTo(3, 9)
    // Below the floor the response is not trusted; the shortfall is the step.
    expect(gainStepDb(0.9, 0.01, GAIN_SOLVE)).toBeCloseTo(0.9, 9)
    expect(gainStepDb(0.9, -0.4, GAIN_SOLVE)).toBeCloseTo(0.9, 9)
    // And every step is bounded, whichever rule produced it.
    expect(gainStepDb(1.5, 0.06, GAIN_SOLVE)).toBe(GAIN_SOLVE.maximumStepDb)
    expect(gainStepDb(-9, null, GAIN_SOLVE)).toBe(-GAIN_SOLVE.maximumStepDb)
    // Both bounds are the caller's.
    const own = { minimumResponseLuPerDb: 0.5, maximumStepDb: 2 }
    expect(gainStepDb(0.9, 0.3, own)).toBeCloseTo(0.9, 9)
    expect(gainStepDb(5, null, own)).toBe(2)
  })

  it('returns a measured gain when it runs out of passes (Codex review of VH-106)', async () => {
    // A chain that answers every decibel with a tenth of a LU never converges
    // inside the cap. Whatever gain comes back must be one that was measured,
    // and the measurement must describe it.
    for (const maximumRefinementPasses of [2, GAIN_SOLVE.maximumRefinementPasses]) {
      const seen: number[] = []
      const solution = await solveChainGainDb(
        (gainDb) => {
          if (gainDb !== null) seen.push(gainDb)
          return Promise.resolve(gainDb === null ? -30 : -30 + 0.1 * gainDb)
        },
        TARGET_LUFS,
        { ...GAIN_SOLVE, maximumRefinementPasses },
      )
      expect(solution.converged).toBe(false)
      expect(solution.refinementPasses).toBe(maximumRefinementPasses)
      expect(seen.at(-1)).toBe(solution.gainDb)
      expect(solution.measuredLufs).toBeCloseTo(-30 + 0.1 * solution.gainDb, 9)
    }
  })

  it('gives silence no gain at all', async () => {
    const solution = await solveChainGainDb(
      () => Promise.resolve(Number.NEGATIVE_INFINITY),
      TARGET_LUFS,
      GAIN_SOLVE,
    )
    expect(solution.gainDb).toBe(0)
    expect(solution.refinementPasses).toBe(0)
  })
})
