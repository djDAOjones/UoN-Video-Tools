/**
 * Which frames of picture pre-flight says the encode will be given (VH-270),
 * held against the ones Mediabunny's own ranged read gives, on files built
 * byte by byte.
 */

import { EncodedPacketSink, VideoSampleSink, type InputVideoTrack } from 'mediabunny'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import type { KeptRange } from '../../../shared/core/media/kept-range'
import { keptPicture } from './length-to-make'
import { openInput } from './source-file'
import { installCodecStandIns } from './test-helpers/codec-stand-ins'
import { framesAt, steady, timedMkv, timedMp4 } from './test-helpers/timed-video'

beforeAll(installCodecStandIns)

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

async function pictureOf(bytes: Uint8Array): Promise<InputVideoTrack> {
  const track = await openInput(new Blob([bytes.slice()])).getPrimaryVideoTrack()
  if (!track) throw new Error('no picture')
  return track
}

/** The last frame the encode's read yields. */
async function lastDecoded(track: InputVideoTrack, range: KeptRange | null) {
  const sink = new VideoSampleSink(track)
  let last: { timestampSeconds: number; durationSeconds: number } | null = null
  for await (const sample of range ? sink.samples(range.startSeconds, range.endSeconds) : sink.samples()) {
    last = { timestampSeconds: sample.timestamp, durationSeconds: sample.duration }
    sample.close()
  }
  return last
}

const kept = (startSeconds: number, endSeconds: number): KeptRange => ({ startSeconds, endSeconds })
const plain = () => timedMp4({ picture: { ticksPerSecond: 25_000, frames: steady(100, 1000) } })
const reordered = () => timedMp4({ picture: { ticksPerSecond: 25_000, frames: steady(100, 1000), reordered: true } })
const cutBy = (bytes: Uint8Array, frames: number) => bytes.subarray(0, bytes.length - 4 * frames)

