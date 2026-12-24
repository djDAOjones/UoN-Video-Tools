/**
 * Sound taken out of a sample and put back is the same sound: both sides of a
 * join go through these two, and a difference would be heard as a click there.
 */

import { describe, expect, it } from 'vitest'

import { toPlanar, toSample } from './audio-frames'

const RATE = 48_000

describe('moving sound in and out of a sample', () => {
  it('gives back every channel, frame for frame, at its time', () => {
    const left = Float32Array.from({ length: 480 }, (_, i) => i / 480)
    const right = Float32Array.from({ length: 480 }, (_, i) => -i / 480)
    const sample = toSample([left, right], RATE, 1.5)
    expect(sample.timestamp).toBe(1.5)
    expect(sample.sampleRate).toBe(RATE)
    expect(toPlanar(sample, 2)).toEqual([left, right])
    sample.close()
  })

  it('takes only the channels asked for', () => {
    const sample = toSample([new Float32Array(4).fill(0.25), new Float32Array(4)], RATE, 0)
    expect(toPlanar(sample, 1)).toEqual([new Float32Array(4).fill(0.25)])
    sample.close()
  })
})
