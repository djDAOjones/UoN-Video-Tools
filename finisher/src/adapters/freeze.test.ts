/**
 * The three numbers this tool chooses a held frame by, through the shared
 * choice. Its general cases are `shared/media/freeze.test.ts`'s, on numbers of
 * its own (VH-250).
 */

import type { VideoSampleSink } from 'mediabunny'
import { afterEach, describe, expect, it, vi } from 'vitest'

import * as freeze from '../../../shared/media/freeze'
import { CLEAN_FRAME_SETTINGS } from '../config/thresholds'

const pickCleanFrameIndex = (lumas: readonly number[]) =>
  freeze.pickCleanFrameIndex(lumas, CLEAN_FRAME_SETTINGS)

describe('pickCleanFrameIndex', () => {
  it('walks back past a black flash on the final frame', () => {
    // The failure this exists for: the last frame is black, and freezing it
    // would hold a black screen under the logo for a second.
    expect(pickCleanFrameIndex([120, 121, 119, 120, 2])).toBe(3)
  })

  it('walks back past a blown white frame too', () => {
    expect(pickCleanFrameIndex([120, 121, 119, 120, 254])).toBe(3)
  })

  it('accepts an ordinary change in brightness', () => {
    // A gesture or a slide change moves luma a little; that is not a defect
    // and must not send the freeze backwards unnecessarily.
    const drift = 120 + CLEAN_FRAME_SETTINGS.lumaTolerance - 1
    expect(pickCleanFrameIndex([120, 121, 119, 120, drift])).toBe(4)
  })

  it('keeps the last frame of a deliberate fade to black', () => {
    // The false positive that matters. Every frame here differs from the
    // median, but the fade is the picture the author intended — freezing
    // mid-fade would look like a bug, so the trend must win over the
    // outlier test.
    expect(pickCleanFrameIndex([200, 150, 100, 50, 0])).toBe(4)
  })

  it('keeps the last frame of a fade UP from black too', () => {
    expect(pickCleanFrameIndex([0, 50, 100, 150, 200])).toBe(4)
  })

  it('tells a one-frame flash from a trend, however large the jump', () => {
    // A single big step is a discontinuity, not a fade: one significant step
    // is never a trend, so this still walks back.
    expect(pickCleanFrameIndex([120, 120, 120, 120, 0])).toBe(3)
  })
})

describe('the numbers themselves', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('takes a frame 16 from the median and walks back past one 17 from it', () => {
    expect(pickCleanFrameIndex([120, 120, 120, 120, 136])).toBe(4)
    expect(pickCleanFrameIndex([120, 120, 120, 120, 137])).toBe(3)
  })

  it('reads steps of 3 as noise and steps of 4 as a fade', () => {
    // Long enough that the last frame sits outside the tolerance, so only a
    // fade keeps it.
    const steps = (by: number) => Array.from({ length: 15 }, (_, index) => 100 + index * by)
    expect(pickCleanFrameIndex(steps(3))).toBeLessThan(14)
    expect(pickCleanFrameIndex(steps(4))).toBe(14)
  })

  it('looks back half a second and no further', async () => {
    vi.stubGlobal(
      'OffscreenCanvas',
      class {
        getContext = () => ({})
      },
    )
    const asked: number[] = []
    const sink = {
      getSample: (seconds: number) => {
        asked.push(seconds)
        return Promise.resolve(null)
      },
    } as unknown as VideoSampleSink
    // Half a second at 25 fps is 12.5 frames, rounded up; a little less gives 12.
    expect(await freeze.findFreezeFrame(sink, 10, 25, CLEAN_FRAME_SETTINGS)).toBeNull()
    expect(asked.splice(0)).toHaveLength(13)
    expect(await freeze.findFreezeFrame(sink, 10, 60, CLEAN_FRAME_SETTINGS)).toBeNull()
    // Half a second at 60 fps is 30 frames, the last one among them.
    expect(asked).toHaveLength(30)
    expect(asked[0]).toBeCloseTo(10 - 29 / 60, 9)
    expect(asked.at(-1)).toBe(10)
  })
})
