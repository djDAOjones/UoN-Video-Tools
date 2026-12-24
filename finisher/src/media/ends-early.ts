/**
 * The Submission card's half of a file that ends before its index says
 * (VH-139, VH-215). The measuring is shared: `shared/media/ends-early.ts`.
 */

import { formatClockTime } from '../ui/clock-time'

/**
 * The release guard's test (VH-215): whether the running time a Submission
 * card printed is the length the encode made, both printed to the second by
 * the card's own rule. A card known to differ from what is made is never
 * released, with a warning or without (the item's "never knowingly false").
 */
export function cardTellsMade(runningTime: string, madeSeconds: number | null): boolean {
  return madeSeconds !== null && runningTime === formatClockTime(madeSeconds)
}
