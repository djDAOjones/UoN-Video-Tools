/**
 * What the cards are drawn on (UVT-12): the part of a 2D canvas context the
 * drawing uses, so the page's canvas and the worker's offscreen one both fit.
 */
import { CARD } from '../config/card'
import type { CardField, MeasureText } from '../core/card-layout'

/** The 2D drawing calls the cards use, common to a page's canvas and an offscreen one. */
export type Surface = Pick<
  OffscreenCanvasRenderingContext2D,
  | 'save'
  | 'restore'
  | 'translate'
  | 'fillRect'
  | 'drawImage'
  | 'fillText'
  | 'measureText'
  | 'fillStyle'
  | 'globalAlpha'
  | 'font'
  | 'textAlign'
  | 'textBaseline'
>

/** The frame the text is measured at; any size gives the same fractions. */
const MEASURE_FRAME = { widthPx: 1920, heightPx: 1080 } as const

/** A field's CSS font for a frame of the given height. */
export function cardFont(field: CardField, frameHeightPx: number): string {
  const face = field === 'title' ? CARD.title : CARD.subtitle
  return `${face.weight} ${face.size * frameHeightPx}px "${CARD.fontFamily}"`
}

/**
 * A measure of the card's text on a surface, for {@link layoutCard}. The
 * card's faces must be registered first, or the browser measures a fallback.
 */
export function measureOn(surface: Surface): MeasureText {
  return (text, field) => {
    surface.save()
    surface.font = cardFont(field, MEASURE_FRAME.heightPx)
    const width = surface.measureText(text).width
    surface.restore()
    return width / MEASURE_FRAME.widthPx
  }
}

/** The descriptors the card's two faces are registered with. */
const FACES = { light: { weight: '300' }, regular: { weight: '400' } } as const

/**
 * Register the card's two faces, in a page's `document.fonts` or a worker's `self.fonts`.
 *
 * @param fonts - The set to add them to.
 * @param light - Source Sans 3 Light's file.
 * @param regular - Source Sans 3 Regular's file.
 */
export async function registerFonts(fonts: FontFaceSet, light: ArrayBuffer, regular: ArrayBuffer): Promise<void> {
  const faces = [new FontFace(CARD.fontFamily, light, FACES.light), new FontFace(CARD.fontFamily, regular, FACES.regular)]
  for (const face of faces) {
    await face.load()
    fonts.add(face)
  }
}
