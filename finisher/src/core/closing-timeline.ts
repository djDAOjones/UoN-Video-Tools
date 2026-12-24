/** Where the closing sits on the output's timeline, worked out before anything is encoded. */

import type { BrandingMode } from '../config/branding'

/**
 * Where each segment sits on the output timeline, spec section 4.3 (VH-42).
 *
 * Pure, and separate from the pipeline, because this is the arithmetic that was
 * wrong: every boundary was measured against `SourceReport.durationSeconds`,
 * which is `max(video, audio)`. A source whose audio outran its picture
 * therefore put the closing where the AUDIO ended — opening a video gap with
 * nothing in it — and pushed the composite point past anything the picture
 * reached, so the build silently never appeared. None of that is visible in a
 * unit test while it lives inline in a function that needs WebCodecs to run.
 *
 * The rule: **branding boundaries are measured against the picture.** Audio
 * that outruns it keeps playing underneath, because the real closing masters
 * carry no audio of their own and truncating a lecturer's last words to match
 * the picture would be the worse error.
 */
export interface ClosingTimeline {
  /** Where the content starts. */
  readonly contentOffsetSeconds: number
  /** Where the closing card starts, on the picture's clock. */
  readonly closingOffsetSeconds: number
  /** Where the build starts within the source, for `over-picture`. */
  readonly overlayFromSeconds: number
  /**
   * Where the source's audio is treated as ending, for the boundary fade.
   *
   * NOT a truncation point, despite an earlier version of this comment saying
   * so: nothing in the audio lane stops emitting here — it feeds the whole
   * `AudioSampleSink` and then flushes. So if a closing master ever carries a
   * bed of its own AND the source audio outruns the picture, both still write
   * the same stretch of one track; pulling this back to the boundary softens
   * the overlap rather than removing it. No shipped asset does — the real
   * closings are silent — so it is a recorded limit, not a live bug. VH-23 is
   * what would create the first branding with a bed.
   */
  readonly audioEndsAtSeconds: number
  /** Whole-output length, used for progress. */
  readonly timelineSeconds: number
  /** The mode actually used, which a too-short source can downgrade. */
  readonly mode: BrandingMode
  /** True when the source was too short to run the build across. */
  readonly downgradedForShortSource: boolean
}

export function closingTimeline(options: {
  readonly videoDurationSeconds: number
  readonly audioDurationSeconds: number | null
  readonly mode: BrandingMode
  readonly openingSeconds: number
  readonly closingSeconds: number
  readonly onsetSeconds: number
  /** Whether the closing master carries an audio bed of its own. */
  readonly closingHasAudio: boolean
}): ClosingTimeline {
  const {
    videoDurationSeconds,
    audioDurationSeconds,
    openingSeconds,
    closingSeconds,
    onsetSeconds,
    closingHasAudio,
  } = options

  // A source shorter than the build has no closing second to run the build
  // across, so `over-picture` would compute a negative start. `over-freeze`
  // holds one frame under the build and needs no content length at all.
  const downgradedForShortSource =
    options.mode === 'over-picture' && videoDurationSeconds < onsetSeconds
  const mode: BrandingMode = downgradedForShortSource ? 'over-freeze' : options.mode

  // Only the freeze adds time of its own: it holds a frame under the build.
  // "over picture" plays the build across content that was going to be there
  // anyway, so it costs nothing.
  const freezeSeconds = mode === 'over-freeze' ? onsetSeconds : 0

  const contentAudioSeconds = audioDurationSeconds ?? videoDurationSeconds
  const audioEndsAtSeconds = closingHasAudio
    ? Math.min(contentAudioSeconds, videoDurationSeconds)
    : contentAudioSeconds

  return {
    contentOffsetSeconds: openingSeconds,
    closingOffsetSeconds: openingSeconds + videoDurationSeconds + freezeSeconds,
    // Clamped, so the downgrade above is a belt and this is the braces: even if
    // a caller reaches here with a short source in `over-picture`, the start is
    // never negative.
    overlayFromSeconds: Math.max(0, videoDurationSeconds - onsetSeconds),
    audioEndsAtSeconds,
    // The two tracks end independently, so the output lasts as long as the
    // LATER of them — not the audio overrun stacked on top of the closing.
    // Video ends at opening + picture + freeze + closing; audio at opening +
    // its own length. Adding them over-reported whenever audio outran the
    // picture (VH-51).
    timelineSeconds:
      openingSeconds +
      Math.max(videoDurationSeconds + freezeSeconds + closingSeconds, audioEndsAtSeconds),
    mode,
    downgradedForShortSource,
  }
}
