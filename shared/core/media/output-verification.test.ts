import { describe, expect, it } from 'vitest'

import {
  peakRescueTrimDb as rescueWith,
  verifyOutputAudio as verifyWith,
  type OutputAudioMeasurement,
  type OutputAudioTarget,
  type PeakRescueSettings,
} from './output-verification'

/** The tests' own target and allowances: a tool passes its own. */
const TARGET: OutputAudioTarget = { integratedLufs: -16, ceilingDbtp: -2 }
const TOLERANCE_LU = 0.5
const PEAK_RESCUE: PeakRescueSettings = {
  maximumTrimDb: 1.5,
  marginDb: 0.3,
  loudnessToleranceLu: 1.5,
  roundingSlackDb: 1e-9,
}
const TRUE_PEAK_CEILING_DBTP = TARGET.ceilingDbtp

const verifyOutputAudio = (measurement: OutputAudioMeasurement | null, toleranceLu = TOLERANCE_LU) =>
  verifyWith(measurement, TARGET, toleranceLu)
const peakRescueTrimDb = (measurement: OutputAudioMeasurement, alreadyTrimmedDb?: number) =>
  rescueWith(measurement, TARGET, PEAK_RESCUE, alreadyTrimmedDb)

describe('verifyOutputAudio', () => {
  it('accepts a decoded output inside both limits', () => {
    expect(verifyOutputAudio({ integratedLufs: -16, truePeakDbtp: -2.1 })).toEqual({ ok: true })
  })

  it('accepts both contract boundaries exactly', () => {
    expect(verifyOutputAudio({ integratedLufs: -15.5, truePeakDbtp: -2 })).toEqual({ ok: true })
    expect(verifyOutputAudio({ integratedLufs: -16.5, truePeakDbtp: -2 })).toEqual({ ok: true })
  })

  it('fails when expected output audio is missing', () => {
    expect(verifyOutputAudio(null)).toMatchObject({ ok: false, code: 'missing-audio' })
  })

  it('fails closed when either measurement is non-finite', () => {
    expect(verifyOutputAudio({ integratedLufs: Number.NaN, truePeakDbtp: -2.1 })).toMatchObject({
      ok: false,
      code: 'invalid-measurement',
    })
    expect(
      verifyOutputAudio({ integratedLufs: -16, truePeakDbtp: Number.NEGATIVE_INFINITY }),
    ).toMatchObject({ ok: false, code: 'invalid-measurement' })
  })

  it('fails either side of the loudness tolerance', () => {
    expect(verifyOutputAudio({ integratedLufs: -15.49, truePeakDbtp: -2.1 })).toMatchObject({
      ok: false,
      code: 'loudness-out-of-range',
    })
    expect(verifyOutputAudio({ integratedLufs: -16.51, truePeakDbtp: -2.1 })).toMatchObject({
      ok: false,
      code: 'loudness-out-of-range',
    })
  })

  it('fails any true-peak overshoot', () => {
    expect(verifyOutputAudio({ integratedLufs: -16, truePeakDbtp: -1.99 })).toMatchObject({
      ok: false,
      code: 'true-peak-exceeded',
    })
  })

  it('widens only the loudness for a rescued file, never the ceiling (VH-255)', () => {
    const wide = PEAK_RESCUE.loudnessToleranceLu
    expect(verifyOutputAudio({ integratedLufs: -17.4, truePeakDbtp: -2.1 }, wide)).toEqual({
      ok: true,
    })
    expect(verifyOutputAudio({ integratedLufs: -17.6, truePeakDbtp: -2.1 }, wide)).toMatchObject({
      ok: false,
      code: 'loudness-out-of-range',
    })
    expect(verifyOutputAudio({ integratedLufs: -16, truePeakDbtp: -1.99 }, wide)).toMatchObject({
      ok: false,
      code: 'true-peak-exceeded',
    })
  })
})

