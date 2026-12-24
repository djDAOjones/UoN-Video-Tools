/**
 * The facade must not change what the components measure — it only runs them
 * over the same traversal. If these ever diverge, one of the two is being fed
 * different audio, which is the bug worth catching here.
 */

import { describe, expect, it } from 'vitest'

import { feedInChunks, tone } from './test/signals'
import { CLIPPING_DBTP } from './test/settings'
import { AudioAnalyser } from './analyse'
import { LoudnessAnalyser } from './loudness'
import { TruePeakDetector } from './truepeak'

const SAMPLE_RATE = 48000

describe('AudioAnalyser', () => {
  const signal = tone({
    sampleRate: SAMPLE_RATE,
    seconds: 8,
    frequency: 997,
    peakDbfs: -12,
    channelCount: 2,
    fadeSeconds: 0.01,
  })

  it('agrees with the components run separately', () => {
    const combined = new AudioAnalyser({
      sampleRate: SAMPLE_RATE,
      channelCount: 2,
      clippingDbtp: CLIPPING_DBTP,
    })
    const loudness = new LoudnessAnalyser({ sampleRate: SAMPLE_RATE, channelCount: 2 })
    const truePeak = new TruePeakDetector(2, CLIPPING_DBTP)

    feedInChunks(signal, 1024, combined)
    feedInChunks(signal, 1024, loudness)
    feedInChunks(signal, 1024, truePeak)

    const report = combined.finish()
    truePeak.finish()
    expect(report.integratedLufs).toBe(loudness.finish().integratedLufs)
    expect(report.truePeakDbtp).toBe(truePeak.peakDbtp)
  })

  it('carries the stream shape into the report', () => {
    const analyser = new AudioAnalyser({
      sampleRate: SAMPLE_RATE,
      channelCount: 2,
      clippingDbtp: CLIPPING_DBTP,
    })
    feedInChunks(signal, 1024, analyser)
    const report = analyser.finish()

    expect(report.sampleRate).toBe(SAMPLE_RATE)
    expect(report.channelCount).toBe(2)
    expect(report.durationSeconds).toBeCloseTo(8, 6)
    // True peak is measured unweighted, so a -12 dBFS tone reads about -12.
    expect(report.truePeakDbtp).toBeCloseTo(-12, 1)
    // Loudness is K-weighted and stereo-summed, so it tracks the peak level.
    expect(report.integratedLufs).toBeCloseTo(-12, 1)
  })

  it('counts clipping against the level it was given', () => {
    const clippedAt = (clippingDbtp: number): number => {
      const analyser = new AudioAnalyser({ sampleRate: SAMPLE_RATE, channelCount: 2, clippingDbtp })
      feedInChunks(signal, 1024, analyser)
      return analyser.finish().clippedSampleCount
    }
    // The tone peaks at -12 dBFS.
    expect(clippedAt(-11)).toBe(0)
    expect(clippedAt(-13)).toBeGreaterThan(0)
  })
})
