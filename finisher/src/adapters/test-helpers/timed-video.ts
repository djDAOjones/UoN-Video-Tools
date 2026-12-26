/**
 * MP4 and Matroska files built by hand, for the tests of how long a video
 * comes out (VH-270). `../../../../shared/media/test-helpers/` builds its files
 * with Mediabunny's writers, which choose the clock and place each frame on
 * it; here the test chooses the clock, and every frame's start and length in
 * its ticks, so a file can be a tick or a microsecond off as real ones are.
 *
 * The picture is VP9, or HEVC, in name only: a few bytes no decoder here reads
 * but for what kind of frame each is. The sound is 16-bit PCM, a quiet tone, one
 * block to a chunk, which Mediabunny decodes itself.
 */

/** One frame, in ticks of its track's clock. */
export interface Frame {
  readonly at: number
  readonly length: number
}

export interface TimedPicture {
  readonly ticksPerSecond: number
  /** In the order shown. In an MP4 each starts where the one before it ends. */
  readonly frames: readonly Frame[]
  /** Where the first frame is shown, by an edit list, as an MP4 says it: later than zero, or before it. */
  readonly editSeconds?: number
  /** Stored in decode order, two frames to be shown before each third one after it, as B-frames are. */
  readonly reordered?: true
  /**
   * An HEVC picture whose key frame is shown second, the first shown being
   * stored after it: one that can be decoded from the key frame alone, or one
   * that needs a frame the file has not got.
   */
  readonly leading?: 'decodable' | 'skipped'
  /** With `leading`: this many such frames, whose times say they are shown as they are stored, after the key frame. */
  readonly leadingInOrder?: number
  /** The one frame that is truly a key frame, whatever the index says of the others. */
  readonly onlyKey?: number
}

export interface TimedSound {
  readonly rate: number
  /** Each block's length, in samples. */
  readonly blocks: readonly number[]
  /** Where the sound starts, by an edit list. */
  readonly editSeconds?: number
}

const CHANNELS = 1
const WIDTH = 320
const HEIGHT = 180
/** A key frame each this many, the rest told from it. */
const KEY_EVERY = 25
const TONE_HZ = 440
const TONE_LEVEL = 0.1 * 32_767
/** An MP4's own clock, fine enough to give any edit here whole. */
const MOVIE_TICKS = 10_000_000

/** `count` frames of one length, back to back from zero. */
export const steady = (count: number, length: number): Frame[] =>
  Array.from({ length: count }, (_, index) => ({ at: index * length, length }))

/** Frames at `rate` a second for `seconds`, each start on the nearest tick, as a recorder writes them. */
export function framesAt(rate: number, count: number, ticksPerSecond: number): Frame[] {
  const start = (index: number) => Math.round((index * ticksPerSecond) / rate)
  return Array.from({ length: count }, (_, index) => ({
    at: start(index),
    length: start(index + 1) - start(index),
  }))
}

/** Blocks of `size` samples that hold `seconds` of sound, the last cut to fit. */
export function blocksOf(seconds: number, rate: number, size = 1024): number[] {
  const total = Math.round(seconds * rate)
  return Array.from({ length: Math.ceil(total / size) }, (_, index) =>
    Math.min(size, total - index * size),
  )
}

const u8 = (...values: number[]): Uint8Array => Uint8Array.from(values)
function u16(...values: number[]): Uint8Array {
  const view = new DataView(new ArrayBuffer(values.length * 2))
  values.forEach((value, index) => view.setUint16(index * 2, value))
  return new Uint8Array(view.buffer)
}
function u32(...values: number[]): Uint8Array {
  const view = new DataView(new ArrayBuffer(values.length * 4))
  // Two's complement, so an edit list's -1 is written as it is said.
  values.forEach((value, index) => view.setUint32(index * 4, value >>> 0))
  return new Uint8Array(view.buffer)
}
const u64 = (value: number): Uint8Array => u32(Math.floor(value / 2 ** 32), value % 2 ** 32)
const text = (value: string): Uint8Array => new TextEncoder().encode(value)
function joined(...parts: readonly Uint8Array[]): Uint8Array {
  const whole = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0))
  let at = 0
  for (const part of parts) {
    whole.set(part, at)
    at += part.length
  }
  return whole
}
const box = (name: string, ...parts: readonly Uint8Array[]): Uint8Array => {
  const content = joined(...parts)
  return joined(u32(content.length + 8), text(name), content)
}

