/**
 * The kept range (VH-95): what this tool counts as a cut, and the shortest it
 * keeps, through the shared rule. The rule's general cases, the slicing among
 * them, are `shared/core/media/kept-range.test.ts`'s, on limits of its own
 * (VH-250).
 */

import { describe, expect, it } from 'vitest'

import * as kept from '../../../shared/core/media/kept-range'
import { KEPT_MIN_SECONDS, KEPT_RANGE_LIMITS } from '../config/trim'

const normaliseKeptRange = (range: kept.KeptRange, durationSeconds: number) =>
  kept.normaliseKeptRange(range, durationSeconds, KEPT_RANGE_LIMITS)

describe('normaliseKeptRange', () => {
  it('is no cut when the range is the whole file, so the job takes the untrimmed path', () => {
    expect(normaliseKeptRange({ startSeconds: 0, endSeconds: 120 }, 120)).toBeNull()
    // A handle nudged back to the edge comes back a rounding away from it.
    expect(normaliseKeptRange({ startSeconds: 0.0004, endSeconds: 119.9996 }, 120)).toBeNull()
  })

  it('is a cut from more than a thousandth of a second inside either end', () => {
    // As a figure: a wider tolerance would drop a cut the user made.
    expect(normaliseKeptRange({ startSeconds: 0.001, endSeconds: 120 }, 120)).toBeNull()
    expect(normaliseKeptRange({ startSeconds: 0.0011, endSeconds: 120 }, 120)).not.toBeNull()
    expect(normaliseKeptRange({ startSeconds: 0, endSeconds: 119.9989 }, 120)).not.toBeNull()
  })

  it.each([
    [{ startSeconds: Number.NaN, endSeconds: 10 }, /could not be read as a time/],
    [{ startSeconds: 0, endSeconds: Number.POSITIVE_INFINITY }, /could not be read as a time/],
    [{ startSeconds: 130, endSeconds: 140 }, /after the end of the video/],
    [{ startSeconds: 50, endSeconds: 40 }, /end must come after the start/],
    [{ startSeconds: 50, endSeconds: 50 }, /end must come after the start/],
    [{ startSeconds: 50, endSeconds: 50 + KEPT_MIN_SECONDS - 0.01 }, /at least 3 seconds/],
  ])('refuses %o rather than guessing what was meant', (range, message) => {
    expect(() => normaliseKeptRange(range, 120)).toThrow(kept.KeptRangeError)
    expect(() => normaliseKeptRange(range, 120)).toThrow(message)
  })

  it('treats the whole of a file shorter than the minimum as no cut, not a refusal', () => {
    // Codex review of VH-95: untouched handles on a 2 s file sent 0–2 s, and
    // the minimum refused a file an absent range would have kept whole.
    expect(normaliseKeptRange({ startSeconds: 0, endSeconds: 2 }, 2)).toBeNull()
  })

  it('accepts a keep of exactly the minimum', () => {
    expect(normaliseKeptRange({ startSeconds: 50, endSeconds: 50 + KEPT_MIN_SECONDS }, 120)).not.toBeNull()
  })
})
