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

/** A place Unicode keeps for no letter ever, so whatever a typeface shows there is no letter. */
const NEVER_A_LETTER = /\p{Noncharacter_Code_Point}/u

/** One of those, which no typeface answers for: every browser draws its own empty box, as it does for any letter it lacks. */
const EMPTY_BOX = '\uffff'

/** A place with no letter in it, as far as the browser's own Unicode knows: a letter newer than the browser reads so too. */
const UNASSIGNED = /\p{Unassigned}/u

/**
 * Two such places Unicode leaves empty for good, one among its first 65,536
 * and one beyond: the capital of the Greek final sigma, and a mathematical h
 * it has elsewhere. A typeface that answers for an empty place, as GNU Unifont
 * does with a picture of the place's number, shows its picture here too.
 */
const LEFT_EMPTY = ['\u03a2', '\u{1d455}']

/** A mark that is written on another letter. */
const MARK = /\p{Mark}/u

/** What Chromium draws for some marks it lacks, measured alone: the dotted circle it sets them on and the empty box, in either order. */
const BOX_ON_A_CIRCLE = [`\u25cc${EMPTY_BOX}`, `${EMPTY_BOX}\u25cc`]

/**
 * A ruler over a canvas's drawing surface. Each row is set from its left end
 * whichever way it runs, so its ink reaches right from the text's start; its
 * direction orders the marks and numbers inside it.
 *
 * A letter is one the device can draw unless it measures, on every side, as
 * the browser's empty box; or, where Unicode has no letter, as a typeface's
 * picture of an empty place; or, for a mark, as the empty box on its circle
 * (VNG-20). A letter newer than the browser is kept where a typeface draws it
 * in a shape of its own. Measured: on a Mac, in Chromium, Chrome, Firefox and
 * WebKit on 2026-12-23, where of 33,656 common characters none that has a
 * typeface measured as the empty box; on GitHub's Ubuntu 24.04, in Chromium,
 * Firefox and WebKit on 2026-12-24, with Unifont and without. Windows is not
 * measured.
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
      if (NEVER_A_LETTER.test(character)) return false
      const letter = inkOf(character, face, fontFamily, 'ltr')
      const measuresAs = (other: string): boolean => {
        const box = inkOf(other, face, fontFamily, 'ltr')
        return (
          letter.leftPx === box.leftPx &&
          letter.rightPx === box.rightPx &&
          letter.abovePx === box.abovePx &&
          letter.belowPx === box.belowPx
        )
      }
      return ![
        EMPTY_BOX,
        ...(UNASSIGNED.test(character) ? LEFT_EMPTY : []),
        ...(MARK.test(character) ? BOX_ON_A_CIRCLE : []),
      ].some(measuresAs)
    },
  }
}
