import { describe, expect, it } from 'vitest'

import { parseWav, resample } from './wav'

/** A 16-bit PCM WAV of the given frames, with a JUNK chunk before the format as the supplied stings have. */
function wav(channels: number, sampleRate: number, frames: readonly (readonly number[])[]): ArrayBuffer {
  const dataBytes = frames.length * channels * 2
  const junkBytes = 6
  const buffer = new ArrayBuffer(12 + 8 + junkBytes + 8 + 16 + 8 + dataBytes)
  const view = new DataView(buffer)
  const write = (offset: number, text: string): void => {
    for (let index = 0; index < text.length; index += 1) view.setUint8(offset + index, text.charCodeAt(index))
  }
  write(0, 'RIFF')
  view.setUint32(4, buffer.byteLength - 8, true)
  write(8, 'WAVE')
  write(12, 'JUNK')
  view.setUint32(16, junkBytes, true)
  let at = 20 + junkBytes
  write(at, 'fmt ')
  view.setUint32(at + 4, 16, true)
  view.setUint16(at + 8, 1, true)
  view.setUint16(at + 10, channels, true)
  view.setUint32(at + 12, sampleRate, true)
  view.setUint32(at + 16, sampleRate * channels * 2, true)
  view.setUint16(at + 20, channels * 2, true)
  view.setUint16(at + 22, 16, true)
  at += 24
  write(at, 'data')
  view.setUint32(at + 4, dataBytes, true)
  at += 8
  for (const frame of frames) {
    for (const sample of frame) {
      view.setInt16(at, sample, true)
      at += 2
    }
  }
  return buffer
}

describe('parseWav', () => {
  it('reads stereo past a chunk it does not know', () => {
    const sound = parseWav(wav(2, 48000, [[16384, -16384], [32767, -32768]]))
    expect(sound.sampleRate).toBe(48000)
    expect([...sound.left]).toEqual([0.5, 32767 / 32768])
    expect([...sound.right]).toEqual([-0.5, -1])
  })

  it('gives a mono file to both sides', () => {
    const sound = parseWav(wav(1, 44100, [[8192], [0]]))
    expect([...sound.left]).toEqual([0.25, 0])
    expect([...sound.right]).toEqual([0.25, 0])
  })

  it('refuses what is not a WAV file', () => {
    expect(() => parseWav(new ArrayBuffer(4))).toThrow('not a WAV file')
  })
})

describe('resample', () => {
  it('keeps a sound at its own rate as it is', () => {
    const sound = parseWav(wav(1, 48000, [[100], [200]]))
    expect(resample(sound, 48000)).toBe(sound)
  })

  it('halves the frames at half the rate', () => {
    const sound = { sampleRate: 48000, left: Float32Array.from([0, 0.25, 0.5, 0.75]), right: Float32Array.from([0, 0, 0, 0]) }
    const half = resample(sound, 24000)
    expect(half.sampleRate).toBe(24000)
    expect([...half.left]).toEqual([0, 0.5])
  })
})
