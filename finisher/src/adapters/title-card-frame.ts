/**
 * The title card's picture for the job (VH-127): the worker's own fonts, and
 * the card drawn with them. Its fit, its length and its silence are
 * `src/core/title-card-job.ts`'s.
 *
 * The card's text is the user's own words: nothing here logs it or puts it in
 * an error's message.
 */

import { errorKind } from '../../../shared/core/error-kind'
import { log } from '../../../shared/core/logger'
import { drawTitleCard } from './title-card-draw'
import { CARD_HEADING_FAMILY, cardFamilies, type FrameSize } from '../core/title-card'
import { fitTitleCardForJob } from '../core/title-card-job'
import type { TitleCardRequest } from '../core/title-card-request'

/** The worker's own scope, as far as this file uses it: a page's `self`, whose type the app project reads, has no fonts. */
declare const self: { readonly fonts: Pick<FontFaceSet, 'add'> }

/**
 * Loads Lora Bold into the worker's own fonts, which a document's never reach.
 * One that fails to load leaves Georgia in place, as on the page
 * (`brand-assets.ts`), and the fit then measures Georgia.
 */
async function loadHeadingFont(url: string): Promise<void> {
  const face = new FontFace(CARD_HEADING_FAMILY, `url(${JSON.stringify(url)}) format('woff2')`, {
    weight: '700',
    style: 'normal',
  })
  try {
    self.fonts.add(await face.load())
  } catch (cause) {
    log.warn('worker', 'heading font did not load; the title card falls back to Georgia', {
      error: errorKind(cause),
    })
  }
}

/**
 * The card, fitted with the worker's fonts and drawn once at the output's size.
 * The pipeline holds this one picture for the card's frames.
 *
 * @throws JobFailureError `title-card-refused` when the worker's fit refuses.
 */
export async function drawTitleCardFrame(
  request: TitleCardRequest,
  frame: FrameSize,
): Promise<OffscreenCanvas> {
  if (request.headingFontUrl !== null) await loadHeadingFont(request.headingFontUrl)
  const canvas = new OffscreenCanvas(frame.widthPx, frame.heightPx)
  const context = canvas.getContext('2d', { alpha: false })
  if (!context) throw new Error('Could not create a 2D context for the title card')
  const families = cardFamilies(request.cjkFontStack)
  const measure = (font: string, text: string): number => {
    context.font = font
    return context.measureText(text).width
  }
  const card = fitTitleCardForJob(request, frame, { families, measure })
  drawTitleCard(context, card, families, request.colours)
  return canvas
}
