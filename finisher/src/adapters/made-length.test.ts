/**
 * VH-270: the running time a Submission's card prints is the length of the
 * video made, and no video is refused for being a hair either side of a half
 * second.
 *
 * Each case is a file built byte by byte, sent through the worker as the page
 * sends it: pre-flight, then the job with a card that says what pre-flight
 * found, then the frames of the finished file counted. The worker, the
 * pipeline, the sound's plan and processing, and Mediabunny's reading, trimming, conforming and writing are
 * the real ones. What Node has not got is stood in: the codecs and the canvas
 * (`test-helpers/codec-stand-ins.ts`), the browser's own answers about itself,
 * the working store, held in memory, and the card's drawing. A real encoder is
 * still only proved in a browser.
 */

import { BufferTarget, EncodedPacketSink } from 'mediabunny'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

import type { KeptRange } from '../../../shared/core/media/kept-range'
import type * as Capability from '../../../shared/media/capability'
import type * as KeptRangeFrames from '../../../shared/media/kept-range-frames'
import type { PresetId } from '../config/presets'
import { formatClockTime } from '../core/clock-time'
import type { PreflightSummary } from '../core/preflight-summary'
import { titleCardSpan } from '../core/title-card-job'
import type { WorkerOutbound, WorkerRequest, WorkerResponse } from './protocol'
import { openInput } from './source-file'
import { installCodecStandIns } from './test-helpers/codec-stand-ins'
import { blocksOf, framesAt, steady, timedMkv, timedMp4, type Frame } from './test-helpers/timed-video'

vi.mock('../../../shared/media/capability', async (importOriginal) => ({
  ...(await importOriginal<typeof Capability>()),
  inspectCapabilities: () =>
    Promise.resolve({
      hasWebCodecs: true,
      hasOpfs: true,
      isSecureContext: true,
      deviceClass: 'desktop',
      hardwareConcurrency: 8,
      storage: { availableBytes: 1e12 },
    }),
  checkEncodeSupport: () => Promise.resolve({ supported: true }),
  canEncodeAudio: () => Promise.resolve(true),
}))
/**
 * The part kept on frame edges, where a case gives it. At a few cuts the
 * trim's own rounding keeps one frame more than it should, which is the
 * parent's to mend (UVT-57), so those cuts are tried both ways.
 */
const keep = vi.hoisted((): { onEdges: KeptRange | null } => ({ onEdges: null }))
vi.mock('../../../shared/media/kept-range-frames', async (importOriginal) => {
  const { keptRangeOnFrames } = await importOriginal<typeof KeptRangeFrames>()
  return {
    keptRangeOnFrames: (...asked: Parameters<typeof keptRangeOnFrames>) =>
      keep.onEdges ? Promise.resolve(keep.onEdges) : keptRangeOnFrames(...asked),
  }
})
vi.mock('./probe', () => ({
  calibrationProbe: () =>
    Promise.resolve({
      measured: false,
      framesEncoded: 0,
      videoFramesPerSecond: 0,
      audioRealtimeFactor: null,
      estimatedSeconds: null,
    }),
}))
// Reads pixels, which the picture here has none of; the class moves only the bitrate.
vi.mock('../../../shared/media/content-class', () => ({
  measureContentClass: () => Promise.resolve({ contentClass: 'unknown' }),
}))
vi.mock('../../../shared/media/opfs', () => ({
  sweepOrphanedJobs: () => Promise.resolve(0),
  OpfsWorkspace: {
    open: () =>
      Promise.resolve({
        createFile: (name: string) => {
          const target = new BufferTarget()
          return Promise.resolve({
            target,
            finish: () => Promise.resolve(new File([target.buffer ?? new ArrayBuffer(0)], name)),
          })
        },
        removeFile: () => Promise.resolve(),
        dispose: () => Promise.resolve(),
      }),
  },
}))
vi.mock('./title-card-frame', () => ({
  drawTitleCardFrame: (_: unknown, { widthPx, heightPx }: { widthPx: number; heightPx: number }) =>
    Promise.resolve(new OffscreenCanvas(widthPx, heightPx)),
}))

let send: (request: WorkerRequest) => Promise<WorkerResponse>

beforeAll(async () => {
  installCodecStandIns()
  const waiting = new Map<number, (reply: WorkerResponse) => void>()
  const postMessage = (message: WorkerOutbound): void => {
    if (message.kind === 'uncaught' || message.kind === 'stage') return
    waiting.get(message.id)?.(message)
  }
  let deliver: ((event: { readonly data: WorkerRequest }) => void) | undefined
  const addEventListener = (type: string, listener: typeof deliver): void => {
    if (type === 'message') deliver = listener
  }
  vi.stubGlobal('self', { postMessage, addEventListener })
  vi.stubGlobal('addEventListener', addEventListener)
  await import('./job.worker')
  send = (request) =>
    new Promise((resolve) => {
      waiting.set(request.id, resolve)
      deliver?.({ data: request })
    })
})

