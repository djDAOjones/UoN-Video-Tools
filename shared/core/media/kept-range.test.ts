/**
 * The kept range (VH-95): what counts as a cut, what is refused, and how a
 * decoded block is sliced to it.
 *
 * The slicing is the invariant that matters most. Every audio pass runs it,
 * and if two passes disagreed by a frame, the gain envelope measured in one
 * would be applied to a stream indexed differently in the other.
 */

import { describe, expect, it } from 'vitest'

import {
  KeptRangeError,
  TIME_ROUNDING_SECONDS,
  clipAudioBlock,
  keptAudioAnchorSeconds,
  keptDurationSeconds,
  normaliseKeptRange,
  snapKeptRangeToFrames,
  type FrameSpan,
  type KeptRangeLimits,
} from './kept-range'

/** Limits of the test's own; a tool passes its own. */
const LIMITS: KeptRangeLimits = { edgeToleranceSeconds: 0.001, minimumSeconds: 3 }

const RATE = 48000

describe('normaliseKeptRange', () => {
  it('is no cut at all when nothing was asked for', () => {
    expect(normaliseKeptRange(undefined, 120, LIMITS)).toBeNull()
    expect(normaliseKeptRange(null, 120, LIMITS)).toBeNull()
  })

  it('is no cut when the range is the whole file, so the job takes the untrimmed path', () => {
    expect(normaliseKeptRange({ startSeconds: 0, endSeconds: 120 }, 120, LIMITS)).toBeNull()
    // A handle nudged back to the edge comes back a rounding away from it.
    expect(normaliseKeptRange({ startSeconds: 0.0004, endSeconds: 119.9996 }, 120, LIMITS)).toBeNull()
  })

  it('keeps a cut at one end only', () => {
    expect(normaliseKeptRange({ startSeconds: 12.5, endSeconds: 120 }, 120, LIMITS)).toEqual({
      startSeconds: 12.5,
      endSeconds: 120,
    })
    expect(normaliseKeptRange({ startSeconds: 0, endSeconds: 90 }, 120, LIMITS)).toEqual({
      startSeconds: 0,
      endSeconds: 90,
    })
  })

  it('brings an end past the file back to the file', () => {
    expect(normaliseKeptRange({ startSeconds: 10, endSeconds: 500 }, 120, LIMITS)).toEqual({
      startSeconds: 10,
      endSeconds: 120,
    })
  })

  it.each([
    [{ startSeconds: Number.NaN, endSeconds: 10 }, /could not be read as a time/],
    [{ startSeconds: 0, endSeconds: Number.POSITIVE_INFINITY }, /could not be read as a time/],
    [{ startSeconds: 130, endSeconds: 140 }, /after the end of the video/],
    [{ startSeconds: 50, endSeconds: 40 }, /end must come after the start/],
    [{ startSeconds: 50, endSeconds: 50 }, /end must come after the start/],
    [{ startSeconds: 50, endSeconds: 50 + LIMITS.minimumSeconds - 0.01 }, /at least 3 seconds/],
  ])('refuses %o rather than guessing what was meant', (range, message) => {
    expect(() => normaliseKeptRange(range, 120, LIMITS)).toThrow(KeptRangeError)
    expect(() => normaliseKeptRange(range, 120, LIMITS)).toThrow(message)
  })

  it('treats the whole of a file shorter than the minimum as no cut, not a refusal', () => {
    // Codex review of VH-95: untouched handles on a 2 s file sent 0–2 s, and
    // the minimum refused a file an absent range would have kept whole.
    expect(normaliseKeptRange({ startSeconds: 0, endSeconds: 2 }, 2, LIMITS)).toBeNull()
  })

  it('accepts a keep of exactly the minimum', () => {
    expect(normaliseKeptRange({ startSeconds: 50, endSeconds: 50 + LIMITS.minimumSeconds }, 120, LIMITS)).not.toBeNull()
  })

  it('accepts a keep of exactly the minimum whose difference falls short by rounding (VH-266.2)', () => {
    // 4.1 - 1.1 is 2.9999999999999996.
    const cut = { startSeconds: 1.1, endSeconds: 4.1 }
    expect(normaliseKeptRange(cut, 120, LIMITS)).toEqual(cut)
    // To the video's end as well.
    expect(normaliseKeptRange(cut, 4.1, LIMITS)).toEqual(cut)
  })

  it('accepts every keep of exactly the minimum from a tenth in the first hour, and refuses a millionth less (VH-266.2)', () => {
    const isTooShort = (startSeconds: number, endSeconds: number) => {
      try {
        normaliseKeptRange({ startSeconds, endSeconds }, 4000, LIMITS)
        return false
      } catch (cause) {
        if (cause instanceof KeptRangeError && cause.reason === 'too-short') return true
        throw cause
      }
    }
    const wrong: number[] = []
    for (let tenths = 1; tenths <= 36_000; tenths++) {
      const start = tenths / 10
      const end = (tenths + LIMITS.minimumSeconds * 10) / 10
      if (isTooShort(start, end) || !isTooShort(start, end - 1e-6)) wrong.push(start)
    }
    expect(wrong).toEqual([])
  })
})

