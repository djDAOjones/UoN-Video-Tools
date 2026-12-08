/** Finding the probe's burst in decoded sound (UVT-12): the measure behind the sound encoder's delay. */

/**
 * When a burst is heard in a decoded piece of sound.
 *
 * @param timestampSeconds - The time the piece is presented at, which need not be zero for a file's first piece.
 * @param sampleRate - The rate the piece was decoded at.
 * @param plane - One channel of the piece.
 * @param aboveLevel - A sample louder than this is the burst.
 * @returns The time the burst starts, in seconds, or null when the piece holds none.
 */
export function burstSeconds(timestampSeconds: number, sampleRate: number, plane: Float32Array, aboveLevel: number): number | null {
  const at = plane.findIndex((value) => Math.abs(value) > aboveLevel)
  return at < 0 ? null : timestampSeconds + at / sampleRate
}
