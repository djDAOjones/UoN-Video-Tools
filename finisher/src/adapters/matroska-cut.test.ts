/**
 * VH-158: this tool's margin, and how much of a Matroska or WebM file it
 * reads, through the shared check for one cut short. Its general cases are
 * `shared/media/matroska-cut.test.ts`'s, on settings of its own (VH-250).
 *
 * The files are real Matroska built in memory; the 52 recordings the research
 * measured, ffmpeg's and Chrome's among them, are in the item's decision.
 */

import type { Input } from 'mediabunny'
import { describe, expect, it } from 'vitest'

import * as matroska from '../../../shared/media/matroska-cut'
import { openMkv, pcmMkv } from '../../../shared/media/test-helpers/pcm-mkv'
import { cutShort } from '../../../shared/media/test-helpers/pcm-mp4'
import { MATROSKA_CUT_SETTINGS } from '../config/thresholds'

const isCutShort = (
  promises: matroska.MatroskaPromises,
  declaredSeconds: number | null,
  readSeconds: number,
) =>
  matroska.isCutShort(
    promises,
    declaredSeconds,
    readSeconds,
    MATROSKA_CUT_SETTINGS.endsEarlyMarginSeconds,
  )

async function said(bytes: Uint8Array): Promise<boolean> {
  const { file, container, input } = await openMkv(bytes)
  return matroska.matroskaCutShort(file, container, input, MATROSKA_CUT_SETTINGS)
}

const finished = await pcmMkv({ seconds: 10 })
const appendOnly = await pcmMkv({ seconds: 10, appendOnly: true })

describe('a whole file', () => {
  it('happy path: a finished file says nothing', async () => {
    expect(await said(finished)).toBe(false)
  })
})

describe('a file cut short', () => {
  it('error: a finished file cut part-way is said, by its Segment and its last cluster', async () => {
    for (const fraction of [0.5, 0.9]) {
      const cut = cutShort(finished, fraction)
      expect(matroska.segmentPastEnd(cut, cut.length)).toBe(true)
      expect(matroska.tailPastEnd(cut)).toBe(true)
      expect(await said(cut)).toBe(true)
    }
  })

  it('error: a file saved as it went, cut part-way, is said by its last block alone', async () => {
    for (const fraction of [0.5, 0.9]) {
      const cut = cutShort(appendOnly, fraction)
      expect(matroska.segmentPastEnd(cut, cut.length)).toBe(false)
      expect(await said(cut)).toBe(true)
    }
  })
})

describe('the decision', () => {
  const segmentOnly = { segmentPastEnd: true, tailPastEnd: false }

  it('a broken last element is a cut, whatever the lengths say', () => {
    expect(isCutShort({ segmentPastEnd: false, tailPastEnd: true }, 10, 10)).toBe(true)
  })

  it('a Segment past the end is a cut when the Duration is missed by more than the margin, or absent', () => {
    expect(isCutShort(segmentOnly, 10, 6)).toBe(true)
    expect(isCutShort(segmentOnly, null, 6)).toBe(true)
  })

  it('a Segment past the end with its Duration met lost only its index', () => {
    expect(isCutShort(segmentOnly, 10, 9.5)).toBe(false)
  })

  it('allows a Duration missed by one second, and no more', () => {
    expect(isCutShort(segmentOnly, 10, 9)).toBe(false)
    expect(isCutShort(segmentOnly, 10, 8.999)).toBe(true)
  })

  it('no broken promise is no cut', () => {
    expect(isCutShort({ segmentPastEnd: false, tailPastEnd: false }, 10, 2)).toBe(false)
  })
})

describe('how much of a file is read', () => {
  it('is its first 1,024 bytes, then a tail doubled from 4 MiB to 32 MiB and no further', async () => {
    const MIB = 1024 * 1024
    const size = 100 * MIB
    const reads: (readonly [start: number, end: number])[] = []
    // A file that holds no cluster, so the search goes as far as it may. Only
    // where it reads is kept: no bytes are made.
    const file = {
      size,
      slice: (start: number, end = size) => {
        reads.push([start, end])
        return new Blob([])
      },
    } as unknown as Blob
    const unread = {} as Input
    expect(await matroska.matroskaCutShort(file, 'Matroska', unread, MATROSKA_CUT_SETTINGS)).toBe(false)
    expect(reads).toEqual([
      [0, 1024],
      ...[4, 8, 16, 32].map((window) => [size - window * MIB, size]),
    ])
  })
})
