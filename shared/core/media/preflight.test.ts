/**
 * Spec section 7.3's four outcomes, each triggered deliberately — which is
 * also acceptance criterion 7 ("every pre-flight block and warning has been
 * triggered deliberately"). The bands and the multiple are these tests' own.
 */

import { describe, expect, it } from 'vitest'

import { preflightVerdict as verdictWithin, type PreflightInput } from './preflight'

const GB = 1_000_000_000

/** These tests' own numbers, no tool's. */
const LIMITS = {
  storageHeadroomMultiple: 3,
  estimateBands: { proceedBelowSeconds: 10 * 60, discourageAboveSeconds: 45 * 60 },
}
const preflightVerdict = (input: PreflightInput) => verdictWithin(input, LIMITS)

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

const codesOf = (input: PreflightInput) => preflightVerdict(input).reasons.map((r) => r.code)

describe('proceed', () => {
  it('proceeds when everything passes and the job is short', () => {
    const verdict = preflightVerdict(healthy)
    expect(verdict.outcome).toBe('proceed')
    expect(verdict.reasons).toHaveLength(0)
  })

  it('requires the given multiple of the projected output in free storage', () => {
    expect(preflightVerdict(healthy).requiredStorageBytes).toBe(6 * GB)
  })
})

describe('block', () => {
  it('blocks without WebCodecs', () => {
    const verdict = preflightVerdict({ ...healthy, hasWebCodecs: false })
    expect(verdict.outcome).toBe('block')
    expect(verdict.reasons.map((r) => r.code)).toContain('no-webcodecs')
  })

  it('blocks when H.264 encoding is unavailable', () => {
    const verdict = preflightVerdict({ ...healthy, canEncodeH264: false })
    expect(verdict.outcome).toBe('block')
    expect(codesOf({ ...healthy, canEncodeH264: false })).toContain('no-h264-encode')
  })

  it('reports only the root cause when WebCodecs is missing entirely', () => {
    // "Cannot encode H.264" is noise when there is no encoder at all.
    expect(codesOf({ ...healthy, hasWebCodecs: false, canEncodeH264: false })).not.toContain(
      'no-h264-encode',
    )
  })

  it('blocks when the browser cannot encode the AUDIO (VH-49)', () => {
    // Firefox 154 encodes every video configuration this app asks for and
    // refuses AAC at every bitrate. Before this, only the video question was
    // asked, so the job started, showed progress, and died at the audio
    // encoder with "Something went wrong".
    const verdict = preflightVerdict({ ...healthy, canEncodeAac: false })
    expect(verdict.outcome).toBe('block')
    expect(codesOf({ ...healthy, canEncodeAac: false })).toContain('no-aac-encode')
  })

  it('does not blame the audio encoder when there is no encoder at all', () => {
    expect(codesOf({ ...healthy, hasWebCodecs: false, canEncodeAac: false })).not.toContain(
      'no-aac-encode',
    )
  })

  it('reports the video failure rather than the audio one when both fail', () => {
    // Both are blocks, so the outcome is the same either way — but naming the
    // picture first is the more useful sentence when neither works.
    const codes = codesOf({ ...healthy, canEncodeH264: false, canEncodeAac: false })
    expect(codes).toContain('no-h264-encode')
    expect(codes).not.toContain('no-aac-encode')
  })

  it('blocks when storage cannot hold that multiple of the output', () => {
    const verdict = preflightVerdict({ ...healthy, availableStorageBytes: 6 * GB - 1 })
    expect(verdict.outcome).toBe('block')
    expect(verdict.reasons.map((r) => r.code)).toContain('insufficient-storage')
  })

  it('accepts storage exactly at the threshold', () => {
    expect(preflightVerdict({ ...healthy, availableStorageBytes: 6 * GB }).outcome).toBe('proceed')
  })
})