/** A VP9 frame's first byte: its marker, and whether it is a key frame. */
const pictureBytes = (isKey: boolean): Uint8Array => u8(isKey ? 0x80 : 0x84, 0, 0, 0)

function toneBytes(fromSample: number, samples: number, rate: number): Uint8Array {
  const view = new DataView(new ArrayBuffer(samples * 2))
  for (let index = 0; index < samples; index++) {
    const level = TONE_LEVEL * Math.sin((2 * Math.PI * TONE_HZ * (fromSample + index)) / rate)
    view.setInt16(index * 2, Math.round(level), true)
  }
  return new Uint8Array(view.buffer)
}

/** Equal neighbours counted, as an MP4's tables hold them. */
function runs(values: readonly number[]): [count: number, value: number][] {
  const counted: [number, number][] = []
  for (const value of values) {
    const last = counted.at(-1)
    if (last?.[1] === value) last[0]++
    else counted.push([1, value])
  }
  return counted
}

/** One stored piece of a track: its bytes, and when it is shown, to interleave by. */
interface Piece {
  readonly seconds: number
  readonly bytes: Uint8Array
}

interface Mp4Track {
  readonly handler: 'vide' | 'soun'
  readonly ticksPerSecond: number
  readonly editSeconds: number
  readonly entry: Uint8Array
  /** `stts`, `ctts` and `stss`, as the track needs them. */
  readonly timing: readonly Uint8Array[]
  readonly samplesPerPiece: readonly number[]
  readonly sizes: Uint8Array
  readonly pieces: readonly Piece[]
}

const table = (name: string, entries: readonly (readonly number[])[]): Uint8Array =>
  box(name, u32(0, entries.length), ...entries.map((entry) => u32(...entry)))

/** HEVC's own types of picture: its header's first byte. */
const HEVC_HEADER = { idr: 19 << 1, cra: 21 << 1, trailing: 1 << 1, decodable: 6 << 1, skipped: 8 << 1 } as const

/** An HEVC frame, its one unit's length first. */
const hevcBytes = (type: keyof typeof HEVC_HEADER): Uint8Array => u8(0, 0, 0, 2, HEVC_HEADER[type], 1)

/** The order frames are stored in: as shown, the second first, or each third before the two it is needed by. */
function decodeOrder(picture: TimedPicture): number[] {
  const shown = picture.frames.map((_, index) => index)
  if (picture.leading && !picture.leadingInOrder) return [1, 0, ...shown.slice(2)]
  if (!picture.reordered) return shown
  const stored = [0]
  for (let index = 1; index < shown.length; index += 3) {
    const group = shown.slice(index, index + 3)
    const last = group.pop()
    if (last !== undefined) stored.push(last, ...group)
  }
  return stored
}

function pictureTrack(picture: TimedPicture): Mp4Track {
  const { frames, ticksPerSecond, editSeconds = 0, leading, onlyKey } = picture
  const order = decodeOrder(picture)
  const isOffset = order.some((shown, stored) => shown !== stored)
  const isKey = (stored: number) => (picture.reordered ? stored === 0 : stored % KEY_EVERY === 0)
  const saysKey = (stored: number) => isKey(stored) || stored === onlyKey
  const bytesOf = (stored: number): Uint8Array => {
    if (!leading) return pictureBytes(onlyKey === undefined ? isKey(stored) : stored === onlyKey)
    if (stored === 0) return hevcBytes(leading === 'decodable' ? 'idr' : 'cra')
    if (stored <= (picture.leadingInOrder ?? 1)) return hevcBytes(leading)
    return hevcBytes(isKey(stored) ? 'idr' : 'trailing')
  }
  // Decode times run on the shown frames' own steps, so only the offsets tell the order apart.
  const offsets = order.map((shown, stored) => frames[shown]!.at - frames[stored]!.at)
  return {
    handler: 'vide',
    ticksPerSecond,
    editSeconds,
    entry: box(
      leading ? 'hvc1' : 'vp09',
      u8(0, 0, 0, 0, 0, 0),
      u16(1),
      new Uint8Array(16),
      u16(WIDTH, HEIGHT),
      new Uint8Array(50),
      leading
        ? // Main profile, units with four-byte lengths, and no parameter sets.
          box('hvcC', u8(1, 1, 0x60, 0, 0, 0, 0x90, 0, 0, 0, 0, 0, 93, 0xf0, 0, 0xfc, 0xfd, 0xf8, 0xf8, 0, 0, 0x0f, 0))
        : box('vpcC', u32(0x01000000), u8(0, 10, 0x82, 1, 1, 1, 0, 0)),
    ),
    timing: [
      table('stts', runs(frames.map(({ length }) => length))),
      ...(isOffset ? [box('ctts', u32(0x01000000), u32(offsets.length), ...offsets.map((offset) => u32(1, offset)))] : []),
      table('stss', order.flatMap((_, stored) => (saysKey(stored) ? [[stored + 1]] : []))),
    ],
    samplesPerPiece: frames.map(() => 1),
    sizes: box('stsz', u32(0, bytesOf(0).length, frames.length)),
    pieces: order.map((_, stored) => ({
      seconds: frames[stored]!.at / ticksPerSecond + editSeconds,
      bytes: bytesOf(stored),
    })),
  }
}

