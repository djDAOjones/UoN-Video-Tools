/**
 * The chain assembled: it is solved to its target, gives back every frame it
 * was given, leaves alone what needs nothing, and holds the ceiling it is told
 * to. A tool proves its own numbers on its own material, as the Finisher does
 * in its copy of this file.
 */

import { describe, expect, it, vi } from 'vitest'

import { feedInChunks, speechLike, tone, withTransients } from './test/signals'
import {
  CLIPPING_DBTP,
  COMPRESSOR,
  GAIN_SOLVE,
  HIGH_PASS_HZ,
  LIMITER,
  MACRO_LEVEL,
  TARGET_LUFS,
} from './test/settings'
import { AudioAnalyser } from './analyse'
import { AudioChain } from './chain'
import { solveChainGainDb } from './gain-solve'
import { buildGainEnvelope, type GainEnvelope } from './macrolevel'

// Real signal processing: seconds on a busy machine, in whichever tool's run.
vi.setConfig({ testTimeout: 30_000 })

const SAMPLE_RATE = 48000
/** The "consistent enough to leave alone" envelope, which does nothing. */
const NO_ENVELOPE: GainEnvelope = { gainDb: new Float64Array(0), stepSeconds: 1 }
const SETTINGS = { highPassHz: HIGH_PASS_HZ, compressor: COMPRESSOR, limiter: LIMITER }

function analyse(channels: readonly Float32Array[], sampleRate = SAMPLE_RATE) {
  const analyser = new AudioAnalyser({
    sampleRate,
    channelCount: channels.length,
    clippingDbtp: CLIPPING_DBTP,
  })
  feedInChunks(channels, 4096, analyser)
  return analyser.finish()
}

function runChain(
  source: readonly Float32Array[],
  gainDb: number | null,
  envelope = NO_ENVELOPE,
  sampleRate = SAMPLE_RATE,
  settings = SETTINGS,
) {
  const chain = new AudioChain({
    ...settings,
    sampleRate,
    channelCount: source.length,
    envelope,
    gainDb,
  })
  const parts: Float32Array[][] = []
  const total = source[0]!.length
  for (let offset = 0; offset < total; offset += 4096) {
    const end = Math.min(offset + 4096, total)
    parts.push(chain.process(source.map((c) => c.slice(offset, end))).map((c) => c.slice()))
  }
  parts.push(chain.flush().map((c) => c.slice()))

  return source.map((_unused, ch) => {
    const length = parts.reduce((sum, part) => sum + part[ch]!.length, 0)
    const out = new Float32Array(length)
    let at = 0
    for (const part of parts) {
      out.set(part[ch]!, at)
      at += part[ch]!.length
    }
    return out
  })
}

/** The passes a tool runs: measure, solve the gain, apply. */
async function normalise(source: readonly Float32Array[], sampleRate = SAMPLE_RATE) {
  const analysis = analyse(source, sampleRate)
  const envelope = buildGainEnvelope(analysis, MACRO_LEVEL)
  const measure = (gainDb: number | null): Promise<number> =>
    Promise.resolve(analyse(runChain(source, gainDb, envelope, sampleRate), sampleRate).integratedLufs)
  const solution = await solveChainGainDb(measure, TARGET_LUFS, GAIN_SOLVE)
  const output = runChain(source, solution.gainDb, envelope, sampleRate)
  return { analysis, envelope, measure, solution, result: analyse(output, sampleRate) }
}