describe('warn', () => {
  it('warns for a job between the two bands', () => {
    const verdict = preflightVerdict({ ...healthy, estimatedSeconds: 35 * 60 })
    expect(verdict.outcome).toBe('warn')
    expect(verdict.reasons.map((r) => r.code)).toContain('long-job')
  })

  it('starts the warn band exactly at its edge, and ends it just past the other', () => {
    const at = (estimatedSeconds: number) =>
      preflightVerdict({ ...healthy, estimatedSeconds }).outcome
    expect(at(10 * 60 - 1)).toBe('proceed')
    expect(at(10 * 60)).toBe('warn')
    expect(at(45 * 60)).toBe('warn')
    expect(at(45 * 60 + 1)).toBe('discourage')
  })

  it('warns rather than blocks when the browser will not report a quota', () => {
    // Refusing a job that would have worked is worse than starting one that
    // might run out: the failure is recoverable and the source is never at risk.
    const verdict = preflightVerdict({ ...healthy, availableStorageBytes: null })
    expect(verdict.outcome).toBe('warn')
    expect(verdict.reasons.map((r) => r.code)).toContain('storage-unknown')
  })

  it('warns when the probe could not produce an estimate', () => {
    const verdict = preflightVerdict({ ...healthy, estimatedSeconds: null })
    expect(verdict.outcome).toBe('warn')
    expect(verdict.reasons.map((r) => r.code)).toContain('estimate-unavailable')
  })
})

describe('discourage', () => {
  it('discourages a job past the upper band', () => {
    const verdict = preflightVerdict({ ...healthy, estimatedSeconds: 90 * 60 })
    expect(verdict.outcome).toBe('discourage')
    expect(verdict.reasons.map((r) => r.code)).toContain('very-long-job')
  })

  it('discourages on a phone or tablet regardless of how short the job is', () => {
    const verdict = preflightVerdict({ ...healthy, isMobileDevice: true, estimatedSeconds: 60 })
    expect(verdict.outcome).toBe('discourage')
    expect(verdict.reasons.map((r) => r.code)).toContain('mobile-device')
  })
})

describe('severity ordering', () => {
  it('lets a block win over everything else', () => {
    const verdict = preflightVerdict({
      ...healthy,
      hasWebCodecs: false,
      isMobileDevice: true,
      estimatedSeconds: 90 * 60,
      availableStorageBytes: null,
    })
    expect(verdict.outcome).toBe('block')
    // Every reason is still reported, so the UI can explain the whole picture.
    expect(verdict.reasons.length).toBeGreaterThan(1)
  })

  it('lets discourage win over warn', () => {
    const verdict = preflightVerdict({
      ...healthy,
      isMobileDevice: true,
      availableStorageBytes: null,
    })
    expect(verdict.outcome).toBe('discourage')
  })
})

/**
 * VH-60 / review R-06. Three facts were measured and then never consulted, so
 * a job could reach a live Start button on a device that could not finish it.
 * The source panel even tells the user that full guidance arrives here.
 */
describe('blocks the job cannot survive', () => {
  it('blocks a page served without a secure context', () => {
    const verdict = preflightVerdict({ ...healthy, isSecureContext: false })
    expect(verdict.outcome).toBe('block')
    expect(verdict.reasons.map((r) => r.code)).toContain('insecure-context')
  })

  it('blocks when there is no working storage to build in', () => {
    const verdict = preflightVerdict({ ...healthy, hasOpfs: false })
    expect(verdict.outcome).toBe('block')
    expect(verdict.reasons.map((r) => r.code)).toContain('no-opfs')
  })

  it('blocks a source this browser cannot decode', () => {
    const verdict = preflightVerdict({ ...healthy, canDecodeSource: false })
    expect(verdict.outcome).toBe('block')
    expect(verdict.reasons.map((r) => r.code)).toContain('no-source-decode')
  })

  it('names the one the user can act on first', () => {
    // Everything is wrong at once. An insecure context is the only one with a
    // fix in the user's hands, so listing "this browser cannot process video"
    // above it would send them to install Chrome for nothing.
    const verdict = preflightVerdict({
      ...healthy,
      isSecureContext: false,
      hasWebCodecs: false,
      hasOpfs: false,
      canDecodeSource: false,
    })
    expect(verdict.reasons[0]?.code).toBe('insecure-context')
  })

  it('still proceeds when all three are satisfied', () => {
    expect(preflightVerdict(healthy).outcome).toBe('proceed')
  })
})
