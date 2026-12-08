import { describe, expect, it } from 'vitest'

import { burstSeconds } from './burst'

describe('burstSeconds', () => {
  const plane = new Float32Array(480)
  plane.fill(0.9, 96, 120)

  it('finds a burst from the piece’s own start', () => {
    expect(burstSeconds(0, 48_000, plane, 0.4)).toBeCloseTo(0.002, 9)
  })

  it('counts from the time the piece is presented, not from zero', () => {
    // The same samples presented 21 ms later are heard 21 ms later.
    expect(burstSeconds(0.021, 48_000, plane, 0.4)).toBeCloseTo(0.023, 9)
    expect(burstSeconds(-0.044, 48_000, plane, 0.4)).toBeCloseTo(-0.042, 9)
  })

  it('finds none in silence', () => {
    expect(burstSeconds(0, 48_000, new Float32Array(480), 0.4)).toBeNull()
  })
})