describe('the chain solved to its target', () => {
  /**
   * VH-106. A 29-minute Teams recording — 16 kHz mono, −21.3 LUFS with peaks
   * at −1.9 dBTP and a transient on nearly every syllable — answered the last
   * +0.9 dB of gain with 0.03 LU: the limiter had most of the gain, three bare
   * corrections stopped at −16.9 LUFS, and the job was refused after the whole
   * encode. Dense transients at the recording's own sample rate reproduce the
   * shape: the bare-shortfall solver landed this fixture at −16.63.
   */
  it('lands on target where the limiter takes most of the gain (VH-106)', async () => {
    const rate = 16000
    const source = withTransients(
      speechLike({
        sampleRate: rate,
        seconds: 60,
        channelCount: 1,
        startPeakDbfs: -20,
        pauseSeconds: 1.5,
        pauseEverySeconds: 12,
      }),
      { sampleRate: rate, peakDbfs: -1, everySeconds: 0.25 },
    )
    const { measure, solution, result } = await normalise(source, rate)

    // The fixture must be the hard case: the first limited pass lands far
    // short, and the response to gain there is well under a LU per dB.
    expect(TARGET_LUFS - solution.unlimitedLufs).toBeGreaterThan(4)
    const firstPass = await measure(TARGET_LUFS - solution.unlimitedLufs)
    expect(TARGET_LUFS - firstPass).toBeGreaterThan(1)

    expect(solution.converged).toBe(true)
    expect(Math.abs(result.integratedLufs - TARGET_LUFS)).toBeLessThanOrEqual(
      GAIN_SOLVE.toleranceLu,
    )
    expect(result.truePeakDbtp).toBeLessThanOrEqual(LIMITER.ceilingDbtp + 0.01)
  })

  it('narrows a drifting recording without flattening it', async () => {
    const rate = 16000
    const source = speechLike({
      sampleRate: rate,
      seconds: 90,
      channelCount: 1,
      startPeakDbfs: -8,
      endPeakDbfs: -30,
      pauseSeconds: 2,
      pauseEverySeconds: 10,
    })
    const { analysis, envelope, solution, result } = await normalise(source, rate)
    expect(analysis.loudnessRangeLu).toBeGreaterThan(MACRO_LEVEL.applyAboveLraLu)
    expect(envelope.gainDb.length).toBeGreaterThan(0)
    // Narrower than the rest of the chain leaves it without the envelope.
    const unlevelled = analyse(runChain(source, solution.gainDb, NO_ENVELOPE, rate), rate)
    expect(result.loudnessRangeLu).toBeLessThan(unlevelled.loudnessRangeLu - 2)
    expect(result.loudnessRangeLu).toBeGreaterThan(3)
  })

  it('leaves material alone that is consistent and fits under the ceiling', async () => {
    const source = tone({
      sampleRate: SAMPLE_RATE,
      seconds: 8,
      frequency: 300,
      peakDbfs: -20,
      channelCount: 2,
      fadeSeconds: 0.05,
    })
    const { envelope, solution, result } = await normalise(source)
    expect(envelope.gainDb).toHaveLength(0)
    expect(result.integratedLufs).toBeCloseTo(TARGET_LUFS, 0)
    expect(Number.isFinite(solution.gainDb)).toBe(true)
  })
})

describe('the frames it gives back', () => {
  it('emits exactly as many as it was given, flush included (VH-20)', () => {
    // The limiter delays by its look-ahead and the chain drops that many frames
    // from the head, so the only way the count balances is if the tail comes
    // back out of `flush()`. The pipeline used to just stop, losing it — while
    // the ANALYSIS pass flushed, so loudness was measured over audio the output
    // did not contain.
    const frames = SAMPLE_RATE * 3
    const source = tone({
      sampleRate: SAMPLE_RATE,
      seconds: 3,
      frequency: 220,
      peakDbfs: -12,
      channelCount: 2,
    })
    const chain = new AudioChain({
      ...SETTINGS,
      sampleRate: SAMPLE_RATE,
      channelCount: 2,
      envelope: NO_ENVELOPE,
      gainDb: 0,
    })
    let emitted = 0
    for (let offset = 0; offset < frames; offset += 4096) {
      const end = Math.min(offset + 4096, frames)
      emitted += chain.process(source.map((c) => c.slice(offset, end)))[0]!.length
    }
    // Short by exactly the look-ahead until the tail is asked for.
    expect(emitted).toBe(frames - (LIMITER.lookAheadMs / 1000) * SAMPLE_RATE)
    emitted += chain.flush()[0]!.length
    expect(emitted).toBe(frames)
  })
})

describe('the settings it is given', () => {
  // Plosives enough, and gain enough, that the limiter has to work whatever
  // the ceiling.
  const source = withTransients(
    speechLike({ sampleRate: SAMPLE_RATE, seconds: 20, channelCount: 2, startPeakDbfs: -12 }),
    { sampleRate: SAMPLE_RATE, peakDbfs: -1, everySeconds: 3 },
  )
  const under = (settings: Partial<typeof SETTINGS>) =>
    analyse(runChain(source, 8, NO_ENVELOPE, SAMPLE_RATE, { ...SETTINGS, ...settings }))

  it('holds the ceiling, a job\'s lower one too, and barely quieter for it (VH-83)', () => {
    // More headroom takes a little off the loudest transients and leaves the
    // programme where it was.
    const standing = under({})
    const lowered = under({ limiter: { ...LIMITER, ceilingDbtp: -3.9 } })
    for (const [held, ceiling] of [[standing, LIMITER.ceilingDbtp], [lowered, -3.9]] as const) {
      expect(held.truePeakDbtp).toBeLessThanOrEqual(ceiling + 0.01)
      // And actually reaches it: otherwise this proves nothing about limiting.
      expect(held.truePeakDbtp).toBeGreaterThan(ceiling - 0.5)
    }
    expect(standing.integratedLufs).toBeGreaterThanOrEqual(lowered.integratedLufs)
    expect(standing.integratedLufs - lowered.integratedLufs).toBeLessThan(0.3)
  })

  it('passes the high-pass and the compressor theirs', () => {
    const standing = under({}).integratedLufs
    expect(under({ highPassHz: 2000 }).integratedLufs).toBeLessThan(standing - 3)
    const compressor = { ...COMPRESSOR, thresholdDbfs: -40, ratio: 8 }
    expect(under({ compressor }).integratedLufs).toBeLessThan(standing - 3)
  })
})
