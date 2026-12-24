/**
 * The two drawing errors keep the Finisher's words (VH-250). Each is raised by
 * the shared code itself, so a change of its wording fails here.
 */

import { afterEach, expect, it, vi } from 'vitest'

import { ClipRenderer } from '../../../shared/media/clips'
import { compositePremultiplied } from '../../../shared/media/composite'
import { brandingError } from './branding-error'

afterEach(() => {
  vi.unstubAllGlobals()
})

function thrownBy(act: () => unknown): Error {
  try {
    act()
  } catch (error) {
    if (error instanceof Error) return error
  }
  throw new Error('nothing was thrown')
}

it('keeps the words for a canvas that cannot be drawn on', () => {
  vi.stubGlobal(
    'OffscreenCanvas',
    class {
      getContext() {
        return null
      }
    },
  )
  const error = thrownBy(() => new ClipRenderer({ width: 16, height: 16 }, '#000000'))
  expect(brandingError(error).message).toBe('Could not create a 2D context for branding conform')
})

it('keeps the words for frames of unequal size', () => {
  const error = thrownBy(() => {
    compositePremultiplied(new Uint8ClampedArray(8), new Uint8ClampedArray(4))
  })
  const kept = brandingError(error)
  expect(kept).toBeInstanceOf(RangeError)
  expect(kept.message).toBe('Frames must be the same size: source has 8 bytes, branding has 4')
})

it('hands every other error back untouched', () => {
  const error = new Error('Encoding failed')
  expect(brandingError(error)).toBe(error)
})
