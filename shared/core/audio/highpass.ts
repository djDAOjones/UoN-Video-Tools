/**
 * Spec section 5.2 step 2: a high-pass, at 60 Hz in the Finisher.
 *
 * Removes rumble, desk bumps and handling noise — the energy below speech that
 * costs bitrate and pushes the limiter around without ever being heard on a
 * laptop speaker.
 *
 * Second-order Butterworth (Q = 1/sqrt(2)): maximally flat in the passband, so
 * it takes out what is below the cutoff without colouring what is above it.
 *
 * The Finisher's (`finisher/src/audio/highpass.ts`, UVT-32): the section numbers are
 * its specification's, the VH IDs its record's.
 */

import { BiquadCascade, type BiquadCoefficients } from './biquad'

const BUTTERWORTH_Q = Math.SQRT1_2

/** The filter's coefficients for a cutoff of `frequency` Hz. */
export function designHighPass(sampleRate: number, frequency: number): BiquadCoefficients {
  const k = Math.tan((Math.PI * frequency) / sampleRate)
  const kSquared = k * k
  const a0 = 1 + k / BUTTERWORTH_Q + kSquared
  return {
    b0: 1 / a0,
    b1: -2 / a0,
    b2: 1 / a0,
    a1: (2 * (kSquared - 1)) / a0,
    a2: (1 - k / BUTTERWORTH_Q + kSquared) / a0,
  }
}

/** One independent filter per channel, since each carries its own state. */
export class HighPassFilter {
  private readonly channels: BiquadCascade[]

  /** @param frequency - The cutoff, in Hz: 3 dB down there. */
  constructor(sampleRate: number, channelCount: number, frequency: number) {
    const coefficients = [designHighPass(sampleRate, frequency)]
    this.channels = Array.from({ length: channelCount }, () => new BiquadCascade(coefficients))
  }

  /** Filters planar audio in place. */
  process(channels: readonly Float32Array[]): void {
    for (let ch = 0; ch < channels.length; ch++) {
      const data = channels[ch]!
      this.channels[ch]!.process(data, data)
    }
  }
}