describe('the last frame of picture kept', () => {
  it.each<[string, () => Uint8Array, KeptRange | null]>([
    ['a whole file', plain, null],
    ['a cut on a frame’s edge, which leaves that frame out', plain, kept(1, 2)],
    ['a cut a rounding past a frame’s edge', plain, kept(1, 2 + 1e-9)],
    ['a frame stored out of order', reordered, null],
    ['a cut among frames stored out of order', reordered, kept(0.4, 2.92)],
    ['a clock of ten million ticks', () => timedMp4({ picture: { ticksPerSecond: 10_000_000, frames: framesAt(30, 105, 10_000_000) } }), null],
    ['a file cut short', () => cutBy(plain(), 30), null],
    ['a file cut short, out of order', () => cutBy(reordered(), 31), null],
    ['a file cut short inside the part kept', () => cutBy(plain(), 30), kept(1, 3.6)],
    ['a file cut short after the part kept', () => cutBy(plain(), 30), kept(1, 2)],
    ['a part kept after the last frame', plain, kept(5, 6)],
    [
      'a start that rounds to before the cut, in laced Matroska frames',
      () =>
        timedMkv({
          ticksPerSecond: 1000,
          defaultFrameNanoseconds: 33_333_333,
          clusters: [[{ at: 0 }, { at: 33 }, { at: 67 }], [{ at: 100, laced: true }], [{ at: 167 }]],
        }),
      kept(0, 0.133333333),
    ],
    [
      'a file cut short whose last two frames are stored the other way about',
      () => cutBy(timedMp4({ picture: { ticksPerSecond: 25_000, frames: steady(100, 1000) }, lastTwoSwapped: true }), 1),
      null,
    ],
    [
      'a file cut short between its two boxes of data',
      () => cutBy(timedMp4({ picture: { ticksPerSecond: 25_000, frames: steady(100, 1000) }, firstBoxPieces: 85 }), 15 + 2),
      null,
    ],
    [
      'HEVC with a dropped frame just after the key frame, in the order shown',
      () => timedMp4({ picture: { ticksPerSecond: 1000, frames: steady(100, 40), leading: 'skipped', leadingInOrder: 1, editSeconds: 3.44 } }),
      kept(0, 3.52),
    ],
    [
      'HEVC with more frames dropped after the key frame than can be reordered',
      () => timedMp4({ picture: { ticksPerSecond: 1000, frames: steady(100, 40), leading: 'skipped', leadingInOrder: 20 } }),
      kept(0, 0.8),
    ],
    [
      'a file cut short in a frame past the cut that a kept one is stored after',
      () => cutBy(timedMp4({ picture: { ticksPerSecond: 25_000, frames: steady(89, 1000), reordered: true }, lastTwoSwapped: true }), 1),
      kept(1, 3.5),
    ],
    [
      'a file cut short in a frame stored fifteen places late',
      () => {
        const whole = timedMp4({ picture: { ticksPerSecond: 1000, frames: steady(125, 40) }, movedLater: { piece: 72, by: 15 } })
        return cutBy(whole, 125 - 87)
      },
      kept(0, 3.52),
    ],
    [
      'a file cut short in a frame stored sixteen places late',
      () => cutBy(timedMp4({ picture: { ticksPerSecond: 1000, frames: steady(88, 40) }, movedLater: { piece: 71, by: 16 } }), 1),
      null,
    ],
    [
      'one-frame Matroska clusters that overlap before the cut',
      () =>
        timedMkv({
          ticksPerSecond: 1000,
          defaultFrameNanoseconds: 40_000_000,
          clusters: [[...steady(86, 40), { at: 3450 }], [{ at: 3460 }], [{ at: 3485 }]],
        }),
      kept(0, 3.49),
    ],
    [
      'a frame on the cut that a step back by half a tick finds again',
      () => timedMp4({ picture: { ticksPerSecond: 1_000_000_000, frames: steady(100, 40_000_000), editSeconds: 300_000 } }),
      kept(300_000, 300_003),
    ],
  ])('is the one the encode is given: %s', async (_, bytes, range) => {
    const track = await pictureOf(bytes())
    const decoded = await lastDecoded(track, range)
    expect(decoded).not.toBeNull()
    expect((await keptPicture(track, range))?.last).toEqual(decoded)
  })

  it('starts on the first frame the encode is given, before zero where the file says so', async () => {
    const track = await pictureOf(
      timedMp4({ picture: { ticksPerSecond: 25_000, frames: steady(88, 1000), editSeconds: -0.04 } }),
    )
    expect((await keptPicture(track, null))?.first.timestampSeconds).toBe(-0.04)
  })

  it.each([
    ['decodable', 0],
    ['skipped', 0.04],
  ] as const)('starts where the decoder does when a %s frame is stored after the key frame', async (leading, seconds) => {
    const track = await pictureOf(timedMp4({ picture: { ticksPerSecond: 1000, frames: steady(88, 40), leading } }))
    expect((await keptPicture(track, null))?.first.timestampSeconds).toBe(seconds)
  })

  it('is none where the first true key frame starts at the cut', async () => {
    const track = await pictureOf(timedMp4({ picture: { ticksPerSecond: 1000, frames: steady(100, 40), onlyKey: 88 } }))
    const range = kept(0, 3.52)
    expect(await lastDecoded(track, range)).toBeNull()
    expect(await keptPicture(track, range)).toBeNull()
  })

  it.each([
    ['decodable', 3.48],
    ['skipped', null],
  ] as const)('keeps a %s frame stored after a key frame at the cut only as the decoder does', async (leading, seconds) => {
    const track = await pictureOf(
      timedMp4({ picture: { ticksPerSecond: 1000, frames: steady(88, 40), leading, editSeconds: 3.48 } }),
    )
    const range = kept(0, 3.52)
    expect((await lastDecoded(track, range))?.timestampSeconds ?? null).toBe(seconds)
    expect((await keptPicture(track, range))?.last.timestampSeconds ?? null).toBe(seconds)
  })

  it('reads a whole file by its index, though its box of data gives no length', async () => {
    const bytes = plain().slice()
    // The box's length, before its name and a hundred frames of four bytes: zero is "to the file's end".
    bytes.fill(0, bytes.length - 408, bytes.length - 404)
    const track = await pictureOf(bytes)
    const packets = vi.spyOn(EncodedPacketSink.prototype, 'packets')
    expect((await keptPicture(track, null))?.last.timestampSeconds).toBe(3.96)
    expect(packets.mock.calls.map(([, , options]) => options?.metadataOnly)).toEqual([true])
  })

  it('stops reading a file cut short when the check is cancelled', async () => {
    const track = await pictureOf(cutBy(plain(), 30))
    expect(await keptPicture(track, null, AbortSignal.abort())).toBeNull()
  })

  it.each([
    ['Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15', 3.466666],
    ['Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/145.0.0.0 Safari/537.36', 3.4666667],
  ])('times a frame as the browser’s decoder gives it back: %s', async (userAgent, seconds) => {
    const track = await pictureOf(
      timedMp4({ picture: { ticksPerSecond: 10_000_000, frames: framesAt(30, 105, 10_000_000) } }),
    )
    vi.stubGlobal('navigator', { userAgent })
    expect((await keptPicture(track, null))?.last.timestampSeconds).toBe(seconds)
  })
})
