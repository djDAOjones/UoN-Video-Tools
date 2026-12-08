/**
 * The render worker (UVT-12): takes one job from the page, makes the video
 * off the page's thread, and reports back. A new job is refused while one is
 * running; the page starts a fresh worker for each video, and stops a job by
 * ending its worker.
 */
import type { FromWorker, ToWorker } from '../media/messages'
import { renderVideo } from './pipeline'

let running = false

/** Send a message to the page, the finished video's bytes moved rather than copied. */
function send(message: FromWorker): void {
  if (message.type === 'done' && message.outcome.buffer !== null) {
    postMessage(message, [message.outcome.buffer])
  } else {
    postMessage(message)
  }
}

addEventListener('message', (event: MessageEvent<ToWorker>) => {
  if (running) return
  running = true
  renderVideo(event.data, self.fonts, { onProgress: (share) => send({ type: 'progress', share }) }).then(
    (outcome) => send({ type: 'done', outcome }),
    (cause: unknown) => send({ type: 'error', message: cause instanceof Error ? cause.message : String(cause) }),
  )
})
