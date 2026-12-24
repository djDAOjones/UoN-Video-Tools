/** Why a file could not be read. The page translates the reason; the message stays English for the logs (VH-105). */
export type UnreadableReason = 'not-a-video' | 'sound-only' | 'no-tracks'

/** Raised when a file cannot be read at all, as opposed to being readable but unusable. */
export class UnreadableFileError extends Error {
  readonly reason: UnreadableReason
  override readonly cause?: unknown
  override readonly name = 'UnreadableFileError'

  constructor(reason: UnreadableReason, message: string, cause?: unknown) {
    super(message)
    this.reason = reason
    this.cause = cause
  }
}
