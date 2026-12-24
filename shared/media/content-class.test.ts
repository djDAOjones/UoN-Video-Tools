import { describe, expect, it } from 'vitest'

import {
  classifyContentMotion,
  type ContentMotionMeasurement,
  type ContentThresholds,
} from './content-class'

/**
 * Thresholds of the test's own; a tool passes its own. The recordings the
 * Finisher's rest on are tested with them, in its own folder (VH-19).
 */
const THRESHOLDS: ContentThresholds = {
  screenMaxMeanDifference: 0.001,
  cameraMinMeanDifference: 0.003,
  screenMaxSourceBitsPerPixelPerFrame: 0.08,
}
/** The class of a measurement under those thresholds. */
const classOf = (measured: ContentMotionMeasurement) => classifyContentMotion(measured, THRESHOLDS)

function measurement(overrides: Partial<ContentMotionMeasurement> = {}): ContentMotionMeasurement {
  return {
    windowMeanDifferences: [0.0002, 0.0003, 0.0001, 0.0004, 0.0002],
    sourceBitsPerPixelPerFrame: 0.04,
    complete: true,
    ...overrides,
  }
}

describe('classifyContentMotion', () => {
  it('uses the screen class only when every sampled window is decisively static', () => {
    expect(
      classOf(
        measurement({
          windowMeanDifferences: [THRESHOLDS.screenMaxMeanDifference],
          sourceBitsPerPixelPerFrame: THRESHOLDS.screenMaxSourceBitsPerPixelPerFrame,
        }),
      ),
    ).toBe('screen')
  })

  it('uses the camera class when any sampled region has decisive motion', () => {
    expect(
      classOf(
        measurement({ windowMeanDifferences: [0.0001, THRESHOLDS.cameraMinMeanDifference] }),
      ),
    ).toBe('camera')
  })

  it('keeps ambiguous and incomplete measurements on the safer setting', () => {
    expect(
      classOf(measurement({ windowMeanDifferences: [0.002], complete: true })),
    ).toBe('unknown')
    expect(classOf(measurement({ complete: false }))).toBe('unknown')
    expect(classOf(measurement({ windowMeanDifferences: [] }))).toBe('unknown')
  })

  it('does not mistake a nearly still, high-density camera source for slides', () => {
    expect(
      classOf(
        measurement({
          sourceBitsPerPixelPerFrame:
            THRESHOLDS.screenMaxSourceBitsPerPixelPerFrame + Number.EPSILON,
        }),
      ),
    ).toBe('unknown')
    expect(classOf(measurement({ sourceBitsPerPixelPerFrame: null }))).toBe('unknown')
  })
})
