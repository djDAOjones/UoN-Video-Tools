/**
 * The boundary fade, spec 4.4 and decision D3.
 *
 * A hard cut between a music sting and speech clicks. D3 chose a hard cut
 * with a short fade on each side rather than a crossfade or ducking, and these
 * pin what "hard cut with a fade" actually means at the sample level.
 */

import { describe, expect, it } from 'vitest'

import { applyBoundaryFade as fade } from '../../../shared/media/clips'
import { BOUNDARY_FADE_MS } from '../config/audio'

type FadeOptions = Omit<Parameters<typeof fade>[1], 'fadeMs'>
const applyBoundaryFade = (channels: Float32Array[], options: FadeOptions) =>
  fade(channels, { ...options, fadeMs: BOUNDARY_FADE_MS })

const SAMPLE_RATE = 48000
const FADE = 100 / 1000

function flat(seconds: number): Float32Array[] {
  return [new Float32Array(Math.round(seconds * SAMPLE_RATE)).fill(1)]
}

const at = (channels: readonly Float32Array[], seconds: number) =>
  channels[0]![Math.round(seconds * SAMPLE_RATE)]!

describe('applyBoundaryFade', () => {
  it('ramps in from silence over the fade time', () => {
    const channels = flat(1)
    applyBoundaryFade(channels, {
      chunkStartSeconds: 0, segmentDurationSeconds: 1, sampleRate: SAMPLE_RATE,
      fadeIn: true, fadeOut: false,
    })
    expect(at(channels, 0)).toBeCloseTo(0, 3)
    expect(at(channels, FADE / 2)).toBe(0.5)
    expect(at(channels, FADE)).toBeCloseTo(1, 3)
    expect(at(channels, 0.5)).toBeCloseTo(1, 6)
  })

  it('ramps out to silence at the end of the segment', () => {
    const channels = flat(1)
    applyBoundaryFade(channels, {
      chunkStartSeconds: 0, segmentDurationSeconds: 1, sampleRate: SAMPLE_RATE,
      fadeIn: false, fadeOut: true,
    })
    expect(at(channels, 0)).toBeCloseTo(1, 6)
    expect(at(channels, 1 - FADE)).toBeCloseTo(1, 2)
    expect(at(channels, 1 - FADE / 2)).toBeCloseTo(0.5, 2)
    expect(channels[0]!.at(-1)!).toBeLessThan(0.01)
  })
})
