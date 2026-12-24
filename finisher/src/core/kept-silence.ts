/**
 * What a pass gives when the part kept holds too little sound to level
 * (VH-185), whether a trim kept it or the whole video is kept (VH-213): the
 * job is a silent one. Where the sound decoded there ends is still said, so a
 * sliver that decoded whole is never told as a file that stops early (VH-139).
 *
 * A file of its own, so the warnings can name it without reaching Mediabunny
 * through `media/audio-plan.ts` (VH-250).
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
