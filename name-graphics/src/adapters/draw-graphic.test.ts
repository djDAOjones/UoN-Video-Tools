/**
 * VNG-6: what is asked of the canvas, in order, on a surface that writes it
 * down. The pixels a browser makes of it are the built page's checks.
 */

import { expect, it } from 'vitest'

import type { GraphicDrawing } from '../core/graphic-drawing'
import type { LogoSquare } from '../../../shared/brand/graphic-style'
import { drawGraphic } from './draw-graphic'

const DRAWING: GraphicDrawing = {
  bar: { leftPx: 10, topPx: 20, widthPx: 300, heightPx: 40, colour: '#111111', opacity: 0.95 },
  texts: [
    { text: 'Jo Bell', face: { sizePx: 16, weight: 700 }, fontFamily: 'Arial, sans-serif', direction: 'ltr', colour: '#ffffff', xPx: 30, baselinePx: 36 },
    { text: 'محاضر', face: { sizePx: 12, weight: 400 }, fontFamily: 'Arial, sans-serif', direction: 'rtl', colour: '#ffffff', xPx: 30, baselinePx: 52 },
  ],
}

const LOGO: LogoSquare = {
  box: { leftPx: 2, topPx: 20, widthPx: 8, heightPx: 40 },
  part: { leftPx: 1, topPx: 3, widthPx: 5, heightPx: 7 },
  behind: '#222222',
}

/** The logo's picture as a page holds it, whether it has arrived and how wide it is. */
// @ts-expect-error -- a stand-in: the drawing reads these two and hands the picture on
const picture = (complete: boolean, naturalWidth: number): HTMLImageElement => ({ complete, naturalWidth })

/** A surface that writes down each call with the settings it was made under. */
const recorder = () => {
  const calls: unknown[][] = []
  const surface = {
    font: '', textAlign: 'start' as CanvasTextAlign, textBaseline: 'top' as CanvasTextBaseline, direction: 'inherit' as CanvasDirection,
    fillStyle: '' as CanvasRenderingContext2D['fillStyle'], globalAlpha: 0.5,
    save: () => void calls.push(['save']),
    restore: () => void calls.push(['restore']),
    scale: (x: number, y: number) => void calls.push(['scale', x, y]),
    fillRect: (...box: number[]) => void calls.push(['fill', ...box, surface.fillStyle, surface.globalAlpha]),
    drawImage: (...part: unknown[]) => void calls.push(['picture', ...part, surface.globalAlpha]),
    fillText: (...words: unknown[]) =>
      void calls.push(['words', ...words, surface.font, surface.direction, surface.textAlign, surface.textBaseline, surface.fillStyle, surface.globalAlpha]),
  }
  return { surface, calls }
}

it('draws the bar at its opacity, then each row opaque over it, scaled as a whole', () => {
  const { surface, calls } = recorder()
  drawGraphic(surface, DRAWING, 0.5)
  expect(calls).toEqual([
    ['save'],
    ['scale', 0.5, 0.5],
    ['fill', 10, 20, 300, 40, '#111111', 0.95],
    ['words', 'Jo Bell', 30, 36, '700 16px Arial, sans-serif', 'ltr', 'left', 'alphabetic', '#ffffff', 1],
    ['words', 'محاضر', 30, 52, '400 12px Arial, sans-serif', 'rtl', 'left', 'alphabetic', '#ffffff', 1],
    ['restore'],
  ])
})

it('draws the logo first, opaque: its colour, then its part of the picture over the whole of its square', () => {
  const loaded = picture(true, 50)
  const { surface, calls } = recorder()
  drawGraphic(surface, { ...DRAWING, logo: LOGO }, 0.5, loaded)
  expect(calls.slice(0, 5)).toEqual([
    ['save'],
    ['scale', 0.5, 0.5],
    ['fill', 2, 20, 8, 40, '#222222', 1],
    ['picture', loaded, 1, 3, 5, 7, 2, 20, 8, 40, 1],
    ['fill', 10, 20, 300, 40, '#111111', 0.95],
  ])
  expect(calls.map(([call]) => call)).toEqual(['save', 'scale', 'fill', 'picture', 'fill', 'words', 'words', 'restore'])
})

it.each([
  ['missing', undefined],
  ['still loading', picture(false, 50)],
  ['a file that failed', picture(true, 0)],
])('draws nothing of a graphic whose logo is %s', (_, logoPicture) => {
  const { surface, calls } = recorder()
  expect(() => drawGraphic(surface, { ...DRAWING, logo: LOGO }, 1, logoPicture)).toThrow('not loaded')
  expect(calls).toEqual([])
})

it.each([['loaded', picture(true, 50)], ['failed', picture(true, 0)]])('draws a graphic with no logo as ever, whatever picture it is given: %s', (_, logoPicture) => {
  const alone = recorder()
  drawGraphic(alone.surface, DRAWING, 1)
  const { surface, calls } = recorder()
  drawGraphic(surface, DRAWING, 1, logoPicture)
  expect(calls).toEqual(alone.calls)
  expect(calls.map(([call]) => call)).toEqual(['save', 'scale', 'fill', 'words', 'words', 'restore'])
})
