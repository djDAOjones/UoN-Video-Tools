import { describe, expect, it } from 'vitest'

import { ALPHA_TOLERANCE, FRAME_RATE, OUTPUT_SIZES, TEST_GRAPHIC } from '../config/output'
import {
  barRect,
  expectationAt,
  expectedRanges,
  expectedReading,
  frameCount,
  midFadeSeconds,
  placeProblems,
  probePoints,
  testGraphicAt,
} from './test-graphic'

const held = expectationAt(TEST_GRAPHIC.heldSeconds, TEST_GRAPHIC, FRAME_RATE, TEST_GRAPHIC.barAlpha, ALPHA_TOLERANCE)
const fading = expectationAt(midFadeSeconds(TEST_GRAPHIC), TEST_GRAPHIC, FRAME_RATE, TEST_GRAPHIC.barAlpha, ALPHA_TOLERANCE)

describe('the output spike’s test graphic', () => {
  it('starts off the frame and fully opaque', () => {
    expect(testGraphicAt(0, TEST_GRAPHIC)).toEqual({ slide: 0, opacity: 1 })
    expect(barRect(OUTPUT_SIZES.hd, TEST_GRAPHIC, 0).left + barRect(OUTPUT_SIZES.hd, TEST_GRAPHIC, 0).width).toBe(0)
  })

  it('is home and unfaded at the moment the spike checks', () => {
    expect(testGraphicAt(TEST_GRAPHIC.heldSeconds, TEST_GRAPHIC)).toEqual({ slide: 1, opacity: 1 })
  })

  it('is half faded halfway through its fade, and gone at its end', () => {
    const fading = testGraphicAt(midFadeSeconds(TEST_GRAPHIC), TEST_GRAPHIC)
    expect(fading.slide).toBe(1)
    expect(fading.opacity).toBeCloseTo(0.5, 9)
    expect(testGraphicAt(TEST_GRAPHIC.lengthSeconds, TEST_GRAPHIC).opacity).toBe(0)
  })

  it('slides in without going back, and fades without coming back', () => {
    const frames = frameCount(TEST_GRAPHIC, FRAME_RATE)
    const states = Array.from({ length: frames + 1 }, (_, i) => testGraphicAt(i / FRAME_RATE, TEST_GRAPHIC))
    states.slice(1).forEach((state, i) => {
      const before = states[i]
      expect(state.slide).toBeGreaterThanOrEqual(before?.slide ?? 0)
      expect(state.opacity).toBeLessThanOrEqual(before?.opacity ?? 1)
    })
  })

  it('makes length × rate frames, the fade’s middle falling on a frame', () => {
    expect(frameCount(TEST_GRAPHIC, FRAME_RATE)).toBe(TEST_GRAPHIC.lengthSeconds * FRAME_RATE)
    const frame = midFadeSeconds(TEST_GRAPHIC) * FRAME_RATE
    expect(frame).toBeCloseTo(Math.round(frame), 9)
  })

  it('reads the ground outside the bar, and the bar’s body and the accent inside it, at both sizes', () => {
    for (const size of [OUTPUT_SIZES.uhd, OUTPUT_SIZES.hd]) {
      const bar = barRect(size, TEST_GRAPHIC, 1)
      const { ground, bar: body, accent } = probePoints(size, TEST_GRAPHIC)
      const inside = (p: { x: number; y: number }): boolean =>
        p.x > bar.left && p.x < bar.left + bar.width && p.y > bar.top && p.y < bar.top + bar.height
      expect(inside(ground)).toBe(false)
      expect(inside(body)).toBe(true)
      expect(inside(accent)).toBe(true)
      expect(accent.x).toBeLessThan(bar.left + bar.width * TEST_GRAPHIC.accentWidth)
      expect(body.x).toBeGreaterThan(bar.left + bar.width * TEST_GRAPHIC.accentWidth)
      expect(body.x).toBeLessThan(bar.left + bar.width * TEST_GRAPHIC.softEdgeFrom)
    }
  })

  it('passes a reading that matches, held or fading', () => {
    expect(placeProblems(expectedReading(held), held)).toEqual([])
    expect(placeProblems(expectedReading(fading), fading)).toEqual([])
  })

  it('holds a steady frame to its own opacity, and lets a fading one follow a frame either side', () => {
    expect([held.opacityLow, held.opacity, held.opacityHigh]).toEqual([1, 1, 1])
    expect(fading.opacityLow).toBeLessThan(fading.opacity)
    expect(fading.opacityHigh).toBeGreaterThan(fading.opacity)
    // A flat area held a frame late (VP9 at 3840 × 2160, the first run): the frame before's alpha.
    const late = Math.round(TEST_GRAPHIC.barAlpha * fading.opacityHigh * 255)
    expect(placeProblems({ ...expectedReading(fading), bar: late }, fading)).toEqual([])
  })

  it('refuses an opaque bar, a lost alpha, a hazed ground and an unfaded frame', () => {
    const good = expectedReading(held)
    expect(placeProblems({ ...good, bar: 255 }, held)).toHaveLength(1)
    expect(placeProblems({ ground: 255, bar: 255, accent: 255 }, held)).toHaveLength(2)
    expect(placeProblems({ ...good, ground: 16 }, held)).toHaveLength(1)
    expect(placeProblems(good, fading)).toHaveLength(2)
    expect(expectedRanges(fading).bar[1]).toBeLessThan(good.bar)
    expect(placeProblems({ ...expectedReading(fading), bar: good.bar }, fading)).toHaveLength(1)
  })

  it('refuses a place that reads no alpha', () => {
    expect(placeProblems({ ...expectedReading(held), ground: Number.NaN }, held)).toEqual(['the ground reads no alpha'])
  })
})
