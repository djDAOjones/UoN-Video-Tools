/**
 * Measures text on a canvas (VNG-5): the one way the page, and later the
 * preview and the export (VNG-6), learn how far shaped letters reach, and
 * which letters no typeface on the device has, in the face the export draws.
 * Nothing is drawn and nothing leaves the canvas.
 */

import type { TextRuler } from '../core/text-fit'

/** The part of a canvas's drawing surface the measuring uses, an `OffscreenCanvas`'s in a worker too. */
type TextSurface = Pick<
  CanvasRenderingContext2D,
  'font' | 'textAlign' | 'textBaseline' | 'direction' | 'measureText'
>

/** A character Unicode never gives a letter, so every browser draws its own empty box for it, the box it draws for any letter it lacks. */
const NEVER_A_LETTER = '\uffff'

/**
 * A ruler over a canvas's drawing surface. Each row is set from its left end
 * whichever way it runs, so its ink reaches right from the text's start; its
 * direction orders the marks and numbers inside it. A letter is one the device
 * can draw unless it measures, on every side, as the browser's empty box: so
 * in Chromium, Chrome, Firefox and WebKit on 2026-12-23, and of 33,656 common
 * characters none that has a typeface measured so.
 *
 * @param surface - The surface to measure on; its text settings are changed.
 * @returns The ruler `fitForm` takes.
 */
export function rulerOn(surface: TextSurface): TextRuler {
  const inkOf: TextRuler['inkOf'] = (text, { sizePx, weight }, fontFamily, direction) => {
    surface.font = `${weight} ${sizePx}px ${fontFamily}`
    surface.textAlign = 'left'
    surface.textBaseline = 'alphabetic'
    surface.direction = direction
    const ink = surface.measureText(text)
    return {
      leftPx: ink.actualBoundingBoxLeft,
      rightPx: ink.actualBoundingBoxRight,
      abovePx: ink.actualBoundingBoxAscent,
      belowPx: ink.actualBoundingBoxDescent,
    }
  }
  return {
    inkOf,
    canDraw: (character, face, fontFamily) => {
      const letter = inkOf(character, face, fontFamily, 'ltr')
      const box = inkOf(NEVER_A_LETTER, face, fontFamily, 'ltr')
      return (
        letter.leftPx !== box.leftPx ||
        letter.rightPx !== box.rightPx ||
        letter.abovePx !== box.abovePx ||
        letter.belowPx !== box.belowPx
      )
    },
  }
}