describe('keptDurationSeconds', () => {
  it('is the range when there is one, and the file when there is not', () => {
    expect(keptDurationSeconds({ startSeconds: 10, endSeconds: 70 }, 120)).toBe(60)
    expect(keptDurationSeconds(null, 120)).toBe(120)
  })
})

describe('clipAudioBlock', () => {
  /** A block whose every frame holds its own index, so a slice is legible. */
  const block = (frames: number) => [
    Float32Array.from({ length: frames }, (_, i) => i),
    Float32Array.from({ length: frames }, (_, i) => -i),
  ]

  it('passes a block through untouched when there is no range', () => {
    const planar = block(960)
    const kept = clipAudioBlock(planar, 5, RATE, null)
    expect(kept?.timestampSeconds).toBe(5)
    expect(kept?.planar[0]).toBe(planar[0])
  })

  it('starts the sound exactly at the in-point, not on the block that contains it', () => {
    // The ranged read hands over the block containing the cut: 20 ms from
    // 9.99, cut at 10.0 — the first 480 frames are before it.
    const kept = clipAudioBlock(block(960), 9.99, RATE, { startSeconds: 10, endSeconds: 60 })
    expect(kept?.timestampSeconds).toBeCloseTo(10, 9)
    expect(kept?.planar[0]?.length).toBe(480)
    expect(kept?.planar[0]?.[0]).toBe(480)
    expect(kept?.planar[1]?.[0]).toBe(-480)
  })

  it('stops the sound exactly at the out-point', () => {
    const kept = clipAudioBlock(block(960), 59.99, RATE, { startSeconds: 10, endSeconds: 60 })
    expect(kept?.timestampSeconds).toBe(59.99)
    expect(kept?.planar[0]?.length).toBe(480)
    expect(kept?.planar[0]?.at(-1)).toBe(479)
  })

  it('keeps nothing of a block wholly outside the range', () => {
    expect(clipAudioBlock(block(960), 5, RATE, { startSeconds: 10, endSeconds: 60 })).toBeNull()
    expect(clipAudioBlock(block(960), 60, RATE, { startSeconds: 10, endSeconds: 60 })).toBeNull()
  })

  it('tiles: consecutive blocks sliced to a range give exactly the range, frame for frame', () => {
    // 20 ms blocks from 9.99 to 60.01; the range is 50 s, so 2,400,000 frames.
    const range = { startSeconds: 10, endSeconds: 60 }
    let frames = 0
    let expectedNext: number | null = null
    for (let t = 9.99; t < 60.01; t += 0.02) {
      const kept = clipAudioBlock(block(960), t, RATE, range)
      if (!kept) continue
      if (expectedNext !== null) expect(kept.timestampSeconds).toBeCloseTo(expectedNext, 6)
      frames += kept.planar[0]!.length
      expectedNext = kept.timestampSeconds + kept.planar[0]!.length / RATE
    }
    expect(frames).toBe(50 * RATE)
  })
})

