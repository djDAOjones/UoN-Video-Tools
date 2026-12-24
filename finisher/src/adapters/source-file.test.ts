/**
 * The shared reader as this tool calls it (VH-250): the formats it accepts,
 * the words an unreadable file's error carries, and Cancel. How a file is read
 * is `shared/media/inspect.test.ts`'s, on settings of its own.
 */

import { describe, expect, it } from 'vitest'

import { UnreadableFileError } from '../../../shared/core/media/unreadable-file'
import { CancelledError } from '../../../shared/media/abort'
import { pcmMkv } from '../../../shared/media/test-helpers/pcm-mkv'
import { cutShort, pcmMp4 } from '../../../shared/media/test-helpers/pcm-mp4'
import { picturePcmMp4 } from '../../../shared/media/test-helpers/picture-pcm-mp4'
import { ACCEPTED_FORMATS, inspectFile, openInput } from './source-file'

const blob = (bytes: Uint8Array): Blob => new Blob([bytes.slice()])
const video = async (): Promise<Blob> =>
  blob(await picturePcmMp4({ picture: [[0, 2]], sound: [[0, 2]] }))

/** A whole, valid WAV file: Mediabunny reads one, and this tool does not accept it. */
function wav(): Blob {
  const bytes = new Uint8Array(44 + 960)
  const view = new DataView(bytes.buffer)
  const name = (at: number, text: string) => bytes.set(new TextEncoder().encode(text), at)
  name(0, 'RIFF')
  view.setUint32(4, bytes.length - 8, true)
  name(8, 'WAVEfmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, 1, true)
  view.setUint32(24, 48_000, true)
  view.setUint32(28, 96_000, true)
  view.setUint16(32, 2, true)
  view.setUint16(34, 16, true)
  name(36, 'data')
  view.setUint32(40, 960, true)
  return new Blob([bytes])
}

/** Why a file is refused, and in what words. */
async function refusal(file: Blob): Promise<{ readonly reason: string; readonly message: string }> {
  const cause: unknown = await inspectFile(file).catch((error: unknown) => error)
  if (!(cause instanceof UnreadableFileError)) throw new Error('expected a refusal', { cause })
  return { reason: cause.reason, message: cause.message }
}

describe('the formats this tool accepts', () => {
  it('are the four its sources write, and no other', () => {
    expect(ACCEPTED_FORMATS.map((format) => format.name)).toEqual([
      'MP4',
      'QuickTime File Format',
      'Matroska',
      'WebM',
    ])
  })

  it('open the same files the inspection does, and refuse another alike', async () => {
    expect((await openInput(await video()).getFormat()).name).toBe('MP4')
    const mkv = blob(await pcmMkv({ seconds: 1 }))
    expect((await openInput(mkv).getFormat()).name).toBe('Matroska')
    // Read, then refused for having no picture, not for its format.
    expect((await refusal(mkv)).reason).toBe('sound-only')
    await expect(openInput(wav()).getFormat()).rejects.toThrow()
    expect((await refusal(wav())).reason).toBe('not-a-video')
  })
})

describe('a file read with this tool’s settings', () => {
  it('is reported, its rate one of the five', async () => {
    const report = await inspectFile(await video())
    expect(report).toMatchObject({ container: 'MP4', cutShort: false })
    expect(report.video.conform.frameRate).toBe(25)
  })

  it('is refused in this tool’s own words, by the reason', async () => {
    const sound = await pcmMp4({ spans: [[0, 1]] })
    expect(await refusal(new Blob(['not a video']))).toEqual({
      reason: 'not-a-video',
      message:
        'This file could not be read as a video. It may not be a video file, or it may be damaged. A video file’s name usually ends .mp4, .mov, .mkv, or .webm.',
    })
    expect(await refusal(blob(sound))).toEqual({
      reason: 'sound-only',
      message:
        'This file has sound but no video. This tool adds branding to a video, so it needs a file with a picture.',
    })
    expect(await refusal(blob(cutShort(sound, 0.001)))).toEqual({
      reason: 'no-tracks',
      message:
        'No video or sound was found in this file. It may be incomplete, or it may have been saved incorrectly.',
    })
  })

  it('stops with the one cancelled error when the job’s signal is aborted', async () => {
    await expect(
      inspectFile(await video(), { signal: AbortSignal.abort() }),
    ).rejects.toBeInstanceOf(CancelledError)
  })
})
