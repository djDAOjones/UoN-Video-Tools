/**
 * Measuring the encoder's delay, with a stand-in that delays by a known
 * amount. What a real encoder does is measured in a browser.
 */

import type { AudioEncodingConfig } from 'mediabunny'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { measureEncoderDelay, type EncoderDelayProbe } from './encoder-delay'
import { encoder } from './test-helpers/fake-encoder'

vi.mock('mediabunny', async (original) => ({
  ...(await original<object>()),
  ...(await import('./test-helpers/fake-encoder')).fakes,
}))

/** These tests' own probe, no tool's. */
const PROBE: EncoderDelayProbe = {
  sampleRate: 8_000,
  seconds: 0.25,
  impulseAtSeconds: 0.1,
  impulseSeconds: 0.01,
  impulseLevel: 0.8,
  foundAbove: 0.3,
}

/** Each test's own bitrate, since an answer is remembered per configuration. */
let bitrate = 1_000
const config = (): AudioEncodingConfig => ({ codec: 'aac', bitrate: bitrate++ })

/** Moves the sound `frames` later, as an encoder's priming does. */
const delayBy = (frames: number) => (channels: Float32Array[]) =>
  channels.map((plane) => {
    const out = new Float32Array(plane.length + frames)
    out.set(plane, frames)
    return out
  })

beforeEach(() => {
  encoder.reset()
  encoder.sampleRate = PROBE.sampleRate
})

describe('measureEncoderDelay', () => {
  it('reports how far the impulse moved', async () => {
    encoder.change = delayBy(352)
    expect(await measureEncoderDelay(config(), PROBE)).toBeCloseTo(352 / 8_000, 12)
    expect(encoder.openSamples).toBe(0)
  })

  it('reports no delay as zero, which is not the same as unmeasured', async () => {
    expect(await measureEncoderDelay(config(), PROBE)).toBe(0)
  })

  it('reports unmeasured when the impulse never comes back', async () => {
    encoder.change = (channels) => channels.map((plane) => new Float32Array(plane.length))
    expect(await measureEncoderDelay(config(), PROBE)).toBeNull()
  })

  it('reports unmeasured when the encoder cannot start', async () => {
    encoder.failStart = new Error('no such codec')
    expect(await measureEncoderDelay(config(), PROBE)).toBeNull()
  })

  it('encodes what the probe describes', async () => {
    await measureEncoderDelay(config(), PROBE)
    const [left, right] = encoder.held[0]!
    expect(left).toHaveLength(2_000)
    expect(right).toEqual(left)
    const loud = [...left!].flatMap((value, frame) => (value === 0 ? [] : [frame]))
    expect(loud).toEqual(Array.from({ length: 80 }, (_, index) => 800 + index))
    expect(left![800]).toBeCloseTo(0.8, 6)
  })

  it('finds the impulse by the level the probe names', async () => {
    encoder.change = (channels) => channels.map((plane) => plane.map((value) => value / 4))
    expect(await measureEncoderDelay(config(), PROBE)).toBeNull()
    expect(await measureEncoderDelay(config(), { ...PROBE, foundAbove: 0.1 })).toBe(0)
  })

  it('measures one configuration once', async () => {
    const same = config()
    const answers = await Promise.all([
      measureEncoderDelay(same, PROBE),
      measureEncoderDelay({ ...same }, { ...PROBE }),
    ])
    expect(answers).toEqual([0, 0])
    expect(encoder.files).toBe(1)
  })

  it('never answers one probe with what another measured', async () => {
    const same = config()
    await measureEncoderDelay(same, PROBE)
    encoder.change = delayBy(80)
    encoder.sampleRate = 16_000
    const faster = { ...PROBE, sampleRate: 16_000 }
    expect(await measureEncoderDelay(same, faster)).toBeCloseTo(80 / 16_000, 12)
    expect(encoder.files).toBe(2)
  })

  it('counts time at the rate that came back, when the encoding changes the rate', async () => {
    const same = config()
    expect(await measureEncoderDelay(same, PROBE)).toBe(0)
    // Half the frames, at half the rate, and 200 of them late: 50 ms.
    encoder.sampleRate = 4_000
    encoder.change = (channels) =>
      delayBy(200)(channels.map((plane) => plane.filter((_value, index) => index % 2 === 0)))
    const halved = { ...same, transform: { sampleRate: 4_000 } }
    expect(await measureEncoderDelay(halved, PROBE)).toBeCloseTo(0.05, 12)
    expect(encoder.files).toBe(2)
  })
})
