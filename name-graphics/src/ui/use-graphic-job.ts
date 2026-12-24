/**
 * One file of a graphic being made (VNG-6), after RE in Schools' render job
 * (UVT-12): the worker started, its progress followed, and the finished file
 * held at an address the page can save it from until it is put away. One job
 * at a time: a new one, a change of the graphic or leaving the page ends the
 * one before, and nothing it still says is heard.
 */

import { useCallback, useEffect, useRef, useState } from 'react'

import { log } from '../../../shared/core/logger'
import { makeFile, type FileRequest } from '../adapters/make-file'
import type { EncodeFailure } from '../core/encode-job'

/** Where the job stands. */
export type GraphicJobState =
  | { readonly status: 'idle' }
  | { readonly status: 'working'; readonly share: number }
  | { readonly status: 'done'; readonly url: string; readonly fileName: string; readonly bytes: number; readonly output: FileRequest['output'] }
  | { readonly status: 'cancelled' }
  /** The graphic was changed while its file was being made. */
  | { readonly status: 'stopped' }
  /** The graphic was changed after its file was made, and the file put away. */
  | { readonly status: 'outdated' }
  | { readonly status: 'failed'; readonly why: EncodeFailure }

/** The job, and what can be done with it. */
export interface GraphicJob {
  readonly state: GraphicJobState
  /** Starts making a file, to be saved under a name; any before it is put away. */
  readonly start: (request: FileRequest, fileName: string) => void
  /** Stops the file being made, at once. */
  readonly cancel: () => void
  /** Told that the graphic is no longer the one being made or made: its file goes, or the failure, whose advice was for it. */
  readonly changed: () => void
}

/** A job's state, and the calls that start, cancel and put it away. */
export function useGraphicJob(): GraphicJob {
  const [state, setState] = useState<GraphicJobState>({ status: 'idle' })
  /** Ends the worker, or gives up the file's address, whichever there is. */
  const letGo = useRef<() => void>(() => undefined)

  const drop = useCallback(() => {
    letGo.current()
    letGo.current = () => undefined
  }, [])
  useEffect(() => drop, [drop])

  const start = useCallback(
    (request: FileRequest, fileName: string) => {
      drop()
      setState({ status: 'working', share: 0 })
      letGo.current = makeFile(request, {
        onProgress: (share) => setState({ status: 'working', share }),
        onFile: (file) => {
          const url = URL.createObjectURL(file)
          letGo.current = () => URL.revokeObjectURL(url)
          setState({ status: 'done', url, fileName, bytes: file.size, output: request.output })
        },
        onFailure: (why, cause) => {
          letGo.current = () => undefined
          log.warn('encode', 'no file made', { why, cause, output: request.output, height: request.height })
          setState({ status: 'failed', why })
        },
      })
    },
    [drop],
  )

  const cancel = useCallback(() => {
    drop()
    setState({ status: 'cancelled' })
  }, [drop])

  const changed = useCallback(() => {
    drop()
    setState((now) => {
      if (now.status === 'working') return { status: 'stopped' }
      if (now.status === 'done') return { status: 'outdated' }
      return now.status === 'failed' ? { status: 'idle' } : now
    })
  }, [drop])

  return { state, start, cancel, changed }
}
