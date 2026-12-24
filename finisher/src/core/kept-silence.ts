/**
 * When the part kept holds too little sound to level, and what a pass then
 * gives. Kept apart from `audio-plan.ts`, so the warnings can name it without
 * reaching Mediabunny (VH-250).
 */

import type { AudioAnalysis } from '../../../shared/core/audio/analyse'
import { BLOCK_SECONDS } from '../../../shared/core/audio/loudness'
import type { KeptRange } from '../../../shared/core/media/kept-range'

/**
 * What a pass gives when the part kept holds too little sound to level
 * (VH-185), whether a trim kept it or the whole video is kept (VH-213): the
 * job is a silent one. Where the sound decoded there ends is still said, so a
 * sliver that decoded whole is never told as a file that stops early (VH-139).
 */
export interface KeptSilence {
  readonly silent: true
  /** Where the last sound decoded in the part kept ends, or `null` when none decoded. */
  readonly decodedEndSeconds: number | null
  /**
   * Present when nothing was trimmed, so the part kept is the whole video
   * (VH-213): its way forward is not a trim's, and it is worded apart.
   */
  readonly whole?: true
}

/**
 * Whether the part kept holds too little sound to level: less than one of the
 * meter's gating blocks, so no block can be measured and the part's loudness
 * is no number at all. A sliver of a late sound — 22 ms of priming kept
 * before a cut (VH-139.6) — is a silent part, not one the output check
 * refuses after the whole encode (VH-185). The same for an untrimmed video,
 * whose part kept is the whole (VH-213). Decoded sound decides: the silence
 * that fills a gap is never counted as sound.
 */
export function keptTooLittleSound(
  traversal: { readonly decodedFrames: number },
  sampleRate: number,
): boolean {
  return traversal.decodedFrames / sampleRate < BLOCK_SECONDS
}

/** A silent keep, from a traversal of the source; `range` is `null` for the whole video. */
export function keptSilence(
  traversal: { readonly analysis: Pick<AudioAnalysis, 'decodedEndSeconds'> },
  range: KeptRange | null,
): KeptSilence {
  const decodedEndSeconds = traversal.analysis.decodedEndSeconds ?? null
  return range
    ? { silent: true, decodedEndSeconds }
    : { silent: true, decodedEndSeconds, whole: true }
}
