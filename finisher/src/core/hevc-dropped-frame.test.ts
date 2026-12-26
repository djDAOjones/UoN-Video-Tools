import { describe, expect, it } from 'vitest'

import { holdsDroppedHevcFrame } from './hevc-dropped-frame'

/** A unit's first header byte, by its type. */
const header = (type: number): number => type << 1
const [TRAILING, DECODABLE, DROPPED, DROPPED_TOO, NOTES] = [1, 6, 8, 9, 39]

function description(lengthSize: number): Uint8Array {
  const bytes = new Uint8Array(23)
  bytes[21] = 0xfc | (lengthSize - 1)
  return bytes
}

describe('an HEVC frame Mediabunny drops after the first key frame (VH-270)', () => {
  it.each([
    [TRAILING, false],
    [DECODABLE, false],
    [DROPPED, true],
    [DROPPED_TOO, true],
  ])('is told by its unit’s type: %i is %s', (type, isDropped) => {
    expect(holdsDroppedHevcFrame(Uint8Array.from([0, 0, 0, 2, header(type), 1]), description(4))).toBe(isDropped)
    expect(holdsDroppedHevcFrame(Uint8Array.from([0, 2, header(type), 1]), description(2))).toBe(isDropped)
    expect(holdsDroppedHevcFrame(Uint8Array.from([0, 0, 1, header(type), 1]), null)).toBe(isDropped)
  })

  it('is found after a unit that is no frame, and not in that unit’s own bytes', () => {
    const notes = [0, 0, 0, 3, header(NOTES), 1, header(DROPPED)]
    expect(holdsDroppedHevcFrame(Uint8Array.from([...notes, 0, 0, 0, 2, header(DROPPED), 1]), description(4))).toBe(true)
    expect(holdsDroppedHevcFrame(Uint8Array.from([...notes, 0, 0, 0, 2, header(TRAILING), 1]), description(4))).toBe(false)
  })

  it('is not found in a packet cut short, or in none', () => {
    expect(holdsDroppedHevcFrame(Uint8Array.from([0, 0, 0, 2]), description(4))).toBe(false)
    expect(holdsDroppedHevcFrame(new Uint8Array(0), null)).toBe(false)
  })
})