describe('peakRescueTrimDb (VH-255)', () => {
  it('turns a small overshoot down by the excess plus the margin', () => {
    const trimDb = peakRescueTrimDb({ integratedLufs: -16, truePeakDbtp: -1.7 })
    expect(trimDb).toBeCloseTo(0.3 + PEAK_RESCUE.marginDb, 10)
  })

  it('leaves a file under or at the ceiling alone', () => {
    expect(
      peakRescueTrimDb({ integratedLufs: -16, truePeakDbtp: TRUE_PEAK_CEILING_DBTP }),
    ).toBeNull()
    expect(peakRescueTrimDb({ integratedLufs: -16, truePeakDbtp: -2.5 })).toBeNull()
  })

  it('accepts the largest trim the allowance holds, and refuses past it', () => {
    const atMaximum = TRUE_PEAK_CEILING_DBTP + PEAK_RESCUE.maximumTrimDb - PEAK_RESCUE.marginDb
    expect(peakRescueTrimDb({ integratedLufs: -15.6, truePeakDbtp: atMaximum })).toBeCloseTo(
      PEAK_RESCUE.maximumTrimDb,
      10,
    )
    expect(peakRescueTrimDb({ integratedLufs: -15.6, truePeakDbtp: atMaximum + 0.01 })).toBeNull()
  })

  it('refuses a trim that would leave the loudness past the allowance', () => {
    const peakDbtp = TRUE_PEAK_CEILING_DBTP + 1.1 - PEAK_RESCUE.marginDb
    // -16.5 less a 1.1 dB trim is -17.6: 1.6 LU under the target.
    expect(peakRescueTrimDb({ integratedLufs: -16.5, truePeakDbtp: peakDbtp })).toBeNull()
    // -16.0 less the same trim is -17.1: inside.
    expect(peakRescueTrimDb({ integratedLufs: -16, truePeakDbtp: peakDbtp })).toBeCloseTo(1.1, 10)
  })

  it('adds what a remake still measured over to the trim already made', () => {
    // A 0.6 dB remake that came out 0.1 dB over, its loudness 0.6 down.
    const trimDb = peakRescueTrimDb({ integratedLufs: -16.6, truePeakDbtp: -1.9 }, 0.6)
    expect(trimDb).toBeCloseTo(0.6 + 0.1 + PEAK_RESCUE.marginDb, 10)
  })

  it('counts a sum that rounds past the maximum as the maximum (Codex, VH-255)', () => {
    // 1.1 then 0.4 dB sums to 1.5000000000000002 in floating point.
    const first = peakRescueTrimDb({ integratedLufs: -16, truePeakDbtp: -1.2 })
    expect(first).toBeCloseTo(1.1, 10)
    const second = peakRescueTrimDb({ integratedLufs: -17.1, truePeakDbtp: -1.9 }, first!)
    expect(second).toBe(PEAK_RESCUE.maximumTrimDb)
  })

  it('refuses a further remake that would pass the maximum trim', () => {
    expect(
      peakRescueTrimDb(
        { integratedLufs: -17, truePeakDbtp: -1.9 },
        PEAK_RESCUE.maximumTrimDb - 0.2,
      ),
    ).toBeNull()
  })

  it('fails closed on a measurement that is not a number', () => {
    expect(peakRescueTrimDb({ integratedLufs: Number.NaN, truePeakDbtp: -1.5 })).toBeNull()
    expect(
      peakRescueTrimDb({ integratedLufs: -16, truePeakDbtp: Number.POSITIVE_INFINITY }),
    ).toBeNull()
  })
})

describe('the settings they are given', () => {
  const measured = { integratedLufs: -23, truePeakDbtp: -1.4 }

  it('judges against the target and the ceiling passed in', () => {
    expect(verifyWith(measured, { integratedLufs: -23, ceilingDbtp: -1 }, 0.5)).toEqual({ ok: true })
    expect(verifyWith(measured, { integratedLufs: -23, ceilingDbtp: -1.5 }, 0.5)).toMatchObject({
      code: 'true-peak-exceeded',
    })
    expect(verifyWith(measured, { integratedLufs: -20, ceilingDbtp: -1 }, 0.5)).toMatchObject({
      code: 'loudness-out-of-range',
    })
  })

  it('sizes a rescue by the margin and the limits passed in', () => {
    const target = { integratedLufs: -23, ceilingDbtp: -1.5 }
    const settings = { ...PEAK_RESCUE, marginDb: 0.2 }
    expect(rescueWith(measured, target, settings)).toBeCloseTo(0.3, 10)
    expect(rescueWith(measured, target, { ...settings, maximumTrimDb: 0.25 })).toBeNull()
    expect(rescueWith(measured, target, { ...settings, loudnessToleranceLu: 0.2 })).toBeNull()
  })
})