describe('snapKeptRangeToFrames', () => {
  const frame = (timestampSeconds: number) => ({ timestampSeconds, durationSeconds: 0.04 })

  it('starts on the frame showing at the in-point, so both lanes start on its edge', () => {
    // Measured before this existed: a cut at 12.3 s on a 25 fps source, half
    // way through the frame from 12.28, put the picture 24 ms behind the sound
    // at every marker.
    expect(snapKeptRangeToFrames({ startSeconds: 12.3, endSeconds: 47.7 }, frame(12.28), null)).toEqual({
      startSeconds: 12.28,
      endSeconds: 47.7,
    })
  })

  it('ends at the end of the frame showing at the out-point, keeping it whole', () => {
    const snapped = snapKeptRangeToFrames({ startSeconds: 12.28, endSeconds: 47.7 }, null, frame(47.68))
    expect(snapped.endSeconds).toBeCloseTo(47.72, 9)
  })

  it('leaves a cut that is already on a frame edge where it is', () => {
    expect(snapKeptRangeToFrames({ startSeconds: 12.28, endSeconds: 47.72 }, frame(12.28), frame(47.72))).toEqual({
      startSeconds: 12.28,
      endSeconds: 47.72,
    })
  })

  it('leaves the cuts alone when there is no frame to measure against', () => {
    expect(snapKeptRangeToFrames({ startSeconds: 1, endSeconds: 9 }, null, null)).toEqual({
      startSeconds: 1,
      endSeconds: 9,
    })
  })
})

