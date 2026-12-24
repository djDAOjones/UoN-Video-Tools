/**
 * One error for every cancelled phase of a job, and the check that raises it.
 *
 * From the Finisher's `src/media/pipeline.ts` (UVT-33): a file of its own, so
 * a reader that answers Cancel does not import the whole pipeline.
 */

/** Raised when a job was cancelled, never when it failed. */
export class CancelledError extends Error {
  override readonly name = 'CancelledError'
  constructor() {
    super('The job was cancelled')
  }
}

/**
 * Turns an aborted signal into the one error every cancel path recognises.
 *
 * Exported because cancellation does not stop at the pipeline: inspection,
 * pre-flight and the finished-file verification all run outside it, and each
 * has to reach the same conclusion rather than its own (VH-57).
 */
export function throwIfAborted(signal: AbortSignal | undefined): void {
  if (signal?.aborted) throw new CancelledError()
}
