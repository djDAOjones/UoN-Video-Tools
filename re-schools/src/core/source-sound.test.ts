import { describe, expect, it } from 'vitest'

import { AudioMixer } from './audio-mix'
import { mixSampleRate, sourceSoundProblem, sourceStartFrame } from './source-sound'

describe('mixSampleRate', () => {
  it('runs at the rate decoded, whatever the track declares', () => {
    // HE-AAC: the track declares 24 kHz and its sound is decoded at 48 kHz.
    expect(mixSampleRate(24_000, 48_000)).toBe(48_000)
    expect(mixSampleRate(48_000, 48_000)).toBe(48_000)
  })

  it('takes the declared rate where nothing was decoded, and the fallback where there is no sound', () => {
    expect(mixSampleRate(44_100, null)).toBe(44_100)
    expect(mixSampleRate(null, null)).toBe(48_000)
  })
})

describe('sourceSoundProblem', () => {
  it('takes mono and stereo at the mix’s rate', () => {
    expect(sourceSoundProblem(1, 48_000, 48_000)).toBeNull()
    expect(sourceSoundProblem(2, 44_100, 44_100)).toBeNull()
  })

  it('refuses surround sound, whose centre channel would be lost, and says what to do', () => {
    const problem = sourceSoundProblem(6, 48_000, 48_000)
    expect(problem).toContain('6 channels')
    expect(problem).toContain('stereo')
  })

  it('refuses a piece decoded at another rate than the mix runs at', () => {
    expect(sourceSoundProblem(2, 24_000, 48_000)).toContain('sample rate')
  })
})

describe('sourceStartFrame', () => {
  it('counts from the part kept, at the mix’s rate', () => {
    expect(sourceStartFrame(10, 10, 96_000, 48_000)).toBe(96_000)
    expect(sourceStartFrame(10.5, 10, 96_000, 48_000)).toBe(120_000)
    expect(sourceStartFrame(9.99, 10, 96_000, 48_000)).toBe(95_520)
  })

  it('keeps every sample of a track that declares 24 kHz and decodes at 48 kHz', () => {
    // The mix runs at the decoded rate, so two decoded blocks in a row meet exactly.
    const decodedRate = mixSampleRate(24_000, 48_000)
    const blockFrames = 2_048
    const mixer = new AudioMixer({ startFrame: 0, endFrame: 2 * blockFrames, fadeInFrames: 0, fadeOutFrames: 0 }, [])
    for (let block = 0; block < 2; block += 1) {
      const timestampSeconds = (block * blockFrames) / decodedRate
      expect(sourceSoundProblem(2, decodedRate, decodedRate)).toBeNull()
      const sound = new Float32Array(blockFrames).fill(block + 1)
      mixer.pushSource(sourceStartFrame(timestampSeconds, 0, 0, decodedRate), sound, sound)
    }
    expect(mixer.sourceFilledTo).toBe(2 * blockFrames)
    const mixed = mixer.render(0, 2 * blockFrames).left
    expect(mixed[blockFrames - 1]).toBe(1)
    expect(mixed[blockFrames]).toBe(2)
    expect(mixed[2 * blockFrames - 1]).toBe(2)
  })
})
