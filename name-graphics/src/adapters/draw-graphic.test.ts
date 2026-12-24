/**
 * VNG-6: what is asked of the canvas, in order, on a surface that writes it
 * down. The pixels a browser makes of it are the built page's checks.
 */

import { expect, it } from 'vitest'

import type { GraphicDrawing } from '../core/graphic-drawing'
import { drawGraphic } from './draw-graphic'

const DRAWING: GraphicDrawing = {
  bar: { leftPx: 10, topPx: 20, widthPx: 300, heightPx: 40, colour: '#111111', opacity: 0.95 },
  texts: [
    { text: 'Jo Bell', face: { sizePx: 16, weight: 700 }, fontFamily: 'Arial, sans-serif', direction: 'ltr', colour: '#ffffff', xPx: 30, baselinePx: 36 },
    { text: 'محاضر', face: { sizePx: 12, weight: 400 }, fontFamily: 'Arial, sans-serif', direction: 'rtl', colour: '#ffffff', xPx: 30, baselinePx: 52 },
  ],
}

/** A surface that writes down each call with the settings it was made under. */
const recorder = () => {
  const calls: unknown[][] = []
  const surface = {
    font: '', textAlign: 'start' as CanvasTextAlign, textBaseline: 'top' as CanvasTextBaseline, direction: 'inherit' as CanvasDirection,
    fillStyle: '' as CanvasRenderingContext2D['fillStyle'], globalAlpha: 0.5,
    save: () => void calls.push(['save']),
    restore: () => void calls.push(['restore']),
    scale: (x: number, y: number) => void calls.push(['scale', x, y]),
    fillRect: (...box: number[]) => void calls.push(['bar', ...box, surface.fillStyle, surface.globalAlpha]),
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
    ['bar', 10, 20, 300, 40, '#111111', 0.95],
    ['words', 'Jo Bell', 30, 36, '700 16px Arial, sans-serif', 'ltr', 'left', 'alphabetic', '#ffffff', 1],
    ['words', 'محاضر', 30, 52, '400 12px Arial, sans-serif', 'rtl', 'left', 'alphabetic', '#ffffff', 1],
    ['restore'],
  ])
})
