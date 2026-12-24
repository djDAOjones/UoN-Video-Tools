/**
 * Draws a graphic on a canvas (VNG-6): the bar, then the words over it, from
 * the core's data. It is drawn once, in full; the preview, the still and each
 * frame of the video are that one drawing.
 */

import type { GraphicDrawing } from '../core/graphic-drawing'

/** The part of a canvas's drawing surface used here, an `OffscreenCanvas`'s too. */
type DrawingSurface = Pick<
  CanvasRenderingContext2D,
  | 'font'
  | 'textAlign'
  | 'textBaseline'
  | 'direction'
  | 'fillStyle'
  | 'globalAlpha'
  | 'fillRect'
  | 'fillText'
  | 'save'
  | 'restore'
  | 'scale'
>

/**
 * Draws the graphic, shown in full, on a clear surface. Its lengths are the
 * native frame's; a smaller frame is the same layout through the canvas's own
 * scale, never type set again at a smaller size, which a device may space
 * differently.
 *
 * @param surface - The surface to draw on, left with the settings it had.
 * @param drawing - The bar and the words, from `drawingOf`.
 * @param scale - The frame's width over the native frame's.
 */
export function drawGraphic(surface: DrawingSurface, { bar, texts }: GraphicDrawing, scale: number): void {
  surface.save()
  surface.scale(scale, scale)
  surface.globalAlpha = bar.opacity
  surface.fillStyle = bar.colour
  surface.fillRect(bar.leftPx, bar.topPx, bar.widthPx, bar.heightPx)
  surface.globalAlpha = 1
  surface.textAlign = 'left'
  surface.textBaseline = 'alphabetic'
  for (const { text, face, fontFamily, direction, colour, xPx, baselinePx } of texts) {
    surface.font = `${face.weight} ${face.sizePx}px ${fontFamily}`
    surface.direction = direction
    surface.fillStyle = colour
    surface.fillText(text, xPx, baselinePx)
  }
  surface.restore()
}
