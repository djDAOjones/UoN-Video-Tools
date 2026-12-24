/**
 * The boundary fade, spec 4.4 and decision D3, and the sound's feed.
 *
 * A hard cut between a music sting and speech clicks. D3 chose a hard cut
 * with a short fade on each side rather than a crossfade or ducking, and these
 * pin what "hard cut with a fade" actually means at the sample level. The
 * picture's feed needs a decoder and a canvas, so a browser checks it.
 */

import { ALL_FORMATS, BufferSource, Input, type AudioSample } from 'mediabunny'
import { describe, expect, it } from 'vitest'

import { toPlanar } from './audio-frames'
import { applyBoundaryFade, feedClipAudio, type Clip } from './clips'
import { PCM_CHANNELS, pcmMp4 } from './test-helpers/pcm-mp4'

const SAMPLE_RATE = 48000
/** This test's own length, no tool's. */
const FADE_MS = 160
const FADE = FADE_MS / 1000

function flat(seconds: number): Float32Array[] {
  return [new Float32Array(Math.round(seconds * SAMPLE_RATE)).fill(1)]
}

const at = (channels: readonly Float32Array[], seconds: number) =>
  channels[0]![Math.round(seconds * SAMPLE_RATE)]!

describe('applyBoundaryFade', () => {
  it('ramps in from silence over the fade time', () => {
    const channels = flat(1)
    applyBoundaryFade(channels, {
      chunkStartSeconds: 0,
      segmentDurationSeconds: 1,
      sampleRate: SAMPLE_RATE,
      fadeIn: true,
      fadeOut: false,
      fadeMs: FADE_MS,
    })
    expect(at(channels, 0)).toBeCloseTo(0, 3)
    expect(at(channels, FADE / 2)).toBeCloseTo(0.5, 2)
    expect(at(channels, FADE)).toBeCloseTo(1, 3)
    expect(at(channels, 0.5)).toBeCloseTo(1, 6)
  })

  it('ramps out to silence at the end of the segment', () => {
    const channels = flat(1)
    applyBoundaryFade(channels, {
      chunkStartSeconds: 0,
      segmentDurationSeconds: 1,
      sampleRate: SAMPLE_RATE,
      fadeIn: false,
      fadeOut: true,
      fadeMs: FADE_MS,
    })
    expect(at(channels, 0)).toBeCloseTo(1, 6)
    expect(at(channels, 1 - FADE)).toBeCloseTo(1, 2)
    expect(at(channels, 1 - FADE / 2)).toBeCloseTo(0.5, 2)
    expect(channels[0]!.at(-1)!).toBeLessThan(0.01)
  })

  it('leaves a segment alone when neither side is a boundary', () => {
    // No clip on either side: nothing to smooth, so nothing is touched.
    const channels = flat(0.5)
    applyBoundaryFade(channels, {
      chunkStartSeconds: 0,
      segmentDurationSeconds: 0.5,
      sampleRate: SAMPLE_RATE,
      fadeIn: false,
      fadeOut: false,
      fadeMs: FADE_MS,
    })
    expect(Math.min(...channels[0]!)).toBe(1)
  })

  it('places the fade correctly when audio arrives in chunks', () => {
    // The real path feeds chunk by chunk, and the fade position depends on
    // where the chunk sits in the segment — not where it sits in the chunk.
    const whole = flat(1)
    applyBoundaryFade(whole, {
      chunkStartSeconds: 0,
      segmentDurationSeconds: 1,
      sampleRate: SAMPLE_RATE,
      fadeIn: true,
      fadeOut: true,
      fadeMs: FADE_MS,
    })

    const chunked = flat(1)
    const chunkFrames = 1024
    for (let offset = 0; offset < chunked[0]!.length; offset += chunkFrames) {
      const end = Math.min(offset + chunkFrames, chunked[0]!.length)
      applyBoundaryFade([chunked[0]!.subarray(offset, end)], {
        chunkStartSeconds: offset / SAMPLE_RATE,
        segmentDurationSeconds: 1,
        sampleRate: SAMPLE_RATE,
        fadeIn: true,
        fadeOut: true,
        fadeMs: FADE_MS,
      })
    }

    for (let i = 0; i < whole[0]!.length; i += 511) {
      expect(chunked[0]![i]!).toBeCloseTo(whole[0]![i]!, 6)
    }
  })

  it('never amplifies', () => {
    const channels = flat(1)
    applyBoundaryFade(channels, {
      chunkStartSeconds: 0,
      segmentDurationSeconds: 1,
      sampleRate: SAMPLE_RATE,
      fadeIn: true,
      fadeOut: true,
      fadeMs: FADE_MS,
    })
    expect(Math.max(...channels[0]!)).toBeLessThanOrEqual(1)
  })
})

describe('feedClipAudio', () => {
  const clip = async (): Promise<Clip> => ({
    input: new Input({
      formats: ALL_FORMATS,
      source: new BufferSource(await pcmMp4({ spans: [[0, 1]], level: () => 0.5 })),
    }),
    durationSeconds: 1,
  })
  const fades = { fadeIn: true, fadeOut: true, fadeMs: FADE_MS }

  it('places the clip at its offset and fades it for the time given', async () => {
    const times: number[] = []
    const heard: number[] = []
    await feedClipAudio(
      await clip(),
      (sample: AudioSample) => {
        times.push(sample.timestamp)
        heard.push(...toPlanar(sample, PCM_CHANNELS)[0]!)
        sample.close()
        return Promise.resolve()
      },
      7,
      fades,
      undefined,
    )
    expect(times[0]).toBe(7)
    expect(heard).toHaveLength(SAMPLE_RATE)
    const level = (seconds: number) => heard[Math.round(seconds * SAMPLE_RATE)]!
    expect(level(0)).toBe(0)
    expect(level(FADE / 2)).toBeCloseTo(0.25, 3)
    expect(level(0.5)).toBeCloseTo(0.5, 3)
    expect(level(1 - FADE / 2)).toBeCloseTo(0.25, 3)
  })

  it('sends nothing on once the job is cancelled', async () => {
    let sent = 0
    const emit = () => Promise.resolve(void sent++)
    await feedClipAudio(await clip(), emit, 0, fades, AbortSignal.abort())
    expect(sent).toBe(0)
  })
})
