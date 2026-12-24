/**
 * VNG-7: when a picture counts as loaded, over a stand-in for the browser's:
 * only once it has come and has a size. A real logo's loading, and its
 * refusal, are the built page's checks (`scripts/check-styles.mjs`).
 */

import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import { loadPicture } from './load-picture'

/** The pictures asked for, each with its address and its size, 0 where it is no picture. */
class StandInPicture extends EventTarget {
  static readonly all: StandInPicture[] = []
  src = ''
  naturalWidth = 0
  constructor() {
    super()
    StandInPicture.all.push(this)
  }
}

beforeEach(() => {
  StandInPicture.all.length = 0
  vi.stubGlobal('Image', StandInPicture)
})
afterEach(() => vi.unstubAllGlobals())

it('gives the picture once it has loaded', async () => {
  const loading = loadPicture('data:,logo')
  const [picture] = StandInPicture.all
  expect(picture?.src).toBe('data:,logo')
  if (picture) picture.naturalWidth = 197
  picture?.dispatchEvent(new Event('load'))
  expect(await loading).toBe(picture)
})

it.each(['error', 'load'])('refuses one that fails, or that loads with no size: %s', async (event) => {
  const loading = loadPicture('data:,broken')
  StandInPicture.all[0]?.dispatchEvent(new Event(event))
  await expect(loading).rejects.toThrow('did not load')
})
