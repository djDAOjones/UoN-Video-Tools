/**
 * The calibration probe: what it encodes to measure this machine, when it
 * withholds the estimate, and where its clock starts. The estimate's own
 * arithmetic is `src/core/job-time.test.ts`'s.
 */

import type { Input } from 'mediabunny'
import { describe, expect, it, vi } from 'vitest'

import * as timing from '../../../shared/media/probe'
import { encoder } from '../../../shared/media/test-helpers/fake-encoder'
import { PRESETS, outputShapeFor } from '../config/presets'
import { CALIBRATION_PROBE_WARM_UP_FRACTION } from '../config/thresholds'
import { calibrationProbe } from './probe'

vi.mock('mediabunny', async (original) => ({
  ...(await original<object>()),
  ...(await import('../../../shared/media/test-helpers/fake-encoder')).fakes,
}))

const warmedUpTiming = (probe: Parameters<typeof timing.warmedUpTiming>[0]) =>
  timing.warmedUpTiming(probe, CALIBRATION_PROBE_WARM_UP_FRACTION)

describe('calibrationProbe', () => {
  // The stand-in sink supplies the frames. All it needs is a track to open.
  const input = { getPrimaryVideoTrack: () => Promise.resolve({}) } as unknown as Input
  const shape = outputShapeFor(PRESETS.best, { width: 3840, height: 2160, frameRate: 60 })
  const options = {
    input,
    shape,
    durationSeconds: 60,
    fromSeconds: 12,
    closingSeconds: 0,
    analysis: null,
  }

  it('encodes three seconds from the cut with the job’s codec and keyframe interval', async () => {
    encoder.reset()
    encoder.videoFrames = 10
    const result = await calibrationProbe(options)
    expect(encoder.askedFor).toEqual([12, 15])
    expect(encoder.videoConfig).toMatchObject({
      fullCodecString: 'avc1.640034',
      keyFrameInterval: 2,
    })
    expect(result).toMatchObject({ measured: true, framesEncoded: 10 })
  })

  it('withholds the estimate one frame short of ten', async () => {
    encoder.reset()
    encoder.videoFrames = 9
    expect(await calibrationProbe(options)).toMatchObject({
      measured: false,
      framesEncoded: 9,
      estimatedSeconds: null,
    })
  })
})

/** A probe's acceptance times: `count` frames, each `stepSeconds` after the last, from `firstSeconds`. */
const steady = (count: number, firstSeconds: number, stepSeconds: number): number[] =>
  Array.from({ length: count }, (_, index) => firstSeconds + index * stepSeconds)

describe('warmedUpTiming', () => {
  it('starts the clock after the encoder’s start-up stall (regression: VH-116’s smoke run)', () => {
    // As the smoke run saw it: four frames by 0.10 s, the fifth at 0.63 s,
    // then 3 ms each, in a window of 0.98 s. Timed from the start, that
    // stall made the probe read 93 fps against the job's 453.
    const acceptedAtSeconds = [...steady(4, 0.1, 0), ...steady(87, 0.63, 0.003)]
    const timed = warmedUpTiming({ frames: 91, seconds: 0.98, acceptedAtSeconds })
    // A sixth of 91 is 15 frames skipped; the clock starts when the 15th was
    // accepted, at 0.66 s, well after the stall.
    expect(timed.frames).toBe(76)
    expect(timed.seconds).toBeCloseTo(0.98 - 0.66, 12)
    expect(timed.frames / timed.seconds).toBeGreaterThan((2 * 91) / 0.98)
  })

  it('skips the same share of a 25 fps and a 30 fps window', () => {
    const skipped = (frames: number): number =>
      frames - warmedUpTiming({ frames, seconds: 1, acceptedAtSeconds: steady(frames, 0.01, 0.005) }).frames
    expect(CALIBRATION_PROBE_WARM_UP_FRACTION).toBe(1 / 6)
    expect(skipped(91)).toBe(Math.floor(91 * CALIBRATION_PROBE_WARM_UP_FRACTION))
    expect(skipped(91)).toBe(15)
    expect(skipped(75)).toBe(12)
  })

  it('times a probe of fewer than six frames whole', () => {
    const timed = warmedUpTiming({ frames: 5, seconds: 0.5, acceptedAtSeconds: steady(5, 0.1, 0.1) })
    expect(timed).toEqual({ frames: 5, seconds: 0.5 })
  })
})
