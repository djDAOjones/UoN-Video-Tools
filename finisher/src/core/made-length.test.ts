/**
 * The one sum behind the running time a card prints and the length made
 * (VH-270), on its own. That it says what a finished file holds is proved in
 * `../adapters/made-length.test.ts`, by counting the file's frames.
 */

import { describe, expect, it } from 'vitest'

import {
  cardFrameSeconds,
  contentOriginSeconds,
  madeLengthSeconds,
  pictureLengthSeconds,
  placedSeconds,
  soundLengthSeconds,
} from './made-length'
import { titleCardSpan } from './title-card-job'

/** The delay of an encoder that starts with 2,048 samples of nothing. */
const DELAY_SECONDS = 2048 / 48_000

/** The picture's length after a title card at `rate`, its last frame as given and the content from `originSeconds`. */
function afterCard(
  last: readonly [timestampSeconds: number, durationSeconds: number],
  rate: number,
  { originSeconds = 0, delaySeconds = 0 } = {},
): number {
  const card = titleCardSpan(rate)
  return pictureLengthSeconds(
    { timestampSeconds: last[0], durationSeconds: last[1] },
    { originSeconds, contentOffsetSeconds: card.durationSeconds, videoDelaySeconds: delaySeconds },
    rate,
    cardFrameSeconds(card.frames - 1, rate, 0, delaySeconds),
  )
}

describe('how long the picture runs', () => {
  it.each([
    ['a length cut to whole microseconds', [3.7800001, 0.0199999], 50, 0.3, 175],
    ['a last frame long past its place', [3.44, 0.059998], 25, 0, 87],
    ['a last frame a tick short of the next', [3.4666667, 0.033333], 30, 0, 105],
    ['a source faster than the file', [208 / 60, 0.016667], 30, 0, 105],
    ['a source slower than the file, its last frame held', [3, 0.21], 25, 0, 80],
    ['a first frame before zero', [3.44, 0.04], 25, -0.04, 88],
  ] as const)('counts whole frames: %s', (_, last, rate, originSeconds, frames) => {
    expect(afterCard(last, rate, { originSeconds })).toBe(frames / rate)
    // The sound's delay moves every frame alike, so it adds none.
    expect(afterCard(last, rate, { originSeconds, delaySeconds: DELAY_SECONDS })).toBe(frames / rate)
  })

  it('counts from where the content starts with no card before it', () => {
    const placement = { originSeconds: 1, contentOffsetSeconds: 0, videoDelaySeconds: 0 }
    expect(pictureLengthSeconds({ timestampSeconds: 3.96, durationSeconds: 0.04 }, placement, 25, null)).toBe(3)
  })

  it('is whole at every half-second keep of a video with sound, at every rate, from every frame of 20 s', () => {
    const wrong: string[] = []
    for (const rate of [24, 25, 30, 50, 60]) {
      for (let first = 0; first < 20 * rate; first++) {
        for (let half = 3; first + (half * rate) / 2 <= 20 * rate; half++) {
          const frames = Math.round((half * rate) / 2)
          const made = afterCard([(first + frames - 1) / rate, 1 / rate], rate, {
            originSeconds: first / rate,
            delaySeconds: DELAY_SECONDS,
          })
          if (made !== frames / rate) wrong.push(`${first}, ${frames} frames at ${rate}: ${made}`)
        }
      }
    }
    expect(wrong).toEqual([])
  })

  it('holds a last frame from before the content at its start, for its own length', () => {
    expect(afterCard([4.98, 0.04], 25, { originSeconds: 5 })).toBe(1 / 25)
    expect(afterCard([2.96, 0.04], 25, { originSeconds: 5 })).toBe(1 / 25)
    expect(afterCard([3, 4], 25, { originSeconds: 8 })).toBe(4)
  })
})

describe('where the picture is placed from', () => {
  it('takes a first frame before the shared origin, and never with a trim', () => {
    expect(contentOriginSeconds(0, false, -0.04)).toBe(-0.04)
    expect(contentOriginSeconds(1, false, 1.5)).toBe(1)
    expect(contentOriginSeconds(2, true, 1.98)).toBe(2)
  })

  it('puts a frame that began before the cut at the content’s start', () => {
    const placement = { originSeconds: 2, contentOffsetSeconds: 5, videoDelaySeconds: 0.04 }
    expect(placedSeconds(1.98, placement)).toBe(5.04)
    expect(placedSeconds(3, placement)).toBe(6.04)
  })
})

describe('the length made', () => {
  /** Sound at 48 kHz after a card of five seconds. */
  const sound = (offsetSeconds: number, samples: number): number =>
    soundLengthSeconds({ samples, sampleRate: 48_000 }, offsetSeconds, 5, 48_000)

  it('is the longer of the picture and the sound, from where the content starts', () => {
    expect(madeLengthSeconds(3.2, sound(0, 168_960))).toBe(3.52)
    expect(madeLengthSeconds(3.2, sound(0.5, 144_000))).toBe(3.5)
    expect(madeLengthSeconds(6, sound(0, 144_000))).toBe(6)
  })

  it('counts the sound in samples, so that 0.2 s and 3.3 s are 3.5 s', () => {
    expect(sound(10.2 - 10, 158_400)).toBe(3.5)
  })

  it('ends the sound on the file’s next whole sample, as the resampler does', () => {
    expect(sound(0.25 - 0.000015, 156_000)).toBe(3.5)
  })

  it('is the one there is', () => {
    expect(madeLengthSeconds(3.4, null)).toBe(3.4)
    expect(madeLengthSeconds(null, 3)).toBe(3)
  })

  it('is nothing with neither, and no length where one is not finite', () => {
    expect(madeLengthSeconds(null, null)).toBe(0)
    expect(madeLengthSeconds(Number.POSITIVE_INFINITY, 7)).toBeNull()
    expect(madeLengthSeconds(Number.NaN, null)).toBeNull()
  })
})
