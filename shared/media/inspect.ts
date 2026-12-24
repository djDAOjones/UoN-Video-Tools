/**
 * Turns a chosen file into an honest report of what it actually is.
 *
 * "Honest" is doing work in that sentence. Mediabunny exposes video and audio
 * tracks only — it cannot see subtitle or chapter tracks at all, verified by
 * round-trip (see the Finisher's `project/engineering.md` -> "Known constraints in the
 * dependency").
 * So this module reports what it can see and says nothing about what it
 * cannot; detecting those needs the ISOBMFF handler scan in VH-9. A report
 * that quietly implied "no subtitles" would be worse than one that stays
 * silent.
 */

import { BlobSource, Input, type InputFormat } from 'mediabunny'

import { errorKind } from '../core/error-kind'
import { log } from '../core/logger'
import { conformCost, type StandardFrameRates } from '../core/media/framerate'
import type { AudioStreamReport, SourceReport, VideoStreamReport } from '../core/media/source-report'
import { UnreadableFileError, type UnreadableReason } from '../core/media/unreadable-file'
import { throwIfAborted } from './abort'
import { scanTrackHandlers } from './isobmff'
import { matroskaCutShort, type MatroskaCutSettings } from './matroska-cut'

/** The tool's own settings and words for reading a file (UVT-33). */
export interface InspectSettings {
  /**
   * The containers the tool accepts, rather than Mediabunny's `ALL_FORMATS`.
   *
   * Two reasons. `ALL_FORMATS` defeats tree-shaking and pulls every demuxer
   * Mediabunny has — HLS, Ogg, FLAC, ADTS, MPEG-TS — adding roughly 300 kB to
   * a worker's bundle. And advertising that we can read a format we cannot
   * then process is a promise broken later rather than a clear refusal now.
   */
  readonly formats: readonly InputFormat[]
  /** The rates the output may be conformed to. */
  readonly standardFrameRates: StandardFrameRates
  /** How a Matroska or WebM file cut short is told. */
  readonly matroskaCut: MatroskaCutSettings
  /**
   * What an unreadable file's error says, by its reason. The tool's words:
   * they name the formats it accepts and what it is for.
   */
  readonly unreadableMessages: Readonly<Record<UnreadableReason, string>>
}

/**
 * Opens a file for reading with the formats the tool accepts.
 *
 * Every caller must pass the same list: a reader that
 * accepts more than the pipeline can process would let a file through
 * inspection only to fail later.
 */
export function openInput(file: Blob, formats: readonly InputFormat[]): Input {
  return new Input({ formats: [...formats], source: new BlobSource(file) })
}

/** `canDecode()` reaches for WebCodecs; treat any failure as "no", never as a crash. */
async function safeCanDecode(track: { canDecode(): Promise<boolean> }): Promise<boolean> {
  try {
    return await track.canDecode()
  } catch (cause) {
    log.warn('inspect', 'decode support check failed', {
      reason: errorKind(cause),
    })
    return false
  }
}

/**
 * Reads a file's structure without decoding it.
 *
 * @param file - The user's chosen file. Opened read-only; never modified.
 * @param settings - The tool's formats, rates, limits and words.
 * @param options.frameRateProbePackets - How many packets to examine when
 *   deriving frame-rate metrics. More is more certain and slower. The default
 *   leaves Mediabunny's own choice alone.
 * @param options.signal - Checked at each seam. Mediabunny's packet walk takes
 *   no signal of its own, so cancellation is granular to the step rather than
 *   to the packet — but a cancelled inspection stops at the next boundary and
 *   raises `CancelledError` instead of returning a report nobody asked for any
 *   more (VH-57).
 */