function soundTrack({ rate, blocks, editSeconds = 0 }: TimedSound): Mp4Track {
  let from = 0
  const pieces = blocks.map((samples) => {
    const piece = { seconds: from / rate + editSeconds, bytes: toneBytes(from, samples, rate) }
    from += samples
    return piece
  })
  return {
    handler: 'soun',
    ticksPerSecond: rate,
    editSeconds,
    entry: box('sowt', u8(0, 0, 0, 0, 0, 0), u16(1, 0, 0, 0, 0, CHANNELS, 16, 0, 0), u32(rate * 0x10000)),
    timing: [table('stts', [[from, 1]])],
    samplesPerPiece: blocks,
    sizes: box('stsz', u32(0, 2 * CHANNELS, from)),
    pieces,
  }
}

function trackBox(track: Mp4Track, id: number, offsets: readonly number[]): Uint8Array {
  const { ticksPerSecond, editSeconds } = track
  const matrix = u32(0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000)
  // Each edit's length and start in 64 bits: a picture can be shown from days in.
  const edits: Uint8Array[] = []
  if (editSeconds > 0) edits.push(joined(u64(Math.round(editSeconds * MOVIE_TICKS)), u32(-1, -1, 0x10000)))
  edits.push(joined(u64(MOVIE_TICKS), u64(editSeconds < 0 ? Math.round(-editSeconds * ticksPerSecond) : 0), u32(0x10000)))
  let piece = 1
  const chunks = runs(track.samplesPerPiece).map(([count, samples]) => {
    const entry = [piece, samples, 1]
    piece += count
    return entry
  })
  return box(
    'trak',
    box('tkhd', u32(7, 0, 0, id, 0, 0, 0, 0), u16(0, 0, 0, 0), matrix, u32(WIDTH * 0x10000, HEIGHT * 0x10000)),
    box('edts', box('elst', u32(0x01000000, edits.length), ...edits)),
    box(
      'mdia',
      box('mdhd', u32(0, 0, 0, ticksPerSecond, 0), u16(0x55c4, 0)),
      box('hdlr', u32(0, 0), text(track.handler), u32(0, 0, 0), u8(0)),
      box(
        'minf',
        box('stbl', box('stsd', u32(0, 1), track.entry), ...track.timing, table('stsc', chunks), track.sizes, table('stco', offsets.map((offset) => [offset]))),
      ),
    ),
  )
}

/**
 * An MP4 with its index first, picture and sound interleaved as a recording
 * is, or the sound's data after all of the picture's, so that bytes cut off
 * the end take the sound alone.
 */
export function timedMp4(options: {
  readonly picture: TimedPicture
  readonly sound?: TimedSound
  readonly soundLast?: true
  /** The picture's last two frames stored the other way about; the index still says which is which. */
  readonly lastTwoSwapped?: true
  /** One stored piece put after others that come after it: which, and how many. The index still says where it is. */
  readonly movedLater?: { readonly piece: number; readonly by: number }
  /** How many stored pieces the first of two data boxes holds; with none given, one box holds all. */
  readonly firstBoxPieces?: number
}): Uint8Array {
  const tracks = [pictureTrack(options.picture), ...(options.sound ? [soundTrack(options.sound)] : [])]
  const stored = tracks
    .flatMap((track, index) => track.pieces.map((piece, order) => ({ ...piece, index, order })))
    .sort((a, b) => (options.soundLast ? a.index - b.index : 0) || a.seconds - b.seconds || a.index - b.index)
  if (options.lastTwoSwapped) stored.push(...stored.splice(-2).reverse())
  if (options.movedLater) {
    const { piece, by } = options.movedLater
    stored.splice(piece + by, 0, ...stored.splice(piece, 1))
  }
  const moov = (dataAt: number): Uint8Array => {
    const offsets: number[][] = tracks.map(() => [])
    let at = dataAt
    for (const [place, { index, order, bytes }] of stored.entries()) {
      if (place === options.firstBoxPieces) at += 8
      offsets[index]![order] = at
      at += bytes.length
    }
    return box(
      'moov',
      box('mvhd', u32(0, 0, 0, MOVIE_TICKS, 0, 0x10000), new Uint8Array(76)),
      ...tracks.map((track, index) => trackBox(track, index + 1, offsets[index]!)),
    )
  }
  // HEVC's own brand as recorders write it, which also puts letters where a careless reader looks for its lengths.
  const head = box('ftyp', text('isom'), u32(0), text('isom'), ...(options.picture.leading ? [text('hvc1')] : []))
  // Its size does not turn on the offsets in it, so it is made twice.
  const dataAt = head.length + moov(0).length + 8
  const data = stored.map(({ bytes }) => bytes)
  const { firstBoxPieces = data.length } = options
  const second = data.slice(firstBoxPieces)
  return joined(
    head,
    moov(dataAt),
    box('mdat', ...data.slice(0, firstBoxPieces)),
    ...(second.length > 0 ? [box('mdat', ...second)] : []),
  )
}

