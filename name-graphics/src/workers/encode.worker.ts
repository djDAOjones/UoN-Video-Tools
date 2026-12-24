/**
 * The encoder's worker (VNG-6): takes one order from the page, makes the file
 * off the page's thread and answers. The page starts one for each file and
 * ends it to cancel.
 */

import type { EncodeAnswer, EncodeOrder } from '../core/encode-job'
import { NoEncoderError, encode } from './encode'

/** Answers the page, a finished file's bytes moved rather than copied. */
function answer(message: EncodeAnswer): void {
  postMessage(message, message.type === 'done' ? [message.file] : [])
}

addEventListener('messageerror', () => answer({ type: 'failure', why: 'failed', cause: 'unreadable order' }))

addEventListener(
  'message',
  ({ data }: MessageEvent<EncodeOrder<ImageBitmap>>) => {
    encode(data, (share) => answer({ type: 'progress', share }))
      .then(
        (file) => answer({ type: 'done', file }),
        (cause: unknown) =>
          answer({
            type: 'failure',
            why: cause instanceof NoEncoderError ? 'no-encoder' : 'failed',
            cause: cause instanceof Error ? cause.name : 'unknown',
          }),
      )
      .finally(() => data.picture.close())
  },
  { once: true },
)
