/**
 * How long the job will make the video, known before it runs, for the running
 * time a Submission's card prints (VH-215, VH-270). The encode counts what it
 * fed; this finds what it will be fed, and the sum is one: `core/made-length.ts`.
 *
 * The picture is read from its packets, not decoded. A decode would say the
 * same and could take as long as the encode: some recordings have one key
 * frame in an hour. So the packets are walked in the order Mediabunny's ranged
 * read takes them, from the key packet it starts at, and timed as its decoder
 * times them (1.55.2, `media-sink.ts`): a frame's start put on the track's
 * clock before it is held against the cut, and its length in whole
 * microseconds. A look by time alone will not do: blocks can overlap, and the
 * index then names one the read has already gone past.
 */

import {
  EncodedPacketSink,
  IsobmffInputFormat,
  VideoSampleSink,
  type EncodedPacket,
  type InputAudioTrack,
  type InputVideoTrack,
} from 'mediabunny'

import type { KeptRange } from '../../../shared/core/media/kept-range'
import { deriveSourceTimeline, type SourceTimeline } from '../../../shared/core/media/source-timeline'
import { OUTPUT_SAMPLE_RATE } from '../config/presets'
import {
  cardFrameSeconds,
  contentOriginSeconds,
  madeLengthSeconds,
  pictureLengthSeconds,
  soundLengthSeconds,
  type GivenSound,
  type SourceFrame,
} from '../core/made-length'
import { titleCardSpan } from '../core/title-card-job'

/** The first and last frames the encode's picture will be given. */
interface KeptPicture {
  readonly first: SourceFrame
  readonly last: SourceFrame
}

/** What the length is counted from, all of it known from the source and the trim. */
export interface KeptContent {
  readonly picture: KeptPicture | null
  readonly isTrimmed: boolean
  readonly timeline: SourceTimeline
  /** The sound to be given out, in samples, or `null` for a silent job. */
  readonly sound: GivenSound | null
}

/** The most frames H.264 or HEVC lets be stored before one that is shown ahead of them. */
const MOST_FRAMES_REORDERED = 16

const MICROSECONDS_PER_SECOND = 1_000_000

/**
 * Whether a decoded frame's start comes back in whole microseconds, not as the
 * file gives it: in Safari and what is built on it, where Mediabunny keeps the
 * browser's own time. Mediabunny's own test, which it does not export.
 */
function startsInMicroseconds(): boolean {
  if (typeof navigator === 'undefined') return false
  const { userAgent } = navigator
  return (
    (/AppleWebKit/.test(userAgent) && !/Chrome/.test(userAgent)) || /\b(iPad|iPhone|iPod)\b/.test(userAgent)
  )
}

const wholeMicroseconds = (seconds: number): number =>
  Math.trunc(MICROSECONDS_PER_SECOND * seconds) / MICROSECONDS_PER_SECOND

/** The frame a packet decodes to, timed as the decoder gives it back. */
function decodedFrame(packet: EncodedPacket, ticksPerSecond: number): SourceFrame {
  const onTick = (seconds: number): number => Math.round(seconds * ticksPerSecond) / ticksPerSecond
  const start = startsInMicroseconds() ? wholeMicroseconds(packet.timestamp) : packet.timestamp
  return { timestampSeconds: onTick(start), durationSeconds: onTick(wholeMicroseconds(packet.duration)) }
}

const BOX_HEAD_BYTES = 8
const LONG_BOX_HEAD_BYTES = 16

/**
 * Whether an MP4 or QuickTime file stops before its own boxes do, so that a
 * packet its index names may not be in it. The last packet's own bytes will
 * not say: a file need not store its packets in order. A box that gives no
 * length, or bytes that are no box, count as cut: the walk is then slower and
 * still right.
 */
async function isCutShort(file: Blob, signal: AbortSignal | undefined): Promise<boolean> {
  let at = 0
  while (at + BOX_HEAD_BYTES <= file.size) {
    if (signal?.aborted) return true
    const head = new DataView(await file.slice(at, at + LONG_BOX_HEAD_BYTES).arrayBuffer())
    // A length of one says that the length itself follows, in eight bytes.
    const isLong = head.getUint32(0) === 1 && head.byteLength === LONG_BOX_HEAD_BYTES
    const length = isLong ? Number(head.getBigUint64(BOX_HEAD_BYTES)) : head.getUint32(0)
    if (length < BOX_HEAD_BYTES) return true
    at += length
  }
  return at !== file.size
}

/**
 * Walks the packets from `key` in the order stored, to where none still to
 * come can be shown before the cut. `null` when none is kept, or on a cancel.
 */
async function walkPackets(
  packets: AsyncIterable<EncodedPacket>,
  key: SourceFrame,
  ticksPerSecond: number,
  endSeconds: number,
  signal: AbortSignal | undefined,
): Promise<KeptPicture | null> {
  let first = key
  let last: SourceFrame | null = null
  let walked = 0
  let pastTheCut = 0
  for await (const packet of packets) {
    if (signal?.aborted) return null
    const frame = decodedFrame(packet, ticksPerSecond)
    if (walked++ <= MOST_FRAMES_REORDERED && frame.timestampSeconds < first.timestampSeconds) first = frame
    if (frame.timestampSeconds >= endSeconds) {
      if (++pastTheCut > MOST_FRAMES_REORDERED) break
    } else if (last === null || frame.timestampSeconds >= last.timestampSeconds) {
      last = frame
    }
  }
  return last && { first, last }
}

/**
 * The picture as the decoder itself gives it: its first frame, and its last
 * where `toTheEnd` asks for it. `null` where it gives none.
 */
