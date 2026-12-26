/**
 * VH-139, audit V-01: this tool's margin and sound pass, joined to the shared
 * check for a file whose data stops before its index says, and the Submission
 * card held to the length made (VH-215). The check's general cases are
 * `shared/media/ends-early.test.ts`'s, on settings of its own (VH-250).
 *
 * The index and the analysis pass are read from real MP4s built in memory;
 * the picture's half runs only in a browser, where its decoder is.
 */

import { describe, expect, it } from 'vitest'

import { keptDurationSeconds, type KeptRange } from '../../../shared/core/media/kept-range'
import * as shared from '../../../shared/media/ends-early'
import { cutShort, pcmMp4, soundTrackOf } from '../../../shared/media/test-helpers/pcm-mp4'
import { PICTURE_FRAME_SECONDS, picturePcmMp4, tracksOf } from '../../../shared/media/test-helpers/picture-pcm-mp4'
import { ENDS_EARLY_MARGIN_SECONDS } from '../config/thresholds'
import { KEPT_EDGE_TOLERANCE_SECONDS } from '../config/trim'
import { formatClockTime } from '../core/clock-time'
import { analyseSourceAudio } from './audio-plan'
import { cardTellsMade } from '../core/ends-early'
import { madeLengthSeconds } from '../core/made-length'
import { keptContent, lengthToMake } from './length-to-make'

const declaredExtent = (track: Parameters<typeof shared.declaredExtent>[0], range: KeptRange | null) =>
  shared.declaredExtent(track, range, KEPT_EDGE_TOLERANCE_SECONDS)
const pictureMadeEndSeconds = (
  track: Parameters<typeof shared.pictureMadeEndSeconds>[0],
  range: KeptRange | null,
) => shared.pictureMadeEndSeconds(track, range, KEPT_EDGE_TOLERANCE_SECONDS)

/** A track declared to `endSeconds` whose data, and so its decode, stopped at `decodedEndSeconds`. */
const cut = (decodedEndSeconds: number | null, endSeconds: number) => ({
  decodedEndSeconds,
  declaredEndSeconds: endSeconds,
  lastPacketSeconds: endSeconds - 0.04,
  lastPacketArrived: false,
})

describe('a track against its own declared end', () => {
  it('holds the decode to its last packet’s start, with the margin and no more', () => {
    const at = (decodedEndSeconds: number) =>
      shared.shortfall(
        {
          decodedEndSeconds,
          declaredEndSeconds: 30.04,
          lastPacketSeconds: 30,
          lastPacketArrived: true,
        },
        0,
        ENDS_EARLY_MARGIN_SECONDS,
      )
    // One second, as a figure: the shared cases hold a margin of their own.
    expect(at(29)).toBeNull()
    expect(at(28.999)).not.toBeNull()
  })
})

describe('what a finished job carries short of the index', () => {
  it('names both tracks of the file the audit found, and the length made', () => {
    expect(
      shared.endedEarly(cut(20.92, 30), cut(20.84, 30), 0, ENDS_EARLY_MARGIN_SECONDS),
    ).toEqual({
      picture: { stopsAtSeconds: 20.92, endSeconds: 30 },
      sound: { stopsAtSeconds: 20.84, endSeconds: 30 },
      made: { startSeconds: 0, endSeconds: 20.92 },
    })
  })
})

describe('the analysis pass, over a real file', () => {
  /** Pre-flight's comparison, as the worker makes it. */
  const soundShort = async (
    bytes: Uint8Array,
    range: { startSeconds: number; endSeconds: number } | null,
  ) => {
    const track = await soundTrackOf(bytes)
    const analysis = await analyseSourceAudio(track, undefined, range)
    return shared.shortfall(
      {
        decodedEndSeconds: analysis?.decodedEndSeconds ?? null,
        ...(await declaredExtent(track, range)),
      },
      range?.startSeconds ?? 0,
      // The 3 s file needs a margin under its own length; the rule is the same.
      ENDS_EARLY_MARGIN_SECONDS / 4,
    )
  }

  it('raises nothing for a whole file whose sound starts at the out-point (Codex review)', async () => {
    const bytes = await pcmMp4({ spans: [[1.5, 3]] })
    const range = { startSeconds: 0, endSeconds: 1.5 }
    expect(await analyseSourceAudio(await soundTrackOf(bytes), undefined, range)).toEqual({
      silent: true,
      decodedEndSeconds: null,
    })
    expect(await soundShort(bytes, range)).toBeNull()
  })

  it('decodes a whole file to its end, and finds nothing short', async () => {
    const bytes = await pcmMp4({ spans: [[0, 3]] })
    const analysis = await analyseSourceAudio(await soundTrackOf(bytes))
    expect(analysis?.decodedEndSeconds).toBeCloseTo(3, 6)
    expect(await soundShort(bytes, null)).toBeNull()
  })

  it('finds where a file cut at 70% of its bytes stops', async () => {
    const cut = cutShort(await pcmMp4({ spans: [[0, 3]] }), 0.7)
    const short = await soundShort(cut, null)
    expect(short?.endSeconds).toBeCloseTo(3, 6)
    expect(short?.stopsAtSeconds).toBeGreaterThan(1)
    expect(short?.stopsAtSeconds).toBeLessThan(2.2)
  })

  it('measures a trimmed file against the part kept', async () => {
    const cut = cutShort(await pcmMp4({ spans: [[0, 3]] }), 0.7)
    // A part kept before the cut is whole; one past it is short.
    expect(await soundShort(cut, { startSeconds: 0, endSeconds: 1 })).toBeNull()
    expect((await soundShort(cut, { startSeconds: 0.5, endSeconds: 2.9 }))?.endSeconds).toBeCloseTo(
      2.9,
      6,
    )
  })

  it('never counts a hole as decoded sound, nor as the file ending', async () => {
    const bytes = await pcmMp4({
      spans: [
        [0, 1],
        [2, 3],
      ],
    })
    const analysis = await analyseSourceAudio(await soundTrackOf(bytes))
    expect(analysis?.decodedEndSeconds).toBeCloseTo(3, 6)
    expect(await soundShort(bytes, null)).toBeNull()
    expect(await soundShort(bytes, { startSeconds: 0, endSeconds: 1.5 })).toBeNull()
  })
})

