import { describe, expect, it } from 'vitest'

import { ENDING_ENTRANCE } from '../config/timing'
import { drawUonCard } from './ending'
import type { Surface } from './surface'

/** One logo drawn: its place, its size and how solid it was. */
interface Drawn {
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
  readonly alpha: number
}

/**
 * A surface that keeps each picture drawn on it, where it lands on the frame,
 * and draws nothing: a move of the origin counts, kept and put back as a canvas keeps it.
 */
function recordingSurface(): { surface: Surface; drawn: Drawn[] } {
  const drawn: Drawn[] = []
  let origin = { x: 0, y: 0, alpha: 1 }
  const kept: (typeof origin)[] = []
  const surface: Surface = {
    globalAlpha: 1,
    fillStyle: '',
    font: '',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    save: () => {
      kept.push({ ...origin, alpha: surface.globalAlpha })
    },
    restore: () => {
      origin = kept.pop() ?? origin
      surface.globalAlpha = origin.alpha
    },
    translate: (x: number, y: number) => {
      origin = { ...origin, x: origin.x + x, y: origin.y + y }
    },
    fillRect: () => undefined,
    fillText: () => undefined,
    measureText: () => {
      throw new Error('the University’s card has no text to measure')
    },
    drawImage(_image: unknown, x: number, y: number, width?: number, height?: number) {
      drawn.push({ x: origin.x + x, y: origin.y + y, width: width ?? Number.NaN, height: height ?? Number.NaN, alpha: surface.globalAlpha })
    },
  }
  return { surface, drawn }
}

/** A stand-in for the University's logo, its shape all the drawing reads. */
const LOGO: ImageBitmap = { width: 1200, height: 400, close: () => undefined }

describe("the University's card", () => {
  // Every tenth of a second through the logo's entrance, and the card at rest.
  const times = [...Array.from({ length: 21 }, (_, index) => index / 10), Number.POSITIVE_INFINITY]

  // The brand allows the University's mark a fade or a push, never a scale; this card fades, so its logo never moves.
  it('fades its logo in at one size and place, never scaling or moving it', () => {
    const { surface, drawn } = recordingSurface()
    for (const time of times) drawUonCard(surface, 1920, 1080, LOGO, time, 1)
    expect(drawn).toHaveLength(times.length)
    const atRest = drawn.at(-1)
    expect(atRest).toMatchObject({ width: 576, height: 192, x: 672, y: 444, alpha: 1 })
    for (const each of drawn) expect({ ...each, alpha: 1 }).toEqual(atRest)
  })

  it('brings the logo from clear to solid, never back', () => {
    const { surface, drawn } = recordingSurface()
    for (const time of times) drawUonCard(surface, 1920, 1080, LOGO, time, 1)
    const alphas = drawn.map((each) => each.alpha)
    expect(alphas[0]).toBe(0)
    expect(alphas.at(-1)).toBe(1)
    alphas.slice(1).forEach((alpha, index) => expect(alpha).toBeGreaterThanOrEqual(alphas[index] ?? 0))
    const end = ENDING_ENTRANCE.uonLogo.startSeconds + ENDING_ENTRANCE.uonLogo.lengthSeconds
    expect(drawn[times.indexOf(Math.round(end * 10) / 10)]?.alpha).toBe(1)
  })

  it('is part-way solid half-way through its entrance: a fade, not a cut', () => {
    const { surface, drawn } = recordingSurface()
    drawUonCard(surface, 1920, 1080, LOGO, ENDING_ENTRANCE.uonLogo.startSeconds + ENDING_ENTRANCE.uonLogo.lengthSeconds / 2, 1)
    const alpha = drawn[0]?.alpha ?? Number.NaN
    expect(alpha).toBeGreaterThan(0.1)
    expect(alpha).toBeLessThan(0.99)
  })
})
