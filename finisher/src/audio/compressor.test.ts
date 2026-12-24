import { describe, expect, it } from 'vitest'

import { Compressor } from '../../../shared/core/audio/compressor'
import { tone } from '../../../shared/core/audio/test/signals'
import { COMPRESSOR } from '../config/audio'

const SAMPLE_RATE = 48000

/** Steady-state RMS in dBFS, after the envelope has settled. */
function settledRmsDb(data: Float32Array): number {
  const from = Math.floor(data.length * 0.7)
  let sum = 0
  for (let i = from; i < data.length; i++) sum += data[i]! * data[i]!
  return 10 * Math.log10(sum / (data.length - from))
}

/** A sine's RMS sits 3.01 dB below its peak. */
function compressRms(inputRmsDbfs: number): number {
  const channels = tone({
    sampleRate: SAMPLE_RATE, seconds: 2, frequency: 500,
    peakDbfs: inputRmsDbfs + 3.0103, channelCount: 1,
  })
  new Compressor(SAMPLE_RATE, COMPRESSOR).process(channels)
  return settledRmsDb(channels[0]!)
}

describe('compressor', () => {
  it('leaves quiet material completely alone', () => {
    // Well below the -18 dBFS threshold and outside the knee.
    expect(compressRms(-30)).toBeCloseTo(-30, 1)
    expect(compressRms(-24)).toBeCloseTo(-24, 1)
  })

  it('applies 2:1 above the threshold', () => {
    // -6 dBFS RMS is 12 dB over; 2:1 should put it 6 dB over, so -12 dBFS.
    expect(compressRms(-6)).toBeCloseTo(-12, 0)
    // -12 dBFS is 6 dB over -> 3 dB over -> -15 dBFS.
    expect(compressRms(-12)).toBeCloseTo(-15, 0)
  })
})
