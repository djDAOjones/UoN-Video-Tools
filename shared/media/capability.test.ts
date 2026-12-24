/**
 * What the browser is asked, and what its silence means: a browser that
 * cannot answer is one that cannot do it, except about free storage.
 */

import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  canEncodeAudio,
  checkEncodeSupport,
  checkStorage,
  hasOpfs,
  hasWebCodecs,
  inspectCapabilities,
} from './capability'

const AUDIO: AudioEncoderConfig = {
  codec: 'mp4a.40.2',
  sampleRate: 48_000,
  numberOfChannels: 2,
  bitrate: 100_000,
}
const VIDEO: VideoEncoderConfig = { codec: 'avc1.64001f', width: 1280, height: 720 }

/** An encoder class whose support check answers as told. */
const encoderSaying = (answer: () => Promise<unknown>) => ({ isConfigSupported: answer })

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('canEncodeAudio', () => {
  it.each([
    ['supported', () => Promise.resolve({ supported: true }), true],
    ['refused', () => Promise.resolve({ supported: false }), false],
    ['an answer that says nothing', () => Promise.resolve({}), false],
    ['a check that throws', () => Promise.reject(new Error('bad config')), false],
  ])('%s', async (_name, answer, expected) => {
    vi.stubGlobal('AudioEncoder', encoderSaying(answer))
    expect(await canEncodeAudio(AUDIO)).toBe(expected)
  })

  it('is false where there is no encoder to ask', async () => {
    vi.stubGlobal('AudioEncoder', undefined)
    expect(await canEncodeAudio(AUDIO)).toBe(false)
  })
})

describe('checkEncodeSupport', () => {
  it.each([
    ['prefer-hardware', true],
    ['no-preference', false],
    [undefined, null],
  ])('reads hardware "%s" as %s', async (hardwareAcceleration, expected) => {
    vi.stubGlobal(
      'VideoEncoder',
      encoderSaying(() => Promise.resolve({ supported: true, config: { hardwareAcceleration } })),
    )
    const support = await checkEncodeSupport(VIDEO)
    expect(support).toEqual({ supported: true, config: VIDEO, hardwareAccelerated: expected })
    // The configuration asked about, not a copy the browser tidied.
    expect(support.config).toBe(VIDEO)
  })

  it('takes a throw, or no encoder, as a no', async () => {
    const no = { supported: false, config: VIDEO, hardwareAccelerated: null }
    vi.stubGlobal(
      'VideoEncoder',
      encoderSaying(() => Promise.reject(new TypeError('odd size'))),
    )
    expect(await checkEncodeSupport(VIDEO)).toEqual(no)
    vi.stubGlobal('VideoEncoder', undefined)
    expect(await checkEncodeSupport(VIDEO)).toEqual(no)
  })
})

describe('checkStorage', () => {
  const estimating = (estimate: () => Promise<StorageEstimate>) =>
    vi.stubGlobal('navigator', { storage: { estimate } })

  it('reports what is left, never less than nothing', async () => {
    estimating(() => Promise.resolve({ quota: 100, usage: 30 }))
    expect(await checkStorage()).toEqual({ availableBytes: 70, quotaBytes: 100, usageBytes: 30 })
    estimating(() => Promise.resolve({ quota: 100, usage: 130 }))
    expect((await checkStorage()).availableBytes).toBe(0)
  })

  it('says it does not know rather than guessing', async () => {
    const unknown = { availableBytes: null, quotaBytes: null, usageBytes: null }
    estimating(() => Promise.resolve({ usage: 30 }))
    expect(await checkStorage()).toEqual({ ...unknown, usageBytes: 30 })
    estimating(() => Promise.reject(new Error('blocked')))
    expect(await checkStorage()).toEqual(unknown)
    vi.stubGlobal('navigator', {})
    expect(await checkStorage()).toEqual(unknown)
  })
})

describe('what the browser has', () => {
  it('needs all four codec classes', () => {
    const names = ['VideoEncoder', 'VideoDecoder', 'AudioEncoder', 'AudioDecoder']
    for (const name of names) vi.stubGlobal(name, class {})
    expect(hasWebCodecs()).toBe(true)
    for (const name of names) {
      vi.stubGlobal(name, undefined)
      expect(hasWebCodecs()).toBe(false)
      vi.stubGlobal(name, class {})
    }
  })

  it('reports the device class it was given, since a worker cannot tell', async () => {
    vi.stubGlobal('navigator', { hardwareConcurrency: 4, storage: { getDirectory: () => null } })
    vi.stubGlobal('isSecureContext', true)
    expect(hasOpfs()).toBe(true)
    expect(await inspectCapabilities('mobile')).toMatchObject({
      deviceClass: 'mobile',
      hasOpfs: true,
      isSecureContext: true,
      hardwareConcurrency: 4,
    })
  })
})
