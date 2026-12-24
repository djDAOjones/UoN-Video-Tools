/**
 * What a tool decides reaches the encoder's configuration unchanged.
 *
 * The codec string matters most (VH-72): the support check asks the browser
 * about one string, and Mediabunny left to itself derives another, whose
 * level ignores the frame rate. The string checked must be the one encoded.
 */

import { describe, expect, it } from 'vitest'

import { audioEncodingConfigFor, videoEncodingConfigFor } from './encoding'

const SHAPE = { width: 1280, height: 720, frameRate: 24, videoBitrateBps: 1_234_567 }
const SETTINGS = { fullCodecString: 'avc1.64001f', keyFrameIntervalSeconds: 5 }

describe('videoEncodingConfigFor', () => {
  it('encodes with the string the support check asked about', () => {
    expect(videoEncodingConfigFor(SHAPE, SETTINGS).fullCodecString).toBe('avc1.64001f')
    const other = { ...SETTINGS, fullCodecString: 'avc1.640034' }
    expect(videoEncodingConfigFor(SHAPE, other).fullCodecString).toBe('avc1.640034')
  })

  it('still asks Mediabunny for the abstract codec it expects', () => {
    // `fullCodecString` is an override, not a replacement: the docs require it
    // to match `codec`, and Mediabunny keys its muxing on the abstract name.
    expect(videoEncodingConfigFor(SHAPE, SETTINGS).codec).toBe('avc')
  })

  it('takes the bitrate, the keyframes and the picture from the tool', () => {
    expect(videoEncodingConfigFor(SHAPE, SETTINGS)).toMatchObject({
      bitrate: 1_234_567,
      keyFrameInterval: 5,
      transform: { width: 1280, height: 720, frameRate: 24 },
    })
  })

  it('lets a frame arrive at any size, and never rotates it twice', () => {
    // VH-26: every portrait phone video failed on the size guard, and a
    // rotation set here is added to the one the file already carries.
    const config = videoEncodingConfigFor(SHAPE, SETTINGS)
    expect(config.sizeChangeBehavior).toBe('passThrough')
    expect(config.transform).not.toHaveProperty('rotate')
  })

  it('never distorts unless asked to', () => {
    expect(videoEncodingConfigFor(SHAPE, SETTINGS).transform?.fit).toBe('contain')
    expect(videoEncodingConfigFor(SHAPE, SETTINGS, { fit: 'fill' }).transform?.fit).toBe('fill')
  })
})

describe('audioEncodingConfigFor', () => {
  const BITRATES = { audioBitrateMonoBps: 70_000, audioBitrateStereoBps: 110_000 }

  it.each([
    [0, 70_000],
    [1, 70_000],
    [2, 110_000],
    [6, 110_000],
  ])('gives %i channels %i bits a second', (channelCount, bitrate) => {
    expect(audioEncodingConfigFor(BITRATES, { channelCount, sampleRate: 44_100 })).toEqual({
      codec: 'aac',
      bitrate,
      transform: { sampleRate: 44_100 },
    })
  })
})
