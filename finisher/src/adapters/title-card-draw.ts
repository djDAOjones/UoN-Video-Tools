/**
 * Draws a title card that `src/core/title-card.ts` has fitted (VH-127), on
 * the page's canvas or the worker's.
 */

import { CARD_TYPE_FLOOR_PX } from '../config/cards'
import { cardFont, type CardColours, type CardFit, type CardFonts } from '../core/title-card'

/** The 2D drawing a card needs, which a document canvas and an `OffscreenCanvas` both give. */
export type CardContext = Pick<
  CanvasRenderingContext2D,
  'fillStyle' | 'font' | 'textAlign' | 'textBaseline' | 'fillRect' | 'fillText' | 'measureText'
>

/**
 * Draws a fitted card over the whole frame: the ground, then the text in the
 * ink, left-aligned and centred in the safe area's height, with no logo (the
 * owner, 2026-10-19). Each line sits centred in its pitch on the font's own
 * box, so a CJK fallback and Lora share one rhythm.
 *
 * @throws when the fit was refused: a refused card is never drawn, so nothing
 *   is ever clipped or drawn under the floor.
 */
export function drawTitleCard(
  context: CardContext,
  card: CardFit,
  families: CardFonts['families'],
  colours: CardColours,
): void {
  if (card.refused !== null) throw new Error(`a refused title card cannot be drawn (${card.refused.at})`)
  context.fillStyle = colours.ground
  context.fillRect(0, 0, card.frame.widthPx, card.frame.heightPx)
  context.fillStyle = colours.ink
  context.textAlign = 'left'
  context.textBaseline = 'alphabetic'
  let yPx = card.safe.yPx + (card.safe.heightPx - card.heightPx) / 2
  for (const [i, item] of card.laid.entries()) {
    if (i > 0) yPx += item.block.gapEm * CARD_TYPE_FLOOR_PX * card.scale
    const sizePx = item.sizePx * card.scale
    const pitchPx = sizePx * item.block.role.lineHeight
    for (const line of item.lines) {
      for (const piece of line.pieces) {
        context.font = cardFont(item.block.role, sizePx, piece.weight, families)
        const metrics = context.measureText(piece.text)
        const boxPx = metrics.fontBoundingBoxAscent + metrics.fontBoundingBoxDescent
        const baselinePx = yPx + (pitchPx - boxPx) / 2 + metrics.fontBoundingBoxAscent
        context.fillText(piece.text, card.safe.xPx + piece.xPx, baselinePx)
      }
      yPx += pitchPx
    }
  }
}
