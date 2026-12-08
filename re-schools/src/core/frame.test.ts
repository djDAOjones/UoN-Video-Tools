import { describe, expect, it } from 'vitest'

import { fitFrame, fitInside, snapFrameRate, videoBitsPerSecond } from './frame'

describe('fitFrame', () => {
  it('keeps a 16:9 recording’s own size', () => {
    expect(fitFrame(1920, 1080)).toEqual({ width: 1920, height: 1080, picture: { x: 0, y: 0, width: 1920, height: 1080 } })
    expect(fitFrame(3840, 2160).width).toBe(3840)
  })

  it('puts a 4:3 recording in the middle of a wider frame', () => {
    expect(fitFrame(1440, 1080)).toEqual({ width: 1920, height: 1080, picture: { x: 240, y: 0, width: 1440, height: 1080 } })
  })

  it('puts a wider recording in a taller frame, its sides even', () => {
    const fit = fitFrame(2560, 1080)
    expect(fit.width).toBe(2560)
    expect(fit.height).toBe(1440)
    expect(fit.picture.y).toBe(180)
  })
})

describe('snapFrameRate', () => {
  it('takes a rate near a standard one as that rate', () => {
    expect(snapFrameRate(24.998)).toBe(25)
    expect(snapFrameRate(29.9701)).toBeCloseTo(30000 / 1001, 9)
  })

  it('takes the nearest of two standard rates within tolerance, whole or fractional', () => {
    expect(snapFrameRate(24)).toBe(24)
    expect(snapFrameRate(30)).toBe(30)
    expect(snapFrameRate(60)).toBe(60)
    expect(snapFrameRate(23.976)).toBeCloseTo(24000 / 1001, 9)
    expect(snapFrameRate(29.97)).toBeCloseTo(30000 / 1001, 9)
    expect(snapFrameRate(59.94)).toBeCloseTo(60000 / 1001, 9)
    expect(snapFrameRate(24.001)).toBe(24)
  })

  it('keeps an odd rate and falls back when there is none', () => {
    expect(snapFrameRate(12.5)).toBe(12.5)
    expect(snapFrameRate(0)).toBe(25)
    expect(snapFrameRate(Number.NaN)).toBe(25)
  })
})

describe('videoBitsPerSecond', () => {
  it('scales with the frame and stays in bounds', () => {
    expect(videoBitsPerSecond(1920, 1080, 25)).toBe(10_368_000)
    expect(videoBitsPerSecond(640, 360, 25)).toBe(4_000_000)
    expect(videoBitsPerSecond(3840, 2160, 60)).toBe(45_000_000)
  })
})

describe('fitInside', () => {
  it('fills the tighter limit', () => {
    expect(fitInside(200, 100, 50, 50)).toEqual({ width: 50, height: 25 })
    expect(fitInside(100, 200, 50, 50)).toEqual({ width: 25, height: 50 })
  })
})