afterAll(() => {
  vi.unstubAllGlobals()
})

let lastId = 0

interface Made {
  readonly summary: PreflightSummary
  readonly reply: WorkerResponse
  /** The picture's frames in the finished file, the card's left out; `null` when it was refused. */
  readonly frames: number | null
}

/** Pre-flight, then the job with a Submission's card that prints what pre-flight found. */
async function make(bytes: Uint8Array, keptRange?: KeptRange, presetId: PresetId = 'best'): Promise<Made> {
  const file = new Blob([bytes.slice()])
  const trim = keptRange ? { keptRange } : {}
  const checked = await send({ kind: 'preflight', id: ++lastId, file, presetId, deviceClass: 'desktop', ...trim })
  if (checked.kind !== 'preflighted') throw new Error(`pre-flight: ${JSON.stringify(checked)}`)
  const { summary } = checked
  if (summary.madeSeconds === null) throw new Error('pre-flight found no length')
  const reply = await send({
    kind: 'process',
    id: ++lastId,
    file,
    presetId,
    branding: { opening: false, closing: false },
    backgroundColour: '#10263b',
    brandingBaseUrl: 'http://localhost/branding',
    contentClass: summary.contentClass,
    ...trim,
    titleCard: {
      layout: 'submission',
      text: {
        assignment: 'An assignment',
        module: 'A module',
        convenor: 'A convenor',
        ids: ['20123456'],
        runningTime: formatClockTime(summary.madeSeconds),
        made: '26 December 2026',
        labels: { module: 'Module', convenor: 'Convenor', ids: 'Student ID number', running: 'Running time', made: 'Made' },
      },
      headingFontUrl: null,
      cjkFontStack: 'sans-serif',
      colours: { ground: '#10263b', ink: '#ffffff' },
    },
  })
  if (reply.kind !== 'processed') return { summary, reply, frames: null }
  const track = await openInput(reply.file).getPrimaryVideoTrack()
  let frames = 0
  for await (const packet of new EncodedPacketSink(track!).packets(undefined, undefined, { metadataOnly: true })) {
    if (packet) frames++
  }
  return { summary, reply, frames: frames - titleCardSpan(summary.shape.frameRate).frames }
}

const kept = (startSeconds: number, endSeconds: number): KeptRange => ({ startSeconds, endSeconds })

/** Frames that start at these ticks, each lasting to the next, and the last to `end`. */
const framesFrom = (starts: readonly number[], end: number): Frame[] =>
  starts.map((at, index) => ({ at, length: (starts[index + 1] ?? end) - at }))

/** A clock of ten million ticks a second, at 50 frames a second, one frame put a hair early. */
function fineClock(count: number, moved: number, at: number, next: number): Frame[] {
  const starts = Array.from({ length: count }, (_, index) => index * 200_000)
  starts[moved] = at
  starts[moved + 1] = next
  return framesFrom(starts, count * 200_000)
}

/** Frames at zero, then every 20 ms from `first`, on a 90 kHz clock. */
const lateFrames = (first: number, count: number, end: number): Frame[] =>
  framesFrom([0, ...Array.from({ length: count }, (_, index) => first + index * 1800)], end)

/** Room for the longest keep the sweeps below try, from the latest start. */
const LONGEST_KEPT_SECONDS = 8

interface Case {
  readonly name: string
  readonly bytes: () => Uint8Array
  readonly trim?: KeptRange
  /** The trim on frame edges, given rather than found. */
  readonly onEdges?: KeptRange
  readonly presetId?: PresetId
  /** What the card must print. */
  readonly printed: string
  /**
   * The picture's frames, and how long the video runs, the card left out.
   * `orOneMore` where the trim's own rounding lets in the frame at the cut.
   */
  readonly frames: number
  readonly orOneMore?: true
  readonly seconds: number
}

