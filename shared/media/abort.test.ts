/**
 * A cancel is raised as this module's own error, never the browser's
 * `AbortError`, which a caller would take for a failure (VH-57).
 */

import { describe, expect, it } from 'vitest'

import { CancelledError, throwIfAborted } from './abort'

describe('throwIfAborted', () => {
  it('says nothing with no signal, or one not aborted', () => {
    expect(() => throwIfAborted(undefined)).not.toThrow()
    expect(() => throwIfAborted(new AbortController().signal)).not.toThrow()
  })

  it('raises a cancel for an aborted signal', () => {
    const controller = new AbortController()
    controller.abort()
    expect(() => throwIfAborted(controller.signal)).toThrow(CancelledError)
  })
})
