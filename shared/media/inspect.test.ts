/**
 * What the inspection reads and refuses, and the bounded cut-short read inside
 * it (the Finisher's VH-231): that read is made once
 * per inspection, its answer is the report's, and a failed or cancelled read
 * stops the inspection by its existing paths rather than passing a guess on.
 *
 * The read itself is `matroska-cut.test.ts`'s; here it is replaced only to
 * make it fail or to cancel during it. The file is a picture and sound MP4
 * built in memory (VH-215's helper), since Node has no WebCodecs and the
 * inspection needs a picture track.
 */

import { MatroskaInputFormat, Mp4InputFormat } from 'mediabunny'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { UnreadableFileError } from '../core/media/unreadable-file'
import { CancelledError } from './abort'
import { inspectFile, openInput, type InspectSettings } from './inspect'
import { matroskaCutShort } from './matroska-cut'
import type * as MatroskaCut from './matroska-cut'
import { pcmMkv } from './test-helpers/pcm-mkv'
import { cutShort, pcmMp4 } from './test-helpers/pcm-mp4'
import { picturePcmMp4 } from './test-helpers/picture-pcm-mp4'

vi.mock('./matroska-cut', async (importOriginal) => {
  const actual = await importOriginal<typeof MatroskaCut>()
  return { ...actual, matroskaCutShort: vi.fn(actual.matroskaCutShort) }
})

/** Settings and words of the test's own; a tool passes its own. */
const SETTINGS: InspectSettings = {
  formats: [new Mp4InputFormat(), new MatroskaInputFormat()],
  standardFrameRates: [24, 25, 30, 50, 60],
  matroskaCut: {
    headBytes: 1024,
    firstTailBytes: 4 * 1024 * 1024,
    lastTailBytes: 32 * 1024 * 1024,
    endsEarlyMarginSeconds: 1,
  },
  unreadableMessages: {
    'not-a-video': 'the words for no video',
    'sound-only': 'the words for sound alone',
    'no-tracks': 'the words for no tracks',
  },
}

const read = vi.mocked(matroskaCutShort)
const twoSeconds = async (): Promise<Blob> =>
  new Blob([(await picturePcmMp4({ picture: [[0, 2]], sound: [[0, 2]] })).slice()])

describe('the cut-short read in the inspection (VH-231)', () => {
  afterEach(() => read.mockClear())

  it('happy path: an MP4 is read once and never said cut short', async () => {
    const report = await inspectFile(await twoSeconds(), SETTINGS)
    expect(report.cutShort).toBe(false)
    expect(read).toHaveBeenCalledTimes(1)
    expect(read.mock.calls[0]?.[1]).toBe('MP4')
  })

  it('error: a failed read fails the inspection, never reported as a whole file', async () => {
    read.mockRejectedValueOnce(new Error('the read failed'))
    await expect(inspectFile(await twoSeconds(), SETTINGS)).rejects.toThrow('the read failed')
  })

  it('error: a cancel during the read stops the inspection', async () => {
    const controller = new AbortController()
    read.mockImplementationOnce(() => {
      controller.abort()
      return Promise.resolve(false)
    })
    await expect(
      inspectFile(await twoSeconds(), SETTINGS, { signal: controller.signal }),
    ).rejects.toBeInstanceOf(CancelledError)
  })
})

describe("the tool's own settings and words (UVT-33)", () => {
  /** Why a file is refused, and in what words. */
  const refusal = async (file: Blob, settings = SETTINGS) => {
    const cause: unknown = await inspectFile(file, settings).catch((error: unknown) => error)
    if (!(cause instanceof UnreadableFileError)) throw new Error('expected a refusal', { cause })
    return { reason: cause.reason, message: cause.message }
  }

  it('conforms the rate to the set it is given', async () => {
    expect((await inspectFile(await twoSeconds(), SETTINGS)).video.conform.frameRate).toBe(25)
    const settings = { ...SETTINGS, standardFrameRates: [24, 30] as const }
    expect((await inspectFile(await twoSeconds(), settings)).video.conform.frameRate).toBe(24)
  })

  it('refuses a file of sound alone, in the words it is given', async () => {
    const sound = new Blob([(await pcmMp4({ spans: [[0, 1]] })).slice()])
    expect(await refusal(sound)).toEqual({
      reason: 'sound-only',
      message: 'the words for sound alone',
    })
  })

  it('refuses bytes that are no video, in the words it is given', async () => {
    expect(await refusal(new Blob(['not a video']))).toEqual({
      reason: 'not-a-video',
      message: 'the words for no video',
    })
  })

  it('refuses a container outside the formats it is given', async () => {
    const mkv = new Blob([(await pcmMkv({ seconds: 1 })).slice()])
    expect((await refusal(mkv)).reason).toBe('sound-only')
    const mp4Only = { ...SETTINGS, formats: [new Mp4InputFormat()] }
    expect((await refusal(mkv, mp4Only)).reason).toBe('not-a-video')
    await expect(openInput(mkv, mp4Only.formats).getFormat()).rejects.toThrow()
  })

  it('refuses a file cut before its index, as one that holds nothing', async () => {
    const cut = new Blob([cutShort(await pcmMp4({ spans: [[0, 1]] }), 0.001).slice()])
    expect(await refusal(cut)).toEqual({ reason: 'no-tracks', message: 'the words for no tracks' })
  })
})