const CASES: readonly Case[] = [
  {
    name: '24 fps with 48 kHz sound, 0.09 to 3.56',
    bytes: () =>
      timedMp4({ picture: { ticksPerSecond: 24_000, frames: steady(120, 1000) }, sound: { rate: 48_000, blocks: blocksOf(5, 48_000) } }),
    trim: kept(0.09, 3.56),
    printed: '0:04',
    frames: 84,
    seconds: 3.5,
  },
  {
    name: '50 fps with sound from 0.17 s, 60.53 to 100.02',
    bytes: () =>
      timedMp4({
        picture: { ticksPerSecond: 50, frames: steady(6000, 1) },
        sound: { rate: 48_000, blocks: blocksOf(119.8, 48_000), editSeconds: 0.17 },
      }),
    trim: kept(60.53, 100.02),
    printed: '0:40',
    frames: 1975,
    seconds: 39.5,
  },
  {
    name: 'silent 50 fps, 60.53 to 100.02',
    bytes: () => timedMp4({ picture: { ticksPerSecond: 50, frames: steady(6000, 1) } }),
    trim: kept(60.53, 100.02),
    printed: '0:40',
    frames: 1975,
    seconds: 39.5,
  },
  {
    name: '24 fps with a block of sound starting at the cut, 0.72 to 4.20',
    bytes: () =>
      timedMp4({
        picture: { ticksPerSecond: 24_000, frames: steady(120, 1000) },
        sound: { rate: 48_000, blocks: blocksOf(5, 48_000, 1200) },
      }),
    trim: kept(0.72, 4.2),
    printed: '0:04',
    frames: 84,
    orOneMore: true,
    seconds: 3.5,
  },
  {
    name: '24 fps with a block of sound starting at the cut, kept to 101/24',
    bytes: () =>
      timedMp4({
        picture: { ticksPerSecond: 24_000, frames: steady(120, 1000) },
        sound: { rate: 48_000, blocks: blocksOf(5, 48_000, 1200) },
      }),
    trim: kept(0.72, 4.2),
    onEdges: kept(17 / 24, 101 / 24),
    printed: '0:04',
    frames: 84,
    seconds: 3.5,
  },
  {
    name: 'silent 24 fps, 0.72 to 4.20',
    bytes: () => timedMp4({ picture: { ticksPerSecond: 24_000, frames: steady(120, 1000) } }),
    trim: kept(0.72, 4.2),
    printed: '0:04',
    frames: 84,
    orOneMore: true,
    seconds: 3.5,
  },
  {
    name: 'silent 24 fps, kept from 17/24 to 101/24',
    bytes: () => timedMp4({ picture: { ticksPerSecond: 24_000, frames: steady(120, 1000) } }),
    trim: kept(0.72, 4.2),
    onEdges: kept(17 / 24, 101 / 24),
    printed: '0:04',
    frames: 84,
    seconds: 3.5,
  },
  {
    name: 'silent 50 fps on a 10 MHz clock, a frame starting at 4.1594999, 0.69 to 4.17',
    bytes: () => timedMp4({ picture: { ticksPerSecond: 10_000_000, frames: fineClock(300, 208, 41_594_999, 41_795_003) } }),
    trim: kept(0.69, 4.17),
    printed: '0:03',
    frames: 174,
    seconds: 3.48,
  },
  {
    name: 'silent 50 fps on a 10 MHz clock, a frame starting at 4.1599999, 0.69 to 4.17',
    bytes: () => timedMp4({ picture: { ticksPerSecond: 10_000_000, frames: fineClock(300, 208, 41_599_999, 41_800_000) } }),
    trim: kept(0.69, 4.17),
    printed: '0:03',
    frames: 174,
    seconds: 3.48,
  },
  {
    name: 'silent 50 fps on a 10 MHz clock, a frame starting at 3.7800001, 0.31 to 3.79',
    bytes: () => timedMp4({ picture: { ticksPerSecond: 10_000_000, frames: fineClock(300, 189, 37_800_001, 38_000_000) } }),
    trim: kept(0.31, 3.79),
    printed: '0:04',
    frames: 175,
    orOneMore: true,
    seconds: 3.5,
  },
  {
    name: 'silent 50 fps on a 10 MHz clock, a frame starting at 3.7800001, kept to 3.8',
    bytes: () => timedMp4({ picture: { ticksPerSecond: 10_000_000, frames: fineClock(300, 189, 37_800_001, 38_000_000) } }),
    trim: kept(0.31, 3.79),
    onEdges: kept(0.3, 3.8),
    printed: '0:04',
    frames: 175,
    seconds: 3.5,
  },
  {
    name: 'Matroska with laced frames, 0.04 to 3.51',
    bytes: () =>
      timedMkv({
        ticksPerSecond: 1000,
        defaultFrameNanoseconds: 33_333_333,
        clusters: [
          [{ at: 0, laced: true }],
          Array.from({ length: 103 }, (_, index) => ({ at: Math.round(((index + 2) * 1000) / 30) })),
          [{ at: 3500, laced: true }],
        ],
      }),
    trim: kept(0.04, 3.51),
    printed: '0:04',
    frames: 105,
    seconds: 3.5,
  },
  {
    name: '90 kHz clock with 44.1 kHz sound, 0.025 to 3.525',
    bytes: () =>
      timedMp4({
        picture: { ticksPerSecond: 90_000, frames: lateFrames(2250, 175, 317_242) },
        sound: { rate: 44_100, blocks: Array.from({ length: 152 }, () => 1024) },
      }),
    trim: kept(0.025, 3.525),
    printed: '0:04',
    frames: 175,
    seconds: 3.5,
  },
  {
    name: '90 kHz clock 51 ticks late with 44.1 kHz sound, 1.01 to 4.49',
    bytes: () =>
      timedMp4({
        picture: { ticksPerSecond: 90_000, frames: lateFrames(51, 300, 540_051) },
        sound: { rate: 44_100, blocks: blocksOf(6, 44_100) },
      }),
    trim: kept(1.01, 4.49),
    printed: '0:04',
    frames: 175,
    seconds: 3.5,
  },
  {
    name: 'silent 25 fps, 87 frames, the last to 3.499998',
    bytes: () =>
      timedMp4({
        picture: { ticksPerSecond: 1_000_000, frames: framesFrom(steady(87, 40_000).map(({ at }) => at), 3_499_998) },
      }),
    printed: '0:03',
    frames: 87,
    seconds: 3.48,
  },
  {
    name: 'silent 25 fps, 87 frames, the last to 3.4996',
    bytes: () =>
      timedMp4({
        picture: { ticksPerSecond: 1_000_000, frames: framesFrom(steady(87, 40_000).map(({ at }) => at), 3_499_600) },
      }),
    printed: '0:03',
    frames: 87,
    seconds: 3.48,
  },
  {
    name: 'silent 30 fps on a 10 MHz clock, 105 frames',
    bytes: () => timedMp4({ picture: { ticksPerSecond: 10_000_000, frames: framesAt(30, 105, 10_000_000) } }),
    printed: '0:04',
    frames: 105,
    seconds: 3.5,
  },
  {
    name: '30 fps on a 10 MHz clock, 105 frames and 3.5 s of sound',
    bytes: () =>
      timedMp4({
        picture: { ticksPerSecond: 10_000_000, frames: framesAt(30, 105, 10_000_000) },
        sound: { rate: 48_000, blocks: blocksOf(3.5, 48_000) },
      }),
    printed: '0:04',
    frames: 105,
    seconds: 3.5,
  },
  {
    name: 'silent 60 fps at high quality, 0 to 3.47',
    bytes: () => timedMp4({ picture: { ticksPerSecond: 60_000, frames: steady(300, 1000) } }),
    trim: kept(0, 3.47),
    printed: '0:03',
    frames: 209,
    seconds: 209 / 60,
  },
  {
    name: 'silent 60 fps in the smaller file, 0 to 3.47',
    bytes: () => timedMp4({ picture: { ticksPerSecond: 60_000, frames: steady(300, 1000) } }),
    trim: kept(0, 3.47),
    presetId: 'smaller',
    printed: '0:04',
    frames: 105,
    seconds: 3.5,
  },
  {
    name: '85 frames at 25 fps, and sound the job leaves out from 3.98 s, 0 to 4',
    bytes: () =>
      timedMp4({
        picture: { ticksPerSecond: 25_000, frames: steady(85, 1000) },
        sound: { rate: 48_000, blocks: blocksOf(2.02, 48_000, 4800), editSeconds: 3.98 },
      }),
    trim: kept(0, 4),
    printed: '0:03',
    frames: 85,
    seconds: 3.4,
  },
  {
    name: 'silent 25 fps shown from one second in, 0 to 4',
    bytes: () => timedMp4({ picture: { ticksPerSecond: 25_000, frames: steady(125, 1000), editSeconds: 1 } }),
    trim: kept(0, 4),
    printed: '0:03',
    frames: 75,
    seconds: 3,
  },
  {
    name: 'silent 25 fps, 88 frames, the first before zero',
    bytes: () => timedMp4({ picture: { ticksPerSecond: 25_000, frames: steady(88, 1000), editSeconds: -0.04 } }),
    printed: '0:04',
    frames: 88,
    seconds: 3.52,
  },
  {
    name: 'Matroska with blocks of sound that overlap at the end',
    bytes: () =>
      timedMkv({
        ticksPerSecond: 1000,
        defaultFrameNanoseconds: 40_000_000,
        soundRate: 48_000,
        clusters: [
          [
            ...steady(80, 40),
            ...Array.from({ length: 34 }, (_, index) => ({ at: index * 100, samples: 4800 })),
            { at: 3310, samples: 2880 },
            { at: 3370, samples: 2880 },
          ].sort((a, b) => a.at - b.at),
        ],
      }),
    printed: '0:04',
    frames: 80,
    seconds: 3.52,
  },
  {
    name: 'silent 50 fps, a frame one tick long before the cut, 0 to 3.50',
    bytes: () =>
      timedMp4({
        picture: {
          ticksPerSecond: 90_000,
          frames: framesFrom([...steady(175, 1800).map(({ at }) => at), 314_999, 315_000], 316_800),
        },
      }),
    trim: kept(0, 3.5),
    printed: '0:04',
    frames: 175,
    seconds: 3.5,
  },
  {
    name: '50 fps with 48 kHz sound, a frame one tick long before the cut, 0 to 3.50',
    bytes: () =>
      timedMp4({
        picture: {
          ticksPerSecond: 90_000,
          frames: framesFrom([...steady(175, 1800).map(({ at }) => at), 314_999, 315_000], 316_800),
        },
        sound: { rate: 48_000, blocks: blocksOf(3.52, 48_000) },
      }),
    trim: kept(0, 3.5),
    printed: '0:04',
    frames: 176,
    seconds: 176 / 50,
  },
  {
    name: 'Matroska with frames that overlap at a splice, 0 to 3.48',
    bytes: () =>
      timedMkv({
        ticksPerSecond: 10_000,
        defaultFrameNanoseconds: 20_000_000,
        clusters: [
          // Two clusters, since a block's time is held in 16 bits.
          [{ at: 0 }, ...Array.from({ length: 99 }, (_, index) => ({ at: 197 + index * 200 }))],
          Array.from({ length: 75 }, (_, index) => ({ at: 19_997 + index * 200 })),
          [{ at: 34_900 }, { at: 34_990 }, { at: 34_998 }],
        ],
      }),
    trim: kept(0, 3.48),
    printed: '0:04',
    frames: 175,
    seconds: 3.5,
  },
  {
    name: 'silent 50 fps cut short before a frame under a millisecond long, 0 to 3.50',
    bytes: () => {
      const whole = timedMp4({
        picture: {
          ticksPerSecond: 90_000,
          frames: framesFrom([...steady(175, 1800).map(({ at }) => at), 314_928, 315_000], 316_800),
        },
      })
      // Two frames of four bytes each.
      return whole.subarray(0, whole.length - 8)
    },
    trim: kept(0, 3.5),
    printed: '0:04',
    frames: 175,
    seconds: 3.5,
  },
  {
    name: '25 fps stored out of order, with sound, whole',
    bytes: () =>
      timedMp4({
        picture: { ticksPerSecond: 25_000, frames: steady(100, 1000), reordered: true },
        sound: { rate: 48_000, blocks: blocksOf(4, 48_000) },
      }),
    printed: '0:04',
    frames: 100,
    seconds: 4,
  },
  {
    name: '25 fps stored out of order, silent, 0.41 to 3.90',
    bytes: () => timedMp4({ picture: { ticksPerSecond: 25_000, frames: steady(100, 1000), reordered: true } }),
    trim: kept(0.41, 3.9),
    printed: '0:04',
    frames: 88,
    seconds: 3.52,
  },
  {
    name: 'silent 25 fps cut short part-way, whole',
    bytes: () => {
      const whole = timedMp4({ picture: { ticksPerSecond: 25_000, frames: steady(250, 1000) } })
      return whole.subarray(0, whole.length - 4 * 70)
    },
    printed: '0:07',
    frames: 180,
    seconds: 7.2,
  },
  {
    name: 'a trim whose last block of sound has no whole sample in it, 0 to 3',
    bytes: () =>
      timedMp4({
        picture: { ticksPerSecond: 25_000, frames: steady(100, 1000) },
        // The block after 132,299 samples starts 12 hundredths of a sample before the cut.
        sound: { rate: 44_100, blocks: [...blocksOf(132_299 / 44_100, 44_100), 1024, 1024], editSeconds: 0.00002 },
      }),
    trim: kept(0, 3),
    printed: '0:03',
    frames: 75,
    seconds: 3,
  },
  {
    name: 'Matroska with one-frame clusters that overlap before the cut, 0 to 3.47',
    bytes: () =>
      timedMkv({
        ticksPerSecond: 1000,
        defaultFrameNanoseconds: 40_000_000,
        clusters: [[...steady(86, 40), { at: 3450 }], [{ at: 3460 }], [{ at: 3485 }]],
      }),
    trim: kept(0, 3.47),
    onEdges: kept(0, 3.49),
    printed: '0:04',
    frames: 88,
    seconds: 3.52,
  },
  {
    name: 'silent 25 fps on a clock of a thousand million ticks, shown from 300,000 seconds in',
    bytes: () => timedMp4({ picture: { ticksPerSecond: 1_000_000_000, frames: steady(100, 40_000_000), editSeconds: 300_000 } }),
    trim: kept(300_000, 300_003),
    printed: '0:03',
    frames: 75,
    seconds: 3,
  },
  {
    name: '3.3 seconds of sound joining a fifth of a second after the cut, 10 to 13.5',
    bytes: () =>
      timedMp4({
        picture: { ticksPerSecond: 25_000, frames: steady(335, 1000) },
        sound: { rate: 48_000, blocks: [158_400], editSeconds: 10.2 },
      }),
    trim: kept(10, 13.5),
    printed: '0:04',
    frames: 85,
    seconds: 3.5,
  },
  {
    name: 'a picture with no key frame before the cut, and 3.4 s of sound, 0 to 3.49',
    bytes: () =>
      timedMp4({
        picture: {
          ticksPerSecond: 1000,
          frames: framesFrom([...steady(88, 40).map(({ at }) => at), 3490], 3530),
          onlyKey: 88,
        },
        sound: { rate: 48_000, blocks: blocksOf(3.4, 48_000) },
      }),
    trim: kept(0, 3.49),
    onEdges: kept(0, 3.49),
    printed: '0:03',
    frames: 0,
    seconds: 3.4,
  },
  {
    name: 'silent HEVC, 88 frames, the first stored after the key frame and decoded',
    bytes: () => timedMp4({ picture: { ticksPerSecond: 1000, frames: steady(88, 40), leading: 'decodable' } }),
    printed: '0:04',
    frames: 88,
    seconds: 3.52,
  },
  {
    name: 'silent HEVC, 88 frames, the first stored after the key frame and dropped',
    bytes: () => timedMp4({ picture: { ticksPerSecond: 1000, frames: steady(88, 40), leading: 'skipped' } }),
    printed: '0:03',
    frames: 87,
    seconds: 3.48,
  },
  {
    name: 'HEVC with its first key frame at the cut, a dropped frame before it, and 3.4 s of sound',
    bytes: () =>
      timedMp4({
        picture: {
          ticksPerSecond: 1000,
          frames: framesFrom([0, ...steady(99, 40).map(({ at }) => at + 10)], 3970),
          leading: 'skipped',
          editSeconds: 3.48,
        },
        sound: { rate: 48_000, blocks: blocksOf(3.4, 48_000) },
      }),
    trim: kept(0, 3.49),
    onEdges: kept(0, 3.49),
    printed: '0:03',
    frames: 0,
    seconds: 3.4,
  },
  {
    name: 'silent 25 fps cut short, its last two frames stored the other way about',
    bytes: () => {
      const whole = timedMp4({
        picture: { ticksPerSecond: 1000, frames: framesFrom(steady(88, 40).map(({ at }) => at), 3490) },
        lastTwoSwapped: true,
      })
      return whole.subarray(0, whole.length - 4)
    },
    printed: '0:03',
    frames: 86,
    seconds: 3.44,
  },
  {
    name: 'a last frame four seconds long, over before the sound starts at 8 s, 0 to 11.4',
    bytes: () =>
      timedMp4({
        picture: {
          ticksPerSecond: 1000,
          frames: framesFrom(steady(77, 40).map(({ at }) => at), 76 * 40 + 4000),
          editSeconds: -0.04,
        },
        sound: { rate: 48_000, blocks: blocksOf(4, 48_000), editSeconds: 8 },
      }),
    trim: kept(0, 11.4),
    printed: '0:04',
    frames: 100,
    seconds: 4,
  },
  {
    name: 'a last frame four seconds long, and too little sound after it, 0 to 8.2',
    bytes: () =>
      timedMp4({
        picture: {
          ticksPerSecond: 1000,
          frames: framesFrom(steady(77, 40).map(({ at }) => at), 76 * 40 + 4000),
          editSeconds: -0.04,
        },
        sound: { rate: 48_000, blocks: blocksOf(4, 48_000), editSeconds: 8 },
      }),
    trim: kept(0, 8.2),
    printed: '0:04',
    frames: 100,
    seconds: 4,
  },
  {
    name: '25 fps from 15 microseconds in, and 3.25 s of sound from 0.25 s',
    bytes: () =>
      timedMp4({
        picture: { ticksPerSecond: 1_000_000, frames: steady(85, 40_000), editSeconds: 0.000015 },
        sound: { rate: 48_000, blocks: blocksOf(3.25, 48_000), editSeconds: 0.25 },
      }),
    printed: '0:04',
    frames: 85,
    seconds: 3.5,
  },
  {
    name: 'silent 25 fps cut short between its two boxes of data',
    bytes: () => {
      const whole = timedMp4({ picture: { ticksPerSecond: 1000, frames: steady(100, 40) }, firstBoxPieces: 85 })
      // The second box: its head, and fifteen frames of four bytes.
      return whole.subarray(0, whole.length - 8 - 4 * 15)
    },
    printed: '0:03',
    frames: 85,
    seconds: 3.4,
  },
  {
    name: 'HEVC whose dropped frame is the last before the cut, in the order shown, and 3.4 s of sound',
    bytes: () =>
      timedMp4({
        picture: {
          ticksPerSecond: 1000,
          frames: framesFrom([0, 40, ...steady(98, 40).map(({ at }) => at + 50)], 3970),
          leading: 'skipped',
          leadingInOrder: 1,
          editSeconds: 3.44,
        },
        sound: { rate: 48_000, blocks: blocksOf(3.4, 48_000) },
      }),
    trim: kept(0, 3.49),
    onEdges: kept(0, 3.49),
    printed: '0:03',
    frames: 87,
    seconds: 3.48,
  },
  {
    name: 'silent 25 fps cut short in a frame past the cut, stored before the last one kept, 0.04 to 3.53',
    bytes: () => {
      const whole = timedMp4({
        picture: {
          ticksPerSecond: 1000,
          frames: framesFrom([...steady(89, 40).map(({ at }) => at), 3530], 3570),
          reordered: true,
        },
        lastTwoSwapped: true,
      })
      return whole.subarray(0, whole.length - 4)
    },
    trim: kept(0.04, 3.53),
    onEdges: kept(0.04, 3.53),
    printed: '0:03',
    frames: 87,
    seconds: 3.48,
  },
  {
    name: 'HEVC with seventeen frames dropped before the cut, and 3.4 s of sound',
    bytes: () =>
      timedMp4({
        picture: {
          ticksPerSecond: 1000,
          frames: framesFrom([...steady(18, 40).map(({ at }) => at), 690], 730),
          leading: 'skipped',
          leadingInOrder: 17,
          editSeconds: 2.8,
        },
        sound: { rate: 48_000, blocks: blocksOf(3.4, 48_000) },
      }),
    trim: kept(0, 3.49),
    onEdges: kept(0, 3.49),
    printed: '0:03',
    // The key frame's 2.84 s at 60 a second, which the 10 ms before the last frame choose.
    frames: 170,
    seconds: 3.4,
  },
  {
    name: 'a part with no picture and too little sound to keep, 0 to 3',
    bytes: () =>
      timedMp4({
        picture: { ticksPerSecond: 1000, frames: steady(100, 40), editSeconds: 4 },
        sound: { rate: 48_000, blocks: blocksOf(0.2, 48_000) },
      }),
    trim: kept(0, 3),
    printed: '0:00',
    frames: 0,
    seconds: 0,
  },
  {
    name: 'silent 25 fps cut short in a frame stored fifteen places late, 0 to 3.52',
    bytes: () => {
      const whole = timedMp4({
        picture: { ticksPerSecond: 1000, frames: steady(125, 40) },
        movedLater: { piece: 72, by: 15 },
      })
      return whole.subarray(0, whole.length - 4 * (125 - 87))
    },
    trim: kept(0, 3.52),
    onEdges: kept(0, 3.52),
    printed: '0:03',
    frames: 72,
    seconds: 2.88,
  },
  {
    name: 'silent 25 fps from before zero, cut short in a frame stored sixteen places late',
    bytes: () => {
      const whole = timedMp4({
        picture: { ticksPerSecond: 1000, frames: steady(88, 40), editSeconds: -0.04 },
        movedLater: { piece: 71, by: 16 },
      })
      return whole.subarray(0, whole.length - 4)
    },
    printed: '0:03',
    frames: 71,
    seconds: 2.84,
  },
  {
    name: 'Matroska with a second cluster of sound that starts inside the first, 1 to 4.4',
    bytes: () => {
      const soundFrom = (firstAt: number, count: number) =>
        Array.from({ length: count }, (_, index) => ({ at: firstAt + index * 125, samples: 6000 }))
      return timedMkv({
        ticksPerSecond: 1000,
        defaultFrameNanoseconds: 40_000_000,
        soundRate: 48_000,
        clusters: [[...steady(125, 40), ...soundFrom(0, 10)].sort((a, b) => a.at - b.at), soundFrom(1000, 32)],
      })
    },
    trim: kept(1, 4.4),
    onEdges: kept(1, 4.4),
    printed: '0:03',
    frames: 85,
    seconds: 3.4,
  },
]

