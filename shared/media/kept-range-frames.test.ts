/**
 * A cut is moved to the edges of the frames it falls in, read from a real
 * file's packets, so sound and picture start and stop together (VH-95).
 */

import { describe, expect, it } from 'vitest'

import { keptRangeOnFrames } from './kept-range-frames'
import { picturePcmMp4, tracksOf } from './test-helpers/picture-pcm-mp4'

describe('a kept range on the frames of a real file', () => {
  it('starts and ends on the edges of the frames showing at the cuts', async () => {
    // 25 fps: the cuts fall inside the frames from 0.48 s and from 1.52 s.
    const { picture } = await tracksOf(await picturePcmMp4({ picture: [[0, 2]] }))
    const kept = await keptRangeOnFrames(picture, { startSeconds: 0.5, endSeconds: 1.53 })
    expect(kept.startSeconds).toBeCloseTo(0.48, 6)
    expect(kept.endSeconds).toBeCloseTo(1.56, 6)
  })
})