describe('a cut typed as minutes and seconds, on frames (UVT-57)', () => {
  // As a tool's parser reads it: 1:40.02 is 60 + 40.02, 100.02000000000001,
  // and 1:08.04 is 60 + 8.04, 68.03999999999999.
  const typed = (minutes: number, seconds: number) => minutes * 60 + seconds
  const snappedEnd = (endSeconds: number, atEnd: FrameSpan) =>
    snapKeptRangeToFrames({ startSeconds: 0, endSeconds }, null, atEnd).endSeconds
  const snappedStart = (startSeconds: number, atStart: FrameSpan) =>
    snapKeptRangeToFrames({ startSeconds, endSeconds: 200 }, atStart, null).startSeconds
  /** 50 fps: the frame from 100.02 s. */
  const FRAME: FrameSpan = { timestampSeconds: 100.02, durationSeconds: 0.02 }

  it('has the hairs these cases are about', () => {
    expect(typed(1, 40.02)).toBeGreaterThan(100.02)
    expect(typed(1, 8.04)).toBeLessThan(68.04)
    expect(typed(1, 7.067)).toBeGreaterThan(67.067)
    expect(typed(1, 39.099)).toBeLessThan(99.099)
  })

  it('ends before the frame that starts at the typed end, as the same end in seconds does', () => {
    expect(snappedEnd(100.02, FRAME)).toBe(100.02)
    expect(snappedEnd(typed(1, 40.02), FRAME)).toBe(100.02)
  })

  // The end is exclusive, so a frame is kept when it starts before it. `at` is
  // the frame the lookup finds there, `end` where the keep must end.
  it.each<[string, { typedEnd: number; at: FrameSpan; end: number }]>([
    ['a hair under a frame’s start leaves that frame out', { typedEnd: typed(1, 8.04), at: { timestampSeconds: 68.04, durationSeconds: 0.04 }, end: 68.04 }],
    ['a hair over a frame’s end is that end, the next frame’s start', { typedEnd: typed(1, 40.02), at: FRAME, end: 100.02 }],
    ['a hair under the last frame’s end keeps it whole', { typedEnd: typed(1, 8.04), at: { timestampSeconds: 68, durationSeconds: 68.04 - 68 }, end: 68 + (68.04 - 68) }],
    ['a hair over the last frame’s end stays there', { typedEnd: typed(1, 40.02), at: { timestampSeconds: 100, durationSeconds: 100.02 - 100 }, end: typed(1, 40.02) }],
    ['exactly at a frame’s end stays there', { typedEnd: 100.04, at: { timestampSeconds: 100.04, durationSeconds: 0.02 }, end: 100.04 }],
    ['off the frames’ grid, on a frame’s start', { typedEnd: typed(1, 40.02), at: { timestampSeconds: 100.02, durationSeconds: 0.0373 }, end: 100.02 }],
    ['off the frames’ grid, inside a frame', { typedEnd: typed(1, 40.02), at: { timestampSeconds: 100.013, durationSeconds: 0.0373 }, end: 100.013 + 0.0373 }],
    ['29.97 fps, a hair over the start of frame 2,010', { typedEnd: typed(1, 7.067), at: { timestampSeconds: (2010 * 1001) / 30000, durationSeconds: 1001 / 30000 }, end: 67.067 }],
    ['29.97 fps, a hair under the start of frame 2,970', { typedEnd: typed(1, 39.099), at: { timestampSeconds: (2970 * 1001) / 30000, durationSeconds: 1001 / 30000 }, end: 99.099 }],
    ['29.97 fps, inside a frame', { typedEnd: typed(1, 7.07), at: { timestampSeconds: (2010 * 1001) / 30000, durationSeconds: 1001 / 30000 }, end: (2010 * 1001) / 30000 + 1001 / 30000 }],
  ])('an end %s', (_, { typedEnd, at, end }) => {
    expect(snappedEnd(typedEnd, at)).toBe(end)
  })

  // A start a hair before a frame would have the frame before it read too.
  it.each<[string, { typedStart: number; at: FrameSpan; start: number }]>([
    ['a hair over a frame’s start is that start', { typedStart: typed(1, 40.02), at: FRAME, start: 100.02 }],
    ['a hair under a frame’s start is that start', { typedStart: typed(1, 8.04), at: { timestampSeconds: 68.04, durationSeconds: 0.04 }, start: 68.04 }],
    ['exactly at a frame’s start stays there', { typedStart: 100.02, at: FRAME, start: 100.02 }],
    ['inside a frame goes back to its start', { typedStart: typed(1, 40.03), at: FRAME, start: 100.02 }],
    ['29.97 fps, a hair over the start of frame 2,010', { typedStart: typed(1, 7.067), at: { timestampSeconds: (2010 * 1001) / 30000, durationSeconds: 1001 / 30000 }, start: 67.067 }],
    ['29.97 fps, a hair under the start of frame 2,970', { typedStart: typed(1, 39.099), at: { timestampSeconds: (2970 * 1001) / 30000, durationSeconds: 1001 / 30000 }, start: 99.099 }],
  ])('a start %s', (_, { typedStart, at, start }) => {
    expect(snappedStart(typedStart, at)).toBe(start)
  })

  it('reads every hundredth of a second in ten hours as the frame that starts there', () => {
    for (let minute = 1; minute < 10 * 60; minute++) {
      for (let hundredths = 0; hundredths < 60 * 100; hundredths++) {
        const sum = typed(minute, Number((hundredths / 100).toFixed(2)))
        const frameStart = (minute * 60 * 100 + hundredths) / 100
        if (sum === frameStart) continue
        const at = { timestampSeconds: frameStart, durationSeconds: 0.01 }
        expect(snapKeptRangeToFrames({ startSeconds: sum, endSeconds: sum }, at, at)).toEqual({
          startSeconds: frameStart,
          endSeconds: frameStart,
        })
      }
    }
  })

  it('keeps the frame a typed end truly cuts inside, however near its start (Codex)', () => {
    // A timescale of 25,000,001: the frame starts 0.8 ns before 3.02 s.
    const at = { timestampSeconds: 75_500_003 / 25_000_001, durationSeconds: 500_000 / 25_000_001 }
    expect(3.02 - at.timestampSeconds).toBeLessThan(TIME_ROUNDING_SECONDS)
    const end = snappedEnd(3.02, at)
    expect(end).toBe(at.timestampSeconds + at.durationSeconds)
    expect(end).toBeCloseTo(3.04, 6)
    // And a tick apart at a picture's usual finest clock, a millionth of a second.
    expect(snappedEnd(100.02, { timestampSeconds: 100.019999, durationSeconds: 0.02 })).toBeCloseTo(100.039999, 9)
  })

  it('leaves a cut typed in seconds alone hours in, where a frame starts three units of the last place away (Codex)', () => {
    // A clock of 2,000,000,001 a second, near the finest a file can name.
    const clock = 2_000_000_001
    const frame = (index: number): FrameSpan => ({
      timestampSeconds: (60_014_400 + (index - 1) * 40_000_000) / clock,
      durationSeconds: 40_000_000 / clock,
    })
    const last = frame(720_000)
    expect(14400.01 - last.timestampSeconds).toBeGreaterThan(0)
    expect(14400.01 - last.timestampSeconds).toBeLessThan(2 * Number.EPSILON * 14400.01)
    expect(snappedEnd(14400.01, last)).toBe(last.timestampSeconds + last.durationSeconds)
    // The same at a start: the frame before is the one showing, and is kept.
    const next = frame(719_999)
    expect(next.timestampSeconds).toBeGreaterThan(14399.99)
    const range = { startSeconds: 14399.99, endSeconds: 14410 }
    expect(snapKeptRangeToFrames(range, next, null).startSeconds).toBe(14399.99)
    expect(snapKeptRangeToFrames(range, frame(719_998), null).startSeconds).toBe(frame(719_998).timestampSeconds)
  })

  it('leaves a cut set from the keyboard alone, a unit of the last place inside a frame (Codex)', () => {
    // A hundredth of a video of 18,000.0000000005 s, added to 4:40:00 and taken from 4:46:00.
    const page = 18000.0000000005 / 100
    const at: FrameSpan = { timestampSeconds: 16980, durationSeconds: 0.02 }
    expect(16800 + page).toBeGreaterThan(16980)
    expect(snappedEnd(16800 + page, at)).toBe(16980.02)
    const start = 17160 - page
    expect(start).toBeLessThan(16980)
    expect(snapKeptRangeToFrames({ startSeconds: start, endSeconds: 17000 }, at, null).startSeconds).toBe(start)
  })

  it('cuts the sound where the picture ends, so both keep the same moment', () => {
    // Sound from 99.63 s: 390 ms of it kept, as with an end typed 100.02, not 410 ms.
    const range = snapKeptRangeToFrames({ startSeconds: 0, endSeconds: typed(1, 40.02) }, null, FRAME)
    const sound = clipAudioBlock([new Float32Array(RATE)], 99.63, RATE, range)
    expect(sound?.planar[0]).toHaveLength(0.39 * RATE)
    expect(keptDurationSeconds(range, 120)).toBe(100.02)
    expect(keptAudioAnchorSeconds(range, 99.63)).toBe(99.63)
  })
})

describe('keptAudioAnchorSeconds', () => {
  const range = { startSeconds: 7, endSeconds: 30 }

  it('anchors a track already running at the cut to the cut', () => {
    expect(keptAudioAnchorSeconds(range, 0)).toBe(7)
  })

  it('anchors a track that starts after the cut to its own start, so it is not padded twice', () => {
    expect(keptAudioAnchorSeconds(range, 8)).toBe(8)
  })

  it('is nothing without a range, keeping the untrimmed rule', () => {
    expect(keptAudioAnchorSeconds(null, 0)).toBeNull()
  })

  it('falls back to the cut when the track start is unknown', () => {
    expect(keptAudioAnchorSeconds(range, null)).toBe(7)
    expect(keptAudioAnchorSeconds(range, Number.NaN)).toBe(7)
  })
})
