import { describe, expect, it } from 'vitest'

import { flatMediaNames, mediaPins } from '../../scripts/private-media.mjs'
import { mediaFile, mediaPaths } from './assets'

describe('the media files the page asks for (UVT-18)', () => {
  it('keeps the path itself where the media keep their folders', () => {
    expect(mediaFile('media/thumbs/ill-01.png', null)).toBe('media/thumbs/ill-01.png')
  })

  it("takes the flat build's own name for a path, and refuses a path it names no file for", () => {
    const names = { 'media/thumbs/ill-01.png': 'media-thumbs-ill-01.png' }
    expect(mediaFile('media/thumbs/ill-01.png', names)).toBe('media-thumbs-ill-01.png')
    expect(() => mediaFile('media/thumbs/ill-02.png', names)).toThrow('media/thumbs/ill-02.png')
    expect(() => mediaFile('toString', names)).toThrow('toString')
  })

  it('finds every path the page asks for among the pinned media, each with a flat name of its own', () => {
    const flat = flatMediaNames(mediaPins().published.keys())
    for (const path of mediaPaths()) expect(flat.has(path), path).toBe(true)
    const names = mediaPaths().map((path) => mediaFile(path, Object.fromEntries(flat)))
    expect(new Set(names.map((name) => name.toLowerCase())).size).toBe(names.length)
    expect(names.every((name) => !name.includes('/'))).toBe(true)
  })

  it("gives an illustration and its thumbnail names of their own", () => {
    const flat = flatMediaNames(['media/illustrations/ill-05.png', 'media/thumbs/ill-05.png'])
    expect([...flat.values()]).toEqual(['media-illustrations-ill-05.png', 'media-thumbs-ill-05.png'])
  })
})