describe('the length made, known before the card is drawn (VH-215)', () => {
  /** Ten seconds of picture and sound, as a recording interleaves them. */
  const lecture = () => picturePcmMp4({ picture: [[0, 10]], sound: [[0, 10]] })

  /** Pre-flight's length made, as the worker counts it: the sound's pass, the picture's read (VH-270). */
  const madeBeforeTheCard = async (
    bytes: Uint8Array,
    range: { startSeconds: number; endSeconds: number } | null,
  ) => {
    const { picture, sound } = await tracksOf(bytes)
    const measured = sound ? await analyseSourceAudio(sound, undefined, range) : null
    const soundSeconds = measured && !('silent' in measured) ? measured.durationSeconds : null
    return lengthToMake(await keptContent(new Blob([bytes.slice()]), picture, sound, range, soundSeconds), 1 / PICTURE_FRAME_SECONDS, 0)
  }

  describe("the picture's end, read from a real file", () => {
    it('reads the index alone for a keep that ends before the damage', async () => {
      const { picture } = await tracksOf(cutShort(await lecture(), 0.7))
      const range = { startSeconds: 1, endSeconds: 4 }
      expect((await declaredExtent(picture, range)).lastPacketArrived).toBe(true)
      expect(await pictureMadeEndSeconds(picture, range)).toBeCloseTo(4, 6)
    })
  })

  describe("the span's composition", () => {
    it('says the length made of a cut file, never the declared length', async () => {
      const bytes = cutShort(await lecture(), 0.7)
      const made = (await madeBeforeTheCard(bytes, null))!
      const { picture } = await tracksOf(bytes)
      const declared = keptDurationSeconds(null, await picture.computeDuration())
      expect(formatClockTime(declared)).toBe('0:10')
      // The later track: here the sound, which ran past the picture's last
      // whole packet before the bytes stopped.
      expect(made).toBeGreaterThanOrEqual((await pictureMadeEndSeconds(picture, null))!)
      expect(formatClockTime(made)).toBe('0:07')
    })

    it('says a trimmed cut file’s length made from the kept start', async () => {
      const bytes = cutShort(await lecture(), 0.7)
      const whole = (await madeBeforeTheCard(bytes, null))!
      expect(await madeBeforeTheCard(bytes, { startSeconds: 2, endSeconds: 9.6 })).toBeCloseTo(
        whole - 2,
        1,
      )
    })

    it('leaves a whole file’s card as it was: the kept range', async () => {
      const bytes = await lecture()
      expect(formatClockTime((await madeBeforeTheCard(bytes, null))!)).toBe('0:10')
      expect(
        formatClockTime((await madeBeforeTheCard(bytes, { startSeconds: 1, endSeconds: 7 }))!),
      ).toBe(formatClockTime(keptDurationSeconds({ startSeconds: 1, endSeconds: 7 }, 10)))
    })

    it('runs to the sound when it outlasts the picture, and to the picture when it outlasts the sound', async () => {
      const longSound = await picturePcmMp4({ picture: [[0, 6]], sound: [[0, 10]] })
      expect(await madeBeforeTheCard(longSound, null)).toBeCloseTo(10, 6)
      const longPicture = await picturePcmMp4({ picture: [[0, 10]], sound: [[0, 6]] })
      expect(await madeBeforeTheCard(longPicture, null)).toBeCloseTo(10, 6)
      const silent = await picturePcmMp4({ picture: [[0, 10]] })
      expect(await madeBeforeTheCard(silent, null)).toBeCloseTo(10, 6)
    })
  })

  describe('the release guard', () => {
    it('lets a card go that says the length made, to the second', () => {
      expect(cardTellsMade('0:07', 7.04)).toBe(true)
      expect(cardTellsMade('0:07', 6.6)).toBe(true)
    })

    it('refuses a card that says another length, or a length the encode cannot give', () => {
      expect(cardTellsMade('0:10', 7.04)).toBe(false)
      expect(cardTellsMade('0:07', 7.6)).toBe(false)
      expect(cardTellsMade('0:07', null)).toBe(false)
      expect(cardTellsMade('', 7.04)).toBe(false)
    })

    it('refuses a whole file’s card when the encode made less than its last packet, which arrived (Codex re-check)', async () => {
      const bytes = await lecture()
      const { picture } = await tracksOf(bytes)
      // The index's read: the last declared packet is in the file.
      expect((await declaredExtent(picture, null)).lastPacketArrived).toBe(true)
      const card = formatClockTime((await madeBeforeTheCard(bytes, null))!)
      expect(card).toBe('0:10')
      // A decoder that stopped before the last packet that arrived: the
      // encode's own span prints shorter, so the card is never released.
      const encodeMade = madeLengthSeconds(7.0, 7.0)
      expect(cardTellsMade(card, encodeMade)).toBe(false)
      // The encode that reached the end lets the same card go.
      expect(cardTellsMade(card, madeLengthSeconds(10, 10))).toBe(true)
    })
  })
})
