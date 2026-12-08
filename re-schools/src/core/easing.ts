/** The curves the graphics move on (UVT-12). Each takes and returns a share of the way, 0 to 1. */

/** A number held between 0 and 1. */
export function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value))
}

/**
 * How far through a move the time is: 0 before it starts, 1 once it is over.
 *
 * @param timeSeconds - The time now.
 * @param startSeconds - When the move starts.
 * @param lengthSeconds - How long it lasts; nothing or less is an instant move.
 */
export function progress(timeSeconds: number, startSeconds: number, lengthSeconds: number): number {
  if (lengthSeconds <= 0) return timeSeconds >= startSeconds ? 1 : 0
  return clamp01((timeSeconds - startSeconds) / lengthSeconds)
}

/** Fast, then settling: for something arriving. */
export function easeOutCubic(share: number): number {
  const rest = 1 - clamp01(share)
  return 1 - rest * rest * rest
}

/** Slow, fast, slow: for something crossing the frame. */
export function easeInOutCubic(share: number): number {
  const at = clamp01(share)
  if (at < 0.5) return 4 * at * at * at
  const rest = 2 - 2 * at
  return 1 - (rest * rest * rest) / 2
}

/** The overshoot of {@link easeOutBack}: small, so the settle is felt more than seen. */
const BACK_OVERSHOOT = 1.2

/** Arriving a little past its place, then settling back: the illustration's entrance. */
export function easeOutBack(share: number): number {
  const rest = clamp01(share) - 1
  return 1 + (BACK_OVERSHOOT + 1) * rest * rest * rest + BACK_OVERSHOOT * rest * rest
}