/** An EBML element: its ID as written, its size in eight bytes, its content. */
function element(id: number, ...parts: readonly Uint8Array[]): Uint8Array {
  const content = joined(...parts)
  const idBytes = u32(id)
  return joined(idBytes.subarray(idBytes.findIndex((byte) => byte !== 0)), u8(0x01, 0, 0, 0), u32(content.length), content)
}
const float64 = (value: number): Uint8Array => {
  const view = new DataView(new ArrayBuffer(8))
  view.setFloat64(0, value)
  return new Uint8Array(view.buffer)
}

/** A block of a cluster: a frame, two laced frames, or samples of sound. */
export type MkvBlock =
  | { readonly at: number; readonly laced?: true }
  | { readonly at: number; readonly samples: number }

/**
 * A Matroska file of the clusters given, each block at its tick. A frame
 * lasts to the next in its cluster, and the last for the default length, as
 * Matroska has it.
 */
export function timedMkv(options: {
  readonly ticksPerSecond: number
  readonly defaultFrameNanoseconds: number
  readonly soundRate?: number
  readonly clusters: readonly (readonly MkvBlock[])[]
}): Uint8Array {
  const { ticksPerSecond, soundRate } = options
  let fromSample = 0
  const clusters = options.clusters.map((blocks) => {
    const start = Math.min(...blocks.map(({ at }) => at))
    let isFirstFrame = true
    return element(
      0x1f43b675,
      element(0xe7, u32(start)),
      ...blocks.map((block) => {
        if ('samples' in block) {
          const bytes = toneBytes(fromSample, block.samples, soundRate!)
          fromSample += block.samples
          return element(0xa3, u8(0x82), u16(block.at - start), u8(0x80), bytes)
        }
        const isKey = isFirstFrame
        isFirstFrame = false
        const frame = pictureBytes(isKey)
        // Fixed-size lacing: a count less one, then the frames.
        const content = block.laced ? joined(u8(1), frame, pictureBytes(true)) : frame
        return element(0xa3, u8(0x81), u16(block.at - start), u8((isKey ? 0x80 : 0) | (block.laced ? 0x04 : 0)), content)
      }),
    )
  })
  const picture = element(
    0xae,
    element(0xd7, u8(1)),
    element(0x73c5, u8(1)),
    element(0x83, u8(1)),
    element(0x86, text('V_VP9')),
    element(0x23e383, u32(options.defaultFrameNanoseconds)),
    element(0xe0, element(0xb0, u16(WIDTH)), element(0xba, u16(HEIGHT))),
  )
  const sound =
    soundRate === undefined
      ? []
      : [
          element(
            0xae,
            element(0xd7, u8(2)),
            element(0x73c5, u8(2)),
            element(0x83, u8(2)),
            element(0x86, text('A_PCM/INT/LIT')),
            element(0xe1, element(0xb5, float64(soundRate)), element(0x9f, u8(CHANNELS)), element(0x6264, u8(16))),
          ),
        ]
  return joined(
    element(0x1a45dfa3, element(0x4282, text('matroska')), element(0x4287, u8(4)), element(0x4285, u8(2))),
    element(
      0x18538067,
      element(0x1549a966, element(0x2ad7b1, u32(1e9 / ticksPerSecond))),
      element(0x1654ae6b, picture, ...sound),
      ...clusters,
    ),
  )
}
