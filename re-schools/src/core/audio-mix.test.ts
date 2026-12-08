import { describe, expect, it } from 'vitest'

import { AudioMixer, gainFromDb, type MusicPlacement } from './audio-mix'

/** A run of sound, every sample the same value. */
const flat = (frames: number, value: number): Float32Array => new Float32Array(frames).fill(value)

describe('gainFromDb', () => {
  it('turns decibels into a multiplier', () => {
    expect(gainFromDb(0)).toBe(1)
    expect(gainFromDb(-20)).toBeCloseTo(0.1, 9)
  })
})

describe('AudioMixer', () => {
  it('places the recording in its window, silent before and after', () => {
    const mixer = new AudioMixer({ startFrame: 4, endFrame: 12, fadeInFrames: 0, fadeOutFrames: 0 }, [])
    mixer.pushSource(4, flat(8, 0.5), flat(8, -0.5))
    expect(mixer.sourceFilledTo).toBe(12)
    const block = mixer.render(0, 16)
    expect([...block.left]).toEqual([0, 0, 0, 0, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0, 0, 0, 0])
    expect(block.right[4]).toBe(-0.5)
  })

  it('drops an overlap, leaves a gap silent and cuts at the window', () => {
    const mixer = new AudioMixer({ startFrame: 0, endFrame: 10, fadeInFrames: 0, fadeOutFrames: 0 }, [])
    mixer.pushSource(-2, flat(4, 0.1), flat(4, 0.1))
    mixer.pushSource(1, flat(2, 0.2), flat(2, 0.2))
    mixer.pushSource(5, flat(20, 0.3), flat(20, 0.3))
    const block = mixer.render(0, 12)
    expect([...block.left].map((value) => Math.round(value * 10) / 10)).toEqual([0.1, 0.1, 0.2, 0, 0, 0.3, 0.3, 0.3, 0.3, 0.3, 0, 0])
  })

  it('fades the recording in and out', () => {
    const mixer = new AudioMixer({ startFrame: 0, endFrame: 8, fadeInFrames: 2, fadeOutFrames: 4 }, [])
    mixer.pushSource(0, flat(8, 1), flat(8, 1))
    expect([...mixer.render(0, 8).left]).toEqual([0, 0.5, 1, 1, 1, 0.75, 0.5, 0.25])
  })

  it('gives the same sound in one block or several', () => {
    const music: MusicPlacement = {
      left: flat(10, 0.5),
      right: flat(10, 0.25),
      startFrame: 2,
      gain: 0.5,
      fadeInFrames: 2,
      fadeOutStartFrame: 8,
      fadeOutFrames: 2,
    }
    const whole = new AudioMixer({ startFrame: 3, endFrame: 9, fadeInFrames: 1, fadeOutFrames: 2 }, [music])
    whole.pushSource(3, flat(6, 0.2), flat(6, 0.2))
    const pieces = new AudioMixer({ startFrame: 3, endFrame: 9, fadeInFrames: 1, fadeOutFrames: 2 }, [music])
    pieces.pushSource(3, flat(3, 0.2), flat(3, 0.2))
    const first = pieces.render(0, 5)
    pieces.pushSource(6, flat(3, 0.2), flat(3, 0.2))
    const second = pieces.render(5, 14)
    expect([...first.left, ...second.left]).toEqual([...whole.render(0, 14).left])
  })

  it('lays music with its gain and fades, silent once faded out', () => {
    const mixer = new AudioMixer(null, [
      { left: flat(10, 1), right: flat(10, 1), startFrame: 0, gain: 0.5, fadeInFrames: 2, fadeOutStartFrame: 4, fadeOutFrames: 2 },
    ])
    expect([...mixer.render(0, 8).left]).toEqual([0, 0.25, 0.5, 0.5, 0.5, 0.25, 0, 0])
  })
})