async function decodedPicture(
  track: InputVideoTrack,
  range: KeptRange | null,
  toTheEnd: boolean,
): Promise<KeptPicture | null> {
  const sink = new VideoSampleSink(track)
  const given: SourceFrame[] = []
  for await (const sample of range ? sink.samples(range.startSeconds, range.endSeconds) : sink.samples()) {
    given.push({ timestampSeconds: sample.timestamp, durationSeconds: sample.duration })
    sample.close()
    if (!toTheEnd) break
  }
  const [first] = given
  const last = given.at(-1)
  return first && last ? { first, last } : null
}

/**
 * The frames the encode's picture starts and ends on, or `null` when it will
 * be given none.
 *
 * The index alone is walked, unless the file was cut short: then the packets
 * are read with their bytes, and the walk ends at the first that is missing,
 * as the encode's read does. A Matroska file has no index of its frames, so
 * its walk finds only those that arrived.
 *
 * @param file - The file `track` is read from.
 * @param range - The part kept on frame edges, as the pipeline places it;
 *   `null` for the whole file.
 * @param signal - Stops the read part-way; the caller says the cancellation.
 */
export async function keptPicture(
  track: InputVideoTrack,
  file: Blob,
  range: KeptRange | null,
  signal?: AbortSignal,
): Promise<KeptPicture | null> {
  const ticksPerSecond = await track.getTimeResolution()
  const sink = new EncodedPacketSink(track)
  // Where the encode's own read starts: the key packet the in-point falls in, or the track's first.
  const keyPacket =
    (range ? await sink.getKeyPacket(range.startSeconds, { verifyKeyPackets: true }) : null) ??
    (await sink.getFirstKeyPacket({ verifyKeyPackets: true }))
  if (!keyPacket) return null
  const key = decodedFrame(keyPacket, ticksPerSecond)
  const isIndexed = (await track.input.getFormat()) instanceof IsobmffInputFormat
  const metadataOnly = !isIndexed || !(await isCutShort(file, signal))
  const walked = await walkPackets(
    sink.packets(keyPacket, undefined, { metadataOnly }),
    key,
    ticksPerSecond,
    range?.endSeconds ?? Number.POSITIVE_INFINITY,
    signal,
  )
  if (!walked || walked.first.timestampSeconds >= key.timestampSeconds) return walked

  // A frame stored after the first key and shown before it may be decoded or
  // dropped, by what it was made from: only the decoder says. It matters where
  // it would be the first, since a whole file is placed from that frame and a
  // trim from its cut; or where nothing but such frames is kept.
  const isAllLed = walked.last.timestampSeconds < key.timestampSeconds
  if (range !== null && !isAllLed) return walked
  try {
    const decoded = await decodedPicture(track, range, isAllLed)
    return decoded && (isAllLed ? decoded : { first: decoded.first, last: walked.last })
  } catch {
    // A picture this browser cannot decode: pre-flight says so itself, and there is no job to count.
    return walked
  }
}

/** Sound as the analysis pass gives it, in seconds, back in the whole samples it counted. */
async function samplesOf(track: InputAudioTrack, seconds: number): Promise<GivenSound> {
  const sampleRate = await track.getSampleRate()
  return { samples: Math.round(seconds * sampleRate), sampleRate }
}

/**
 * What the job will be fed, read as the pipeline places it: on the same range
 * and from the same origin.
 *
 * @param file - The file both tracks are read from.
 * @param audioTrack - The source's sound, even where the job leaves it out:
 *   where it starts still counts towards the origin, as it does in the encode.
 * @param soundSeconds - The sound the analysis pass gave out, or `null` when
 *   the job will be a silent one.
 */
export async function keptContent(
  file: Blob,
  pictureTrack: InputVideoTrack,
  audioTrack: InputAudioTrack | null,
  range: KeptRange | null,
  soundSeconds: number | null,
  signal?: AbortSignal,
): Promise<KeptContent> {
  return {
    picture: await keptPicture(pictureTrack, file, range, signal),
    isTrimmed: range !== null,
    timeline: deriveSourceTimeline(
      await pictureTrack.getFirstTimestamp(),
      audioTrack ? await audioTrack.getFirstTimestamp() : null,
      range?.startSeconds ?? null,
    ),
    sound:
      audioTrack && soundSeconds !== null ? await samplesOf(audioTrack, soundSeconds) : null,
  }
}

/**
 * The length the job will make at the output's frame rate.
 *
 * With the title card before it, since only a card prints it, and never an
 * opening, which no build has: which place a frame falls in can turn on the
 * last digit of its time, the card's length included.
 *
 * @param videoDelaySeconds - The sound encoder's own delay, by which the
 *   encode moves the picture later (VH-55); zero for a silent job.
 */
export function lengthToMake(
  { picture, isTrimmed, timeline, sound }: KeptContent,
  frameRate: number,
  videoDelaySeconds: number,
): number | null {
  const card = titleCardSpan(frameRate)
  return madeLengthSeconds(
    picture &&
      pictureLengthSeconds(
        picture.last,
        {
          originSeconds: contentOriginSeconds(timeline.originSeconds, isTrimmed, picture.first.timestampSeconds),
          contentOffsetSeconds: card.durationSeconds,
          videoDelaySeconds,
        },
        frameRate,
        cardFrameSeconds(card.frames - 1, frameRate, 0, videoDelaySeconds),
      ),
    sound &&
      soundLengthSeconds(sound, timeline.audioOffsetSeconds, card.durationSeconds, OUTPUT_SAMPLE_RATE),
  )
}
