/**
 * Keep the Finisher's words for two drawing errors (VH-250). The shared code
 * calls the branding a clip and an overlay. The page shows an error's
 * words in development alone, and the log keeps none (VH-262).
 *
 * @param error - The failure reported while drawing the video.
 * @returns The same error unless one of those two messages needs its old wording.
 */
export function brandingError(error: Error): Error {
  if (error.message === 'Could not create a 2D context to draw a clip') {
    return new Error('Could not create a 2D context for branding conform', { cause: error })
  }
  if (
    error instanceof RangeError &&
    /^Frames must be the same size: source has \d+ bytes, overlay has \d+$/.test(error.message)
  ) {
    return new RangeError(error.message.replace(', overlay has ', ', branding has '), { cause: error })
  }
  return error
}
