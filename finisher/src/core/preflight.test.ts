/**
 * The Finisher's storage and time limits (spec §7.2 and §7.3). The shared
 * verdict's general cases live in `shared/core/media/preflight.test.ts`.
 */

import { describe, expect, it } from 'vitest'

import {
  preflightVerdict as verdictWithin,
  type PreflightInput,
} from '../../../shared/core/media/preflight'
import { PREFLIGHT_LIMITS } from '../config/thresholds'

const preflightVerdict = (input: PreflightInput) => verdictWithin(input, PREFLIGHT_LIMITS)

const GB = 1_000_000_000

/** A healthy desktop with a short job. Each test perturbs one thing. */
const healthy: PreflightInput = {
  hasWebCodecs: true,
  hasOpfs: true,
  isSecureContext: true,
  canDecodeSource: true,
  canEncodeH264: true,
  canEncodeAac: true,
  availableStorageBytes: 50 * GB,
  projectedOutputBytes: 2 * GB,
  isMobileDevice: false,
  estimatedSeconds: 5 * 60,
}

describe('storage', () => {
  it('requires 2.5x the projected output in free storage', () => {
    expect(preflightVerdict(healthy).requiredStorageBytes).toBe(5 * GB)
  })

  it('blocks when storage cannot hold 2.5x the output', () => {
    const verdict = preflightVerdict({ ...healthy, availableStorageBytes: 4 * GB })
    expect(verdict.outcome).toBe('block')
    expect(verdict.reasons.map((r) => r.code)).toContain('insufficient-storage')
  })

  it('accepts storage exactly at the threshold', () => {
    expect(preflightVerdict({ ...healthy, availableStorageBytes: 5 * GB }).outcome).toBe('proceed')
  })
})

describe('warn', () => {
  it('warns for a job between 20 and 60 minutes', () => {
    const verdict = preflightVerdict({ ...healthy, estimatedSeconds: 35 * 60 })
    expect(verdict.outcome).toBe('warn')
    expect(verdict.reasons.map((r) => r.code)).toContain('long-job')
  })

  it('treats exactly 20 minutes as the start of the warn band', () => {
    expect(preflightVerdict({ ...healthy, estimatedSeconds: 20 * 60 }).outcome).toBe('warn')
  })

  it('proceeds one second short of 20 minutes', () => {
    expect(preflightVerdict({ ...healthy, estimatedSeconds: 1_199 }).outcome).toBe('proceed')
  })

  it('still warns at exactly one hour', () => {
    const verdict = preflightVerdict({ ...healthy, estimatedSeconds: 3_600 })
    expect(verdict.outcome).toBe('warn')
    expect(verdict.reasons).toEqual([{ code: 'long-job', outcome: 'warn' }])
  })
})

describe('discourage', () => {
  it('discourages one second past the hour', () => {
    const verdict = preflightVerdict({ ...healthy, estimatedSeconds: 3_601 })
    expect(verdict.outcome).toBe('discourage')
    expect(verdict.reasons).toEqual([{ code: 'very-long-job', outcome: 'discourage' }])
  })

  it('discourages a job over an hour', () => {
    const verdict = preflightVerdict({ ...healthy, estimatedSeconds: 90 * 60 })
    expect(verdict.outcome).toBe('discourage')
    expect(verdict.reasons.map((r) => r.code)).toContain('very-long-job')
  })
})
