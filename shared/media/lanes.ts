import { CancelledError } from './abort'

/**
 * Runs both feed lanes, stops the survivor when one fails, and reports the
 * cause that actually mattered (VH-37).
 *
 * What `Promise.all` got wrong is narrower than this comment first claimed, and
 * the correction is worth keeping: it does NOT leak an unhandled rejection.
 * `PerformPromiseAll` calls `.then` on every element as it iterates, so a
 * later-rejecting sibling is always observed. Reproduced in Node — zero
 * `unhandledrejection` events (VH-51 review).
 *
 * The real defect is that `Promise.all` REJECTS EARLY AND LEAVES THE LOSER
 * RUNNING. The surviving lane goes on decoding, converting and pushing frames
 * into an `Output` the caller is already tearing down — wasted work on a job
 * that has failed, and muxer errors raised against a half-cancelled output that
 * can outrank the cause in the log.
 *
 * `allSettled` waits for both, so teardown cannot start while a lane is still
 * writing. `onFailure` aborts the signal the lanes share, so the survivor stops
 * at its next checkpoint instead of running to completion. And the rethrow
 * prefers a real cause over a {@link CancelledError}, because the cancellation
 * is an EFFECT of the failure and reporting it would name the symptom.
 *
 * @param lanes - Started here, not before, so nothing is in flight if this
 *   throws synchronously.
 * @param onFailure - Called as soon as any lane rejects.
 */
export async function settleLanes(
  lanes: ReadonlyArray<() => Promise<void>>,
  onFailure: () => void,
): Promise<void> {
  const settled = await Promise.allSettled(
    lanes.map((lane) =>
      lane().catch((cause: unknown) => {
        onFailure()
        throw cause
      }),
    ),
  )
  const failures = settled
    .filter((result): result is PromiseRejectedResult => result.status === 'rejected')
    .map((result) => result.reason as unknown)
  if (failures.length === 0) return
  throw failures.find((cause) => !(cause instanceof CancelledError)) ?? failures[0]
}
