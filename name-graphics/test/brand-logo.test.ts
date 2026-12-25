/**
 * A pack's logo drawn inline (VNG-8): the drawing holds every shape of the
 * pack's own file and no other, and only of a file whose one-path drawing was
 * checked against its render; a file the drawing would change is refused.
 */

import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { BRANDS, packIds, readPack } from '../../shared/brand/packs.mjs'
import { logoDrawing } from '../src/ui/brand'

/**
 * The SHA-256 of each logo file whose one-path drawing was checked against the
 * file's own render: the lobbies' at five times the size, found apart by
 * antialiasing alone (the parent's UVT-11, `LOGO_SHA256` in
 * `scripts/build-lobby.mjs`). A new file's drawing is checked before its digest joins.
 */
const CHECKED = ['956f2d19136400bcd8b391a921c4256a117dd7c16179cb97c7f0025afb763549']

const packs = packIds().filter((id) => readPack(id).logo !== null)
const file = (id: string) => readFileSync(join(BRANDS, id, 'assets', 'logo.svg'))

const open = '<svg width="8" height="4" viewBox="0 0 8 4" fill="none" xmlns="http://www.w3.org/2000/svg">'
const square = '<path d="M0 0H4V4Z" fill="white"/>'

describe("a pack's logo", () => {
  it('is drawn from a file whose drawing was checked, whole: its view box, and every shape in its order', () => {
    expect(packs.length).toBeGreaterThan(0)
    for (const id of packs) {
      const bytes = file(id)
      expect(CHECKED, `${id}: check the new logo's drawing against its render`).toContain(createHash('sha256').update(bytes).digest('hex'))
      const svg = bytes.toString('utf8')
      const shapes = [...svg.matchAll(/ d="([^"]+)"/g)].map((match) => match[1])
      const drawing = logoDrawing(svg)
      expect(drawing.path, id).toBe(shapes.join(' '))
      expect(svg, id).toContain(`viewBox="${drawing.viewBox}"`)
    }
  })

  it('is drawn by a small file as by a large one', () => {
    expect(logoDrawing(`${open}<rect width="8" height="4" fill=""/>${square}<path fill-rule="evenodd" clip-rule="evenodd" d="M5 0H6Z" fill="white"/></svg>`)).toEqual({ viewBox: '0 0 8 4', path: 'M0 0H4V4Z M5 0H6Z' })
  })

  it('is refused where the one path would drop or change a shape', () => {
    for (const body of [
      '',
      '<path d="M0 0H4V4Z" fill="red"/>',
      '<path d="M0 0H4V4Z" fill="white" transform="scale(2)"/>',
      '<path d="M0 0H4V4Z" fill="white" fill-rule="nonzero"/>',
      `<g opacity="0.5">${square}</g>`,
      `<circle r="2" fill="white"/>${square}`,
      `<rect width="8" height="4" fill="white"/>${square}`,
    ]) {
      expect(() => logoDrawing(`${open}${body}</svg>`), body).toThrow('the logo:')
    }
    expect(() => logoDrawing(`<svg viewBox="0 0 8 4" opacity="0.5">${square}</svg>`)).toThrow('the logo:')
  })
})
