/**
 * Draws a graphic on a canvas (VNG-6): the logo's square, where its style has
 * one (VNG-7), the bar, then the words over it, from the core's data. The
 * preview and each file are drawn by this from the same data; a video's
 * frames are all one drawing of it.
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
  | 'drawImage'
  | 'save'
  | 'restore'
  | 'scale'
>

/** Whether a picture has arrived and is one: a file that failed to load is complete with no width. */
const isLoaded = (picture: HTMLImageElement | undefined): boolean =>
  picture !== undefined && picture.complete && picture.naturalWidth > 0

/**
 * Draws the graphic, shown in full, on a clear surface. Its lengths are the
 * native frame's; a smaller frame is the same layout through the canvas's own
 * scale, never type set again at a smaller size, which a device may space
 * differently.
 *
 * @param surface - The surface to draw on, left with the settings it had.
 * @param drawing - The logo's square, the bar and the words, from `drawingOf`.
 * @param scale - The frame's width over the native frame's.
 * @param logoPicture - The pack's logo file, loaded, for a drawing that has its square; a drawing without one ignores it.
 * @throws Where the drawing has a logo and its picture is missing or not loaded, before anything is drawn: a canvas
 *   draws a picture still loading as nothing, and a graphic is never shown or saved without its logo.
 */
export function drawGraphic(
  surface: DrawingSurface,
  { logo, bar, texts }: GraphicDrawing,
  scale: number,
  logoPicture?: HTMLImageElement,
): void {
  if (logo !== undefined && !isLoaded(logoPicture)) throw new Error("the logo's picture is not loaded")
  surface.save()
  surface.scale(scale, scale)
  if (logo !== undefined && logoPicture !== undefined) {
    const { box, part, behind } = logo
    surface.globalAlpha = 1
    surface.fillStyle = behind
    surface.fillRect(box.leftPx, box.topPx, box.widthPx, box.heightPx)
    surface.drawImage(
      logoPicture,
      part.leftPx, part.topPx, part.widthPx, part.heightPx,
      box.leftPx, box.topPx, box.widthPx, box.heightPx,
    )
  }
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