describe('the card prints the length of the video made (VH-270)', () => {
  describe.each(CASES)('$name', ({ bytes, trim, onEdges, presetId, printed, frames, orOneMore, seconds }) => {
    let job: Promise<Made> | undefined
    /** The case's one job, run by whichever test asks first. */
    const made = (): Promise<Made> => {
      if (!job) {
        keep.onEdges = onEdges ?? null
        job = make(bytes(), trim, presetId).finally(() => {
          keep.onEdges = null
        })
      }
      return job
    }
    /** The frame the trim's own rounding let in, or none. */
    const oneMore = (held: number | null): number => (orOneMore && held === frames + 1 ? 1 : 0)

    it('is taken, and prints the length it runs for', async () => {
      const { summary, reply, frames: held } = await made()
      expect({
        kind: reply.kind,
        printed: formatClockTime(summary.madeSeconds ?? Number.NaN),
        frames: held,
      }).toEqual({ kind: 'processed', printed, frames: frames + oneMore(held) })
    })

    it('is that length, to a sample of the sound', async () => {
      const { summary, frames: held } = await made()
      const runs = seconds + oneMore(held) / summary.shape.frameRate
      expect(Math.abs((summary.madeSeconds ?? Number.NaN) - runs)).toBeLessThan(1 / 44_100)
    })
  })

  it.each([
    [24, 48_000],
    [24, 44_100],
    [30, 48_000],
    [30, 44_100],
    [50, 48_000],
    [50, 44_100],
    [60, 48_000],
    [60, 44_100],
  ])('takes every half-second keep tried at %i fps with %i Hz sound', async (rate, soundRate) => {
    const bytes = timedMp4({
      picture: { ticksPerSecond: rate * 1000, frames: steady(LONGEST_KEPT_SECONDS * rate, 1000) },
      sound: { rate: soundRate, blocks: blocksOf(LONGEST_KEPT_SECONDS, soundRate) },
    })
    const wrong: string[] = []
    for (const first of [1, 7, 17, 29, 53]) {
      for (const seconds of [3.5, 4.5, 5.5]) {
        const last = first + seconds * rate
        // Asked for inside the frames, as a person types it.
        const trim = kept((first + 0.4) / rate, (last - 0.4) / rate)
        const { summary, reply, frames } = await make(bytes, trim)
        const printed = formatClockTime(summary.madeSeconds ?? Number.NaN)
        // One more where the trim's own rounding let in the frame at the cut.
        const isWhole = frames === seconds * rate || frames === seconds * rate + 1
        if (reply.kind !== 'processed' || printed !== formatClockTime(seconds) || !isWhole) {
          wrong.push(`${first} to ${last}: ${reply.kind}, ${printed}, ${frames} frames`)
        }
      }
    }
    expect(wrong).toEqual([])
  })

  it.each([24, 25, 30, 50, 60])(
    'prints the frames a silent %i fps video holds, over their rate, at every half-second keep tried',
    async (rate) => {
      const bytes = timedMp4({ picture: { ticksPerSecond: rate * 1000, frames: steady(LONGEST_KEPT_SECONDS * rate, 1000) } })
      const wrong: string[] = []
      for (const first of [0, 1, 7, 17, 29, 53]) {
        for (const seconds of [3.5, 4.5, 5.5]) {
          const last = Math.round(first + seconds * rate)
          const { summary, reply, frames } = await make(bytes, kept((first + 0.4) / rate, (last - 0.4) / rate))
          // The file's own count decides: arithmetic can cost a silent video its last frame (wish VH-270.1).
          if (reply.kind !== 'processed' || summary.madeSeconds !== (frames ?? 0) / rate) {
            wrong.push(`${first} to ${last}: ${reply.kind}, ${summary.madeSeconds} s, ${frames} frames`)
          }
        }
      }
      expect(wrong).toEqual([])
    },
  )
})

describe('the warnings, which are not the length (VH-270)', () => {
  it('still says where a sound cut short in the file stops, before the part kept, and prints that part', async () => {
    const rate = 48_000
    const whole = timedMp4({
      picture: { ticksPerSecond: 25_000, frames: steady(250, 1000) },
      sound: { rate, blocks: blocksOf(10, rate) },
      soundLast: true,
    })
    const cut = whole.subarray(0, whole.length - (10 - 4.2) * rate * 2)
    const { summary, reply, frames } = await make(cut, kept(6, 9))
    expect(summary.audioWarnings).toContainEqual({ code: 'ends-early', detail: { stopsAtSeconds: 6, endSeconds: 9 } })
    expect({ kind: reply.kind, printed: formatClockTime(summary.madeSeconds ?? 0), frames }).toEqual({
      kind: 'processed',
      printed: '0:03',
      frames: 75,
    })
  })
})