export async function inspectFile(
  file: Blob,
  settings: InspectSettings,
  options: { readonly frameRateProbePackets?: number; readonly signal?: AbortSignal } = {},
): Promise<SourceReport> {
  const input = openInput(file, settings.formats)
  const { signal } = options
  throwIfAborted(signal)

  let container: string
  try {
    const format = await input.getFormat()
    container = format.name
  } catch (cause) {
    throw new UnreadableFileError('not-a-video', settings.unreadableMessages['not-a-video'], cause)
  }

  const [videoTracks, audioTracks, allTracks, tracks, videoTrack, audioTrack] = await Promise.all([
    input.getVideoTracks(),
    input.getAudioTracks(),
    input.getTracks(),
    // Runs alongside, never instead of, the demux. A failed scan costs a
    // warning we cannot give; it must never cost the inspection.
    scanTrackHandlers(file),
    // The PRIMARY tracks, not the first ones. Mediabunny picks a primary by
    // position, disposition, bitrate and pairing with the primary video track,
    // so on a file with two sound tracks `getAudioTracks()[0]` and
    // `getPrimaryAudioTrack()` are not the same track — and the pipeline uses
    // the second. Inspecting one and encoding the other means the loudness
    // plan, the warnings and the pre-flight all describe audio the user will
    // not hear (review R-09).
    input.getPrimaryVideoTrack(),
    input.getPrimaryAudioTrack(),
  ])

  throwIfAborted(signal)

  if (!videoTrack) {
    // Reached by a truncated or header-only file as readily as by a genuine
    // audio-only one: the container parses, and there is simply nothing in it.
    // Reporting that as a successful read of a zero-length video would be a
    // lie the rest of the pipeline then acts on.
    const reason = audioTrack ? 'sound-only' : 'no-tracks'
    throw new UnreadableFileError(reason, settings.unreadableMessages[reason])
  }

  const video: VideoStreamReport = await (async () => {
    const [
      codec,
      codecString,
      codedWidth,
      codedHeight,
      displayWidth,
      displayHeight,
      rotation,
      durationSeconds,
      metrics,
      packetStats,
      canDecode,
    ] = await Promise.all([
      videoTrack.getCodec(),
      videoTrack.getCodecParameterString(),
      videoTrack.getCodedWidth(),
      videoTrack.getCodedHeight(),
      videoTrack.getDisplayWidth(),
      videoTrack.getDisplayHeight(),
      videoTrack.getRotation(),
      videoTrack.computeDuration(),
      videoTrack.computeFrameRateMetrics(
        options.frameRateProbePackets === undefined
          ? undefined
          : { targetPacketCount: options.frameRateProbePackets },
      ),
      // Same packet walk the frame-rate metrics do, and the same probe budget.
      // A failure here costs the never-exceed-source cap, not the job.
      videoTrack.computePacketStats(options.frameRateProbePackets).catch(() => null),
      safeCanDecode(videoTrack),
    ])

    // Prefer the rate Mediabunny is confident about; fall back to its best
    // guess when the source is variable.
    const measured = metrics.underlyingFrameRate ?? metrics.bestGuessFrameRate

    return {
      codec,
      codecString,
      codedWidth,
      codedHeight,
      displayWidth,
      displayHeight,
      rotation,
      durationSeconds,
      frameRate: {
        bestGuess: metrics.bestGuessFrameRate,
        underlying: metrics.underlyingFrameRate,
        min: metrics.minFrameRate,
        max: metrics.maxFrameRate,
        average: metrics.averageFrameRate,
        median: metrics.medianFrameRate,
        isConstant: metrics.frameRateIsConstant,
        probedPacketCount: metrics.probedPacketCount,
      },
      isVariableFrameRate: !metrics.frameRateIsConstant,
      averageBitrateBps:
        packetStats && Number.isFinite(packetStats.averageBitrate) && packetStats.averageBitrate > 0
          ? packetStats.averageBitrate
          : null,
      conform: conformCost(measured, settings.standardFrameRates),
      canDecode,
    } satisfies VideoStreamReport
  })()

  const audio: AudioStreamReport | null = audioTrack
    ? await (async () => {
        const [codec, codecString, sampleRate, channelCount, durationSeconds, canDecode] =
          await Promise.all([
            audioTrack.getCodec(),
            audioTrack.getCodecParameterString(),
            audioTrack.getSampleRate(),
            audioTrack.getNumberOfChannels(),
            audioTrack.computeDuration(),
            safeCanDecode(audioTrack),
          ])
        return {
          codec,
          codecString,
          sampleRate,
          channelCount,
          durationSeconds,
          canDecode,
        } satisfies AudioStreamReport
      })()
    : null

  // A few bytes at each end, never the file, and nothing read for any other
  // container (VH-158): once per step, so pre-flight reads it from here
  // rather than again (VH-82, VH-231).
  const cutShort = await matroskaCutShort(file, container, input, settings.matroskaCut)
  throwIfAborted(signal)

  const report: SourceReport = {
    container,
    fileSizeBytes: file.size,
    durationSeconds: Math.max(video?.durationSeconds ?? 0, audio?.durationSeconds ?? 0),
    video,
    audio,
    reportedTrackCount: allTracks.length,
    videoTrackCount: videoTracks.length,
    audioTrackCount: audioTracks.length,
    tracks,
    cutShort,
  }

  // Deliberately logs characteristics and not the filename — see the Finisher's
  // DEV-INFRASTRUCTURE.md -> "Redaction".
  log.info('inspect', 'source inspected', {
    container,
    durationSeconds: report.durationSeconds,
    videoCodec: video?.codec ?? null,
    resolution: video ? `${video.displayWidth}x${video.displayHeight}` : null,
    frameRate: video?.frameRate.bestGuess ?? null,
    variableFrameRate: video?.isVariableFrameRate ?? null,
    audioCodec: audio?.codec ?? null,
    channels: audio?.channelCount ?? null,
    subtitleTracks: tracks.scanned ? tracks.subtitleTracks : null,
    chapterTracks: tracks.scanned ? tracks.chapterTracks : null,
    videoTracks: videoTracks.length,
    audioTracks: audioTracks.length,
  })

  return report
}
