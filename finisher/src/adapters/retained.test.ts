/**
 * VH-56. How long the Finisher waits for a save before it may delete the
 * finished file. The rules are proved in `shared/media/retained.test.ts`.
 */

import { afterEach, expect, it, vi } from 'vitest'

import { RetainedResults } from '../../../shared/media/retained'
import { SAVE_LEASE_LIMIT_MS } from '../config/thresholds'

afterEach(() => {
  vi.useRealTimers()
})

it('expires a lease whose reader never came back', async () => {
  // A lease that cannot expire is a workspace nobody may ever dispose.
  vi.useFakeTimers()
  const dispose = vi.fn(() => Promise.resolve())
  const held = new RetainedResults(SAVE_LEASE_LIMIT_MS)
  held.retain('job-1', { dispose })
  held.lease('job-1', true)
  const releasing = held.release('job-1')
  await vi.advanceTimersByTimeAsync(599_999)
  expect(dispose).not.toHaveBeenCalled()
  await vi.advanceTimersByTimeAsync(1)
  await releasing
  expect(dispose).toHaveBeenCalledTimes(1)
})
