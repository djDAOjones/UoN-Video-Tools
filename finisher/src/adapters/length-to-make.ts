/**
 * How long the job will make the video, known before it runs, for the running
 * time a Submission's card prints (VH-215, VH-270). The encode counts what it
 * fed; this finds what it will be fed, and the sum is one: `core/made-length.ts`.
 *
 * The picture is read from its packets, never decoded. A decode would say the
 * same and could take as long as the encode: some recordings have one key
 * frame in an hour. So the packets are timed as Mediabunny's ranged read and
 * its decoder time them (1.55.2, `media-sink.ts`): a frame's start put on the
 * track's clock before it is held against the cut, and its length in whole
 * microseconds.
 */

import { EncodedPacketSink, type EncodedPacket, type InputAudioTrack, type InputVideoTrack } from 'mediabunny'

import type { KeptRange } from '../../../shared/core/media/kept-range'
import { deriveSourceTimeline, type SourceTimeline } from '../../../shared/core/media/source-timeline'
import {
  cardFrameSeconds,
  contentOriginSeconds,
  madeLengthSeconds,
  pictureLengthSeconds,
  soundLengthSeconds,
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
  /** The sound to be given out, or `null` for a silent job. */
  readonly soundSeconds: number | null
}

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

/**
 * The frames the encode's picture starts and ends on, or `null` when it will
 * be given none.
 *
 * The index is asked for the last frame that starts before the cut, and one
 * read says whether its bytes are in the file. Where they are not, the file
 * was cut short inside the part kept: its packets are read once, in order, to
 * the first that is missing.
 *
 * @param range - The part kept on frame edges, as the pipeline places it;
 *   `null` for the whole file.
 * @param signal - Stops the read part-way; the caller says the cancellation.
 */
export async function keptPicture(
  track: InputVideoTrack,
  range: KeptRange | null,
  signal?: AbortSignal,
): Promise<KeptPicture | null> {
  const ticksPerSecond = await track.getTimeResolution()
  const sink = new EncodedPacketSink(track)
  // Where the encode's own read starts: the key packet the in-point falls in, or the track's first.
  const key =
    (range ? await sink.getKeyPacket(range.startSeconds, { verifyKeyPackets: true }) : null) ??
    (await sink.getFirstKeyPacket({ verifyKeyPackets: true }))
  if (!key) return null
  const first = decodedFrame(key, ticksPerSecond)
  const endSeconds = range?.endSeconds ?? Number.POSITIVE_INFINITY
  const isKept = (frame: SourceFrame): boolean => frame.timestampSeconds < endSeconds

  // A start can round to either side of the cut, so the look starts a tick past it and steps back.
  let packet = await sink.getPacket(endSeconds + 1 / ticksPerSecond, { metadataOnly: true })
  while (packet && !isKept(decodedFrame(packet, ticksPerSecond))) {
    packet = await sink.getPacket(packet.timestamp - 0.5 / ticksPerSecond, { metadataOnly: true })
  }
  if (!packet) return null
  if (await sink.getPacket(packet.timestamp)) return { first, last: decodedFrame(packet, ticksPerSecond) }

  let last: SourceFrame | null = null
  for await (const arrived of sink.packets(key)) {
    if (signal?.aborted) break
    const frame = decodedFrame(arrived, ticksPerSecond)
    if (isKept(frame) && (last === null || frame.timestampSeconds >= last.timestampSeconds)) last = frame
  }
  return last && { first, last }
}

/**
 * What the job will be fed, read as the pipeline places it: on the same range
 * and from the same origin.
 *
 * @param audioTrack - The source's sound, even where the job leaves it out:
 *   where it starts still counts towards the origin, as it does in the encode.
 * @param soundSeconds - The sound the analysis pass gave out, or `null` when
 *   the job will be a silent one.
 */
export async function keptContent(
  pictureTrack: InputVideoTrack,
  audioTrack: InputAudioTrack | null,
  range: KeptRange | null,
  soundSeconds: number | null,
  signal?: AbortSignal,
): Promise<KeptContent> {
  return {
    picture: await keptPicture(pictureTrack, range, signal),
    isTrimmed: range !== null,
    timeline: deriveSourceTimeline(
      await pictureTrack.getFirstTimestamp(),
      audioTrack ? await audioTrack.getFirstTimestamp() : null,
      range?.startSeconds ?? null,
    ),
    soundSeconds,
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
  { picture, isTrimmed, timeline, soundSeconds }: KeptContent,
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
    soundSeconds === null ? null : soundLengthSeconds(timeline.audioOffsetSeconds, soundSeconds),
  )
}
