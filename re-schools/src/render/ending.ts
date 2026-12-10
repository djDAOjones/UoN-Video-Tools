/**
 * The ending's cards (UVT-12): the project's logo over the partners chosen,
 * on white, then the University's logo on Nottingham Blue.
 */
import { CARD, ENDING } from '../config/card'
import { ENDING_ENTRANCE } from '../config/timing'
import { easeInOutCubic, easeOutCubic, progress } from '../core/easing'
import { fitInside } from '../core/frame'
import type { Surface } from './surface'

/** The logos the partners' card is drawn with. */
export interface PartnerCardArt {
  /** The project's logo, or null to leave it off. */
  readonly projectLogo: ImageBitmap | null
  /** The partners' logos, left to right. */
  readonly partnerLogos: readonly ImageBitmap[]
}

/** A logo's size at a share of the frame's area, held inside the limits. */
function weighedSize(logo: ImageBitmap, area: number, maxWidth: number, maxHeight: number): { width: number; height: number } {
  if (logo.width <= 0 || logo.height <= 0) return { width: 0, height: 0 }
  const scale = Math.sqrt(area / (logo.width * logo.height))
  return fitInside(logo.width, logo.height, Math.min(maxWidth, logo.width * scale), Math.min(maxHeight, logo.height * scale))
}

/**
 * Draw the partners' card.
 *
 * @param surface - Where to draw.
 * @param width - The frame's width in pixels.
 * @param height - The frame's height in pixels.
 * @param art - The card's logos.
 * @param timeSeconds - The time since the card began to appear; Infinity for the card at rest.
 * @param opacity - How solid the whole card is, 0 to 1, as it fades in over what is under it.
 */
export function drawPartnerCard(
  surface: Surface,
  width: number,
  height: number,
  art: PartnerCardArt,
  timeSeconds: number,
  opacity: number,
): void {
  surface.save()
  surface.globalAlpha = opacity
  surface.fillStyle = ENDING.partnerGroundColour
  surface.fillRect(0, 0, width, height)
  const rise = ENDING_ENTRANCE.rise * height
  const hasPartners = art.partnerLogos.length > 0

  if (art.projectLogo !== null) {
    const box = ENDING.projectLogo
    const arrived = easeOutCubic(progress(timeSeconds, ENDING_ENTRANCE.projectLogo.startSeconds, ENDING_ENTRANCE.projectLogo.lengthSeconds))
    const size = fitInside(art.projectLogo.width, art.projectLogo.height, box.maxWidth * width, box.maxHeight * height)
    // Alone on the card, the project's logo takes the middle.
    const centreY = (hasPartners ? box.centreY : ENDING.rowCentreY.alone) * height
    surface.globalAlpha = opacity * arrived
    surface.drawImage(art.projectLogo, box.centreX * width - size.width / 2, centreY - size.height / 2 + (1 - arrived) * rise, size.width, size.height)
    if (hasPartners) {
      // The rule opens from its middle.
      const open = easeInOutCubic(progress(timeSeconds, ENDING_ENTRANCE.rule.startSeconds, ENDING_ENTRANCE.rule.lengthSeconds))
      const thickness = Math.max(1, Math.round(ENDING.rule.thickness * height))
      const full = (ENDING.rule.right - ENDING.rule.left) * width
      const middle = ((ENDING.rule.left + ENDING.rule.right) / 2) * width
      surface.globalAlpha = opacity
      surface.fillStyle = CARD.ruleColour
      surface.fillRect(middle - (full * open) / 2, Math.round(ENDING.rule.centreY * height - thickness / 2), full * open, thickness)
    }
  }

  if (hasPartners) {
    const withLogo = art.projectLogo !== null
    const area = (withLogo ? ENDING.logoArea.withProjectLogo : ENDING.logoArea.alone) * width * height
    const maxHeight = (withLogo ? ENDING.logoMaxHeight.withProjectLogo : ENDING.logoMaxHeight.alone) * height
    const sizes = art.partnerLogos.map((logo) => weighedSize(logo, area, ENDING.logoMaxWidth * width, maxHeight))
    const gap = ENDING.logoGap * width
    const rowWidth = sizes.reduce((sum, size) => sum + size.width, 0) + gap * (sizes.length - 1)
    const centreY = (withLogo ? ENDING.rowCentreY.withProjectLogo : ENDING.rowCentreY.alone) * height
    let left = (width - rowWidth) / 2
    art.partnerLogos.forEach((logo, index) => {
      const size = sizes[index] ?? { width: 0, height: 0 }
      const start = ENDING_ENTRANCE.partner.startSeconds + index * ENDING_ENTRANCE.partnerStaggerSeconds
      const arrived = easeOutCubic(progress(timeSeconds, start, ENDING_ENTRANCE.partner.lengthSeconds))
      surface.globalAlpha = opacity * arrived
      surface.drawImage(logo, left, centreY - size.height / 2 + (1 - arrived) * rise, size.width, size.height)
      left += size.width + gap
    })
  }
  surface.restore()
}

/**
 * Draw the University's card: its white logo on Nottingham Blue. The
 * University's brand allows its mark to fade or push, never to scale, as the
 * Finisher's closings do (UVT-18, step 2): the card fades in over the one
 * before, then the logo fades in at its one size, where it stays.
 *
 * @param surface - Where to draw.
 * @param width - The frame's width in pixels.
 * @param height - The frame's height in pixels.
 * @param logo - The University's logo, white.
 * @param timeSeconds - The time since the card began to appear; Infinity for the card at rest.
 * @param opacity - How solid the whole card is, 0 to 1.
 */
export function drawUonCard(surface: Surface, width: number, height: number, logo: ImageBitmap, timeSeconds: number, opacity: number): void {
  surface.save()
  surface.globalAlpha = opacity
  surface.fillStyle = ENDING.uonGroundColour
  surface.fillRect(0, 0, width, height)
  const arrived = easeOutCubic(progress(timeSeconds, ENDING_ENTRANCE.uonLogo.startSeconds, ENDING_ENTRANCE.uonLogo.lengthSeconds))
  const logoWidth = ENDING.uonLogo.width * width
  const logoHeight = logo.width > 0 ? (logoWidth * logo.height) / logo.width : 0
  surface.globalAlpha = opacity * arrived
  surface.drawImage(logo, ENDING.uonLogo.centreX * width - logoWidth / 2, ENDING.uonLogo.centreY * height - logoHeight / 2, logoWidth, logoHeight)
  surface.restore()
}
