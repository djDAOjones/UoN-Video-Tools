/**
 * What a file is, as `shared/media/inspect.ts` reports it.
 *
 * Types alone, apart from the reader that fills them: a page or a worker's
 * messages can name a report without reaching Mediabunny or the browser
 * (UVT-33).
 */

import type { ConformDecision } from './framerate'

/** The tracks a direct read of an MP4 or MOV finds, `shared/media/isobmff.ts`'s answer. */
export interface TrackScan {
  /** False when the file is not ISOBMFF at all — Matroska, WebM, or unreadable. */
  readonly scanned: boolean
  readonly videoTracks: number
  readonly audioTracks: number
  /** Subtitle, caption or text tracks. These are what Mediabunny cannot see. */
  readonly subtitleTracks: number
  /** Tracks referenced as chapters by another track (`tref` -> `chap`). */
  readonly chapterTracks: number
  /** Handler types encountered, for diagnostics. */
  readonly handlers: readonly string[]
}

export interface FrameRateReport {
  /** Mediabunny's best guess, snapped to a common rate where it is confident. */
  readonly bestGuess: number
  /** Non-null only when a single consistent rate was found. `null` means VFR. */
  readonly underlying: number | null
  readonly min: number
  readonly max: number
  readonly average: number
  readonly median: number
  /** Mediabunny's own verdict, not a threshold of ours. */
  readonly isConstant: boolean
  /** How many packets the metrics were derived from — these are probed, not exhaustive. */
  readonly probedPacketCount: number
}

export interface VideoStreamReport {
  readonly codec: string | null
  readonly codecString: string | null
  /** Dimensions as stored, before rotation or pixel-aspect correction. */
  readonly codedWidth: number
  readonly codedHeight: number
  /** Dimensions as they should be presented. This is what the output matches. */
  readonly displayWidth: number
  readonly displayHeight: number
  readonly rotation: number
  readonly durationSeconds: number
  readonly frameRate: FrameRateReport
  /** True when no single consistent rate was found — common in screen and meeting captures. */
  readonly isVariableFrameRate: boolean
  /**
   * Bits per second the video track actually carries, from its packets.
   *
   * MEASURED, not declared — the same reason the frame rate is. It is what
   * spec 6.2's never-exceed-source cap is measured against, so a container
   * claiming a bitrate it does not carry must not be able to set it. `null`
   * when the packets could not be summed.
   */
  readonly averageBitrateBps: number | null
  /** The constant rate the output will use, and what conforming to it costs. */
  readonly conform: ConformDecision
  /** Whether this browser can decode this specific configuration. */
  readonly canDecode: boolean
}

export interface AudioStreamReport {
  readonly codec: string | null
  readonly codecString: string | null
  readonly sampleRate: number
  readonly channelCount: number
  readonly durationSeconds: number
  readonly canDecode: boolean
}

export interface SourceReport {
  /** Container as detected, e.g. `MP4`, `Matroska`. */
  readonly container: string
  readonly fileSizeBytes: number
  readonly durationSeconds: number
  /**
   * Always present. A file with no video track cannot be branded or encoded,
   * so `inspectFile` rejects it rather than returning a report that
   * describes a video which is not there.
   */
  readonly video: VideoStreamReport
  /**
   * Absent is legitimate, not fatal. Spec section 5.4 lists a missing audio
   * track as an advisory warning: branding and re-encoding still work, only
   * levelling has nothing to do.
   */
  readonly audio: AudioStreamReport | null
  /**
   * Tracks Mediabunny reported. NOT the number of tracks in the file:
   * subtitle and chapter tracks are invisible to it. Named to make that
   * impossible to misread.
   */
  readonly reportedTrackCount: number
  /**
   * How many video and audio tracks the file holds.
   *
   * The output carries exactly one of each — the primary tracks this report
   * describes — so anything above one is content that will not survive, and
   * `AGENTS.md` requires saying so before processing rather than after
   * (review R-09).
   */
  readonly videoTrackCount: number
  readonly audioTrackCount: number
  /**
   * What a direct read of the container's handler types found — including the
   * tracks Mediabunny cannot see. `scanned: false` for non-ISOBMFF files,
   * where the caller must say nothing rather than guess.
   */
  readonly tracks: TrackScan
  /**
   * Whether a Matroska or WebM file's own bytes show it cut short (VH-158),
   * read here so the trim line, which shows before pre-flight, and the
   * finished video say it from one reading (VH-231). Always false for any
   * other container, which VH-139's index check covers.
   */
  readonly cutShort: boolean
}
