/**
 * What the codec probe does with its settings, on a stand-in encoder that
 * turns the sound down by a known amount. What a real codec costs is measured
 * in a browser.
 */

import type { AudioEncodingConfig } from 'mediabunny'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { CodecProbe } from './codec-probe'
import { encoder } from './test-helpers/fake-encoder'

vi.mock('mediabunny', async (original) => ({
  ...(await original<object>()),
  ...(await import('./test-helpers/fake-encoder')).fakes,
}))

const RATE = 48_000
const CONFIG: AudioEncodingConfig = { codec: 'aac', bitrate: 90_000 }
/** These tests' own numbers, no tool's. */
const SETTINGS = {
  windowSeconds: 1,
  maximumWindows: 3,
  plausibleCostLu: { minimum: -0.5, maximum: 2 },
}

/** Two seconds of a steady tone in blocks, through a whole probe. */
async function probeTone(changeDb: number, seconds = 2) {
  const gain = 10 ** (changeDb / 20)
  encoder.change = (channels) => channels.map((plane) => plane.map((value) => value * gain))
  const totalFrames = seconds * RATE
  const probe = await CodecProbe.open({
    config: CONFIG,
    sampleRate: RATE,
    channelCount: 1,
    totalFrames,
    clippingDbtp: -0.5,
    settings: SETTINGS,
  })
  if (!probe) return 'not opened'
  for (let from = 0; from < totalFrames; from += 1_000) {
    const length = Math.min(1_000, totalFrames - from)
    await probe.add([
      Float32Array.from(
        { length },
        (_, n) => 0.2 * Math.sin((2 * Math.PI * 1_000 * (from + n)) / RATE),
      ),
    ])
  }
  return probe.finish()
}

beforeEach(() => encoder.reset())

describe('CodecProbe', () => {
  it('reports what the encode took from the loudness and the peak', async () => {
    const cost = await probeTone(-1)
    expect(cost).toMatchObject({ probedSeconds: 2 })
    if (cost === null || typeof cost === 'string') throw new Error('no figure')
    expect(cost.costLu).toBeCloseTo(1, 3)
    expect(cost.overshootDb).toBeCloseTo(-1, 3)
    expect(encoder.openSamples).toBe(0)
  })

  it('believes a cost inside the range the tool calls plausible, and no other', async () => {
    expect(await probeTone(-1.9)).toMatchObject({ probedSeconds: 2 })
    expect(await probeTone(-2.1)).toBeNull()
    expect(await probeTone(0.4)).toMatchObject({ probedSeconds: 2 })
    expect(await probeTone(0.6)).toBeNull()
  })

  it('encodes no more than its budget', async () => {
    expect(await probeTone(0, 10)).toMatchObject({ probedSeconds: 3 })
  })

  it('has no figure when the encoder will not start or stops part-way', async () => {
    encoder.failStart = new Error('refused')
    expect(await probeTone(0)).toBe('not opened')
    encoder.reset()
    encoder.failAdd = new Error('stopped')
    expect(await probeTone(0)).toBeNull()
    expect(encoder.cancelled).toBe(1)
  })
})
