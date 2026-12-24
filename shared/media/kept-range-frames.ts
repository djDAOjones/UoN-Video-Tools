import { EncodedPacketSink, type InputVideoTrack } from 'mediabunny'

import { snapKeptRangeToFrames, type FrameSpan, type KeptRange } from '../core/media/kept-range'

/**
 * A kept range with each cut on the edge of the frame it falls in, so the
 * sound and the picture start and stop on the same instant (VH-95). Packet
 * metadata only: nothing is decoded to find them. Pre-flight's sound pass
 * takes the same range as the job, so both judge the same sound (VH-185).
 */
export async function keptRangeOnFrames(
  videoTrack: InputVideoTrack,
  requested: KeptRange,
): Promise<KeptRange> {
  const packets = new EncodedPacketSink(videoTrack)
  const frameAt = async (seconds: number): Promise<FrameSpan | null> => {
    const packet = await packets.getPacket(seconds, { metadataOnly: true })
    return packet ? { timestampSeconds: packet.timestamp, durationSeconds: packet.duration } : null
  }
  return snapKeptRangeToFrames(
    requested,
    await frameAt(requested.startSeconds),
    await frameAt(requested.endSeconds),
  )
}
