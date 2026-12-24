/**
 * The timing probe: what it encodes, and which of its frames the clock counts.
 *
 * The encode is WebCodecs, so `test-helpers/fake-encoder.ts` stands in for it:
 * these hold what the probe asks for and that it closes every frame.
 */

import type { InputVideoTrack, VideoSampleSource } from 'mediabunny'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { probeVideo, warmedUpTiming } from './probe'
import { encoder } from './test-helpers/fake-encoder'

vi.mock('mediabunny', async (original) => ({
  ...(await original<object>()),
  ...(await import('./test-helpers/fake-encoder')).fakes,
}))

const SHAPE = { width: 640, height: 360, frameRate: 25, videoBitrateBps: 500_000 }
const SETTINGS = {
  probeSeconds: 2,
  encoding: { fullCodecString: 'avc1.64001e', keyFrameIntervalSeconds: 4 },
}
const track = {} as InputVideoTrack

beforeEach(() => encoder.reset())

describe('probeVideo', () => {
  it('encodes the length asked for, from the place asked for, as the job will', async () => {
    encoder.videoFrames = 7
    const probe = await probeVideo(track, SHAPE, SETTINGS, undefined, 12)
    expect(encoder.askedFor).toEqual([12, 14])
    expect(probe.frames).toBe(7)
    expect(probe.acceptedAtSeconds).toHaveLength(7)
    expect(encoder.videoConfig).toMatchObject({
      fullCodecString: 'avc1.64001e',
      keyFrameInterval: 4,
      bitrate: 500_000,
    } satisfies Partial<ConstructorParameters<typeof VideoSampleSource>[0]>)
    expect(encoder.openSamples).toBe(0)
  })

  it('stops when the job is cancelled, leaving no frame open', async () => {
    encoder.videoFrames = 7
    const probe = await probeVideo(track, SHAPE, SETTINGS, AbortSignal.abort(), 0)
    expect(probe.frames).toBe(0)
    expect(encoder.openSamples).toBe(0)
  })

  it('hands on a failed encode, cancelled and with no frame open', async () => {
    encoder.videoFrames = 7
    encoder.failAdd = new Error('encoder closed')
    await expect(probeVideo(track, SHAPE, SETTINGS, undefined, 0)).rejects.toThrow('encoder closed')
    expect(encoder.cancelled).toBe(1)
    expect(encoder.openSamples).toBe(0)
  })
})

/** This test's own share, no tool's. */
const WARM_UP = 1 / 4

/** A probe's acceptance times: `count` frames, each `stepSeconds` after the last, from `firstSeconds`. */
const steady = (count: number, firstSeconds: number, stepSeconds: number): number[] =>
  Array.from({ length: count }, (_, index) => firstSeconds + index * stepSeconds)

describe('warmedUpTiming', () => {
  it('starts the clock after the encoder’s start-up stall (regression: VH-116’s smoke run)', () => {
    // As the smoke run saw it: four frames by 0.10 s, the fifth at 0.63 s,
    // then 3 ms each, in a window of 0.98 s. Timed from the start, that
    // stall made the probe read 93 fps against the job's 453.
    const acceptedAtSeconds = [...steady(4, 0.1, 0), ...steady(87, 0.63, 0.003)]
    const timed = warmedUpTiming({ frames: 91, seconds: 0.98, acceptedAtSeconds }, WARM_UP)
    // A quarter of 91 is 22 frames skipped; the clock starts when the 22nd was
    // accepted, at 0.681 s, well after the stall.
    expect(timed.frames).toBe(69)
    expect(timed.seconds).toBeCloseTo(0.98 - 0.681, 12)
    expect(timed.frames / timed.seconds).toBeGreaterThan((2 * 91) / 0.98)
  })

  it('skips the same share of a 25 fps and a 30 fps window', () => {
    const skipped = (frames: number): number =>
      frames -
      warmedUpTiming(
        { frames, seconds: 1, acceptedAtSeconds: steady(frames, 0.01, 0.005) },
        WARM_UP,
      ).frames
    expect(skipped(91)).toBe(22)
    expect(skipped(75)).toBe(18)
  })

  it('times a steady encode at its own rate, the window unchanged', () => {
    // No stall: the warm-up neither speeds nor slows a rate that holds still,
    // and every frame was still encoded inside the same window.
    const acceptedAtSeconds = steady(90, 0.004, 0.004)
    const timed = warmedUpTiming({ frames: 90, seconds: 0.36, acceptedAtSeconds }, WARM_UP)
    expect(timed.frames / timed.seconds).toBeCloseTo(250, 6)
  })

  it('times a probe too short to skip a whole frame as it stands', () => {
    const short = { frames: 3, seconds: 0.3, acceptedAtSeconds: steady(3, 0.1, 0.1) }
    expect(warmedUpTiming(short, WARM_UP)).toEqual({ frames: 3, seconds: 0.3 })
  })

  it('returns nothing to time for an empty probe, without throwing', () => {
    const empty = { frames: 0, seconds: 0.2, acceptedAtSeconds: [] }
    expect(warmedUpTiming(empty, WARM_UP)).toEqual({
      frames: 0,
      seconds: 0.2,
    })
  })
})
