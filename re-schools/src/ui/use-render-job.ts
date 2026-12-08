/**
 * One video being made (UVT-12): the render worker started, its progress
 * followed, and the finished file fetched from the browser's private storage
 * as something the page can play and save. Each job has a file of its own
 * there, held for as long as the page shows it and removed when it is let go.
 */
import { useCallback, useEffect, useRef, useState } from 'react'

import type { FromWorker, RenderArt, RenderFiles, RenderSpec, ToWorker } from '../media/messages'
import { browserStore, collectOutput, newOutputName, sweepOutputs } from '../media/output-store'

/** Where a job stands. */
export type JobState =
  | { readonly status: 'idle' }
  | { readonly status: 'working'; readonly share: number }
  | {
      readonly status: 'done'
      /** An address the page can play and save the video from, until the job is let go. */
      readonly url: string
      readonly fileName: string
      readonly bytes: number
      readonly seconds: number
      /** What the caller said the video was made from. */
      readonly madeFrom: string
    }
  | { readonly status: 'cancelled' }
  | { readonly status: 'error'; readonly message: string }

/** What a job is started with. */
export interface JobRequest {
  readonly recording: File
  readonly spec: RenderSpec
  readonly art: RenderArt
  readonly files: RenderFiles
  /** The name the finished video is saved under. */
  readonly fileName: string
  /** A mark of the choices the video is made from, handed back with it, so the page can tell when they have changed since. */
  readonly madeFrom: string
}

/** The job the page has: its worker while one runs, its file, and the video's address once made. */
interface ActiveJob {
  /** Its file's name in the browser's private storage, once the page holds it; null while it holds none, and the video is made in memory. */
  storeName: string | null
  worker: Worker | null
  url: string | null
  /** Lets the hold on the file go. */
  release: () => void
}

/** What the hook gives the page. */
export interface RenderJobControls {
  readonly state: JobState
  /** Start a video; any earlier one is let go first. */
  readonly start: (request: JobRequest) => void
  /** Stop the video being made, at once, whatever it is doing. */
  readonly cancel: () => void
  /** Let the job and its video go, back to the start. */
  readonly reset: () => void
}

/** The words for something thrown. */
const words = (cause: unknown): string => (cause instanceof Error ? cause.message : String(cause))

/** A job's state, and the calls that start, cancel and clear it. */
export function useRenderJob(): RenderJobControls {
  const [state, setState] = useState<JobState>({ status: 'idle' })
  const active = useRef<ActiveJob | null>(null)

  // Let the current job go: its worker ended, its video's address and its file given up.
  const drop = useCallback(() => {
    const job = active.current
    active.current = null
    if (job === null) return
    job.worker?.terminate()
    job.worker = null
    if (job.url !== null) URL.revokeObjectURL(job.url)
    const store = browserStore()
    const name = job.storeName
    if (store === null || name === null) job.release()
    else void store.remove(name).finally(() => job.release())
  }, [])

  // Leaving the page lets the job go.
  useEffect(() => drop, [drop])

  const start = useCallback(
    (request: JobRequest) => {
      drop()
      const job: ActiveJob = { storeName: null, worker: null, url: null, release: () => undefined }
      active.current = job
      setState({ status: 'working', share: 0 })
      const fail = (message: string): void => {
        if (active.current !== job) return
        drop()
        setState({ status: 'error', message })
      }
      const store = browserStore()

      const run = async (): Promise<void> => {
        if (store !== null) {
          // What closed tabs and cancelled jobs left is removed before more is written.
          await sweepOutputs(store).catch(() => undefined)
          // The video is written to storage only under a name this page holds: where the hold is refused, it is made in memory.
          const name = newOutputName()
          const release = await store.hold(name).catch(() => null)
          if (active.current !== job) {
            release?.()
            return
          }
          if (release !== null) {
            job.storeName = name
            job.release = release
          }
        }
        const started = new Worker(new URL('../workers/render.worker.ts', import.meta.url), { type: 'module' })
        job.worker = started
        started.addEventListener('error', (event) => fail(event.message === '' ? 'The video could not be made.' : event.message))
        started.addEventListener('message', (event: MessageEvent<FromWorker>) => {
          if (active.current !== job) return
          const message = event.data
          if (message.type === 'progress') {
            setState({ status: 'working', share: message.share })
          } else if (message.type === 'error') {
            fail(message.message)
          } else {
            collectOutput(store, job.storeName, message.outcome).then(
              (file) => {
                // Cancelled or replaced while the file was fetched: the late result is let go.
                if (active.current !== job) return
                started.terminate()
                job.worker = null
                job.url = URL.createObjectURL(file)
                setState({
                  status: 'done',
                  url: job.url,
                  fileName: request.fileName,
                  bytes: file.size,
                  seconds: message.outcome.seconds,
                  madeFrom: request.madeFrom,
                })
              },
              (cause: unknown) => fail(words(cause)),
            )
          }
        })
        const order: ToWorker = {
          type: 'start',
          recording: request.recording,
          spec: request.spec,
          art: request.art,
          files: request.files,
          storeName: job.storeName,
        }
        started.postMessage(order)
      }
      // A worker that cannot be made or sent to is a failed job, not a page left working.
      run().catch((cause: unknown) => fail(words(cause)))
    },
    [drop],
  )

  const cancel = useCallback(() => {
    if (active.current === null || active.current.url !== null) return
    drop()
    setState({ status: 'cancelled' })
  }, [drop])

  const reset = useCallback(() => {
    drop()
    setState({ status: 'idle' })
  }, [drop])

  return { state, start, cancel, reset }
}
