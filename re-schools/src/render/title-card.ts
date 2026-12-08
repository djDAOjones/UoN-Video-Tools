/**
 * The title card (UVT-12), after the project's example video: a pale panel
 * with an illustration on the left; on the right the project's logo, the
 * title, a rule and the subtitle. Its parts arrive one after another in the
 * first second, and at the end its two panels slide apart to show the
 * recording.
 */
import { CARD } from '../config/card'
import { ENTRANCE } from '../config/timing'
import type { CardLayout } from '../core/card-layout'
import { easeInOutCubic, easeOutBack, easeOutCubic, progress } from '../core/easing'
import { fitInside } from '../core/frame'
import { cardFont, type Surface } from './surface'

/** The pictures a title card is drawn with. */
export interface TitleCardArt {
  /** The illustration chosen, or null to leave the panel plain. */
  readonly illustration: ImageBitmap | null
  /** The project's logo. */
  readonly projectLogo: ImageBitmap
}

/** How far through an entrance a time is, eased as something arriving. */
function arrival(timeSeconds: number, move: { readonly startSeconds: number; readonly lengthSeconds: number }): number {
  return easeOutCubic(progress(timeSeconds, move.startSeconds, move.lengthSeconds))
}

/**
 * Draw the title card over whatever the surface holds.
 *
 * @param surface - Where to draw.
 * @param width - The frame's width in pixels.
 * @param height - The frame's height in pixels.
 * @param layout - The card's text, fitted.
 * @param art - The card's pictures.
 * @param timeSeconds - The time since the card appeared, which the entrance runs on; Infinity for the card at rest.
 * @param revealShare - How far the panels have slid apart: 0 closed, 1 gone.
 */
export function drawTitleCard(
  surface: Surface,
  width: number,
  height: number,
  layout: CardLayout,
  art: TitleCardArt,
  timeSeconds: number,
  revealShare: number,
): void {
  const split = Math.round(CARD.panelSplitX * width)
  const slide = easeInOutCubic(revealShare)

  // The left panel and its illustration, sliding off to the left.
  surface.save()
  surface.translate(-Math.round(slide * split), 0)
  surface.fillStyle = CARD.panelColour
  surface.fillRect(0, 0, split, height)
  if (art.illustration !== null) {
    const box = CARD.illustration
    const move = progress(timeSeconds, ENTRANCE.illustration.startSeconds, ENTRANCE.illustration.lengthSeconds)
    const scale = ENTRANCE.illustrationFromScale + (1 - ENTRANCE.illustrationFromScale) * easeOutBack(move)
    const size = fitInside(art.illustration.width, art.illustration.height, box.maxWidth * width, box.maxHeight * height)
    surface.globalAlpha = easeOutCubic(move * 2)
    surface.drawImage(
      art.illustration,
      box.centreX * width - (size.width * scale) / 2,
      box.centreY * height - (size.height * scale) / 2,
      size.width * scale,
      size.height * scale,
    )
    surface.globalAlpha = 1
  }
  surface.restore()

  // The right panel: logo, title, rule, subtitle, sliding off to the right.
  surface.save()
  surface.translate(Math.round(slide * (width - split)), 0)
  surface.fillStyle = CARD.groundColour
  surface.fillRect(split, 0, width - split, height)

  const logoIn = arrival(timeSeconds, ENTRANCE.logo)
  const logoScale = ENTRANCE.logoFromScale + (1 - ENTRANCE.logoFromScale) * logoIn
  const logo = fitInside(art.projectLogo.width, art.projectLogo.height, CARD.logo.maxWidth * width, CARD.logo.maxHeight * height)
  const logoCentreX = CARD.logo.left * width + logo.width / 2
  const logoCentreY = CARD.logo.top * height + logo.height / 2
  surface.globalAlpha = logoIn
  surface.drawImage(
    art.projectLogo,
    logoCentreX - (logo.width * logoScale) / 2,
    logoCentreY - (logo.height * logoScale) / 2,
    logo.width * logoScale,
    logo.height * logoScale,
  )

  surface.textAlign = 'left'
  surface.textBaseline = 'alphabetic'
  surface.fillStyle = CARD.inkColour
  const textLeft = CARD.text.left * width
  const rise = ENTRANCE.textRise * height

  const titleIn = arrival(timeSeconds, ENTRANCE.title)
  surface.globalAlpha = titleIn
  surface.font = cardFont('title', height)
  layout.titleLines.forEach((line, index) => {
    surface.fillText(line, textLeft, (layout.titleBaselines[index] ?? 0) * height + (1 - titleIn) * rise)
  })

  const subtitleIn = arrival(timeSeconds, ENTRANCE.subtitle)
  surface.globalAlpha = subtitleIn
  surface.font = cardFont('subtitle', height)
  layout.subtitleLines.forEach((line, index) => {
    surface.fillText(line, textLeft, (layout.subtitleBaselines[index] ?? 0) * height + (1 - subtitleIn) * rise)
  })

  // The rule draws itself from the left.
  const ruleIn = easeInOutCubic(progress(timeSeconds, ENTRANCE.rule.startSeconds, ENTRANCE.rule.lengthSeconds))
  const thickness = Math.max(1, Math.round(CARD.rule.thickness * height))
  surface.globalAlpha = 1
  surface.fillStyle = CARD.ruleColour
  surface.fillRect(
    CARD.rule.left * width,
    Math.round(layout.ruleCentreY * height - thickness / 2),
    (CARD.rule.right - CARD.rule.left) * width * ruleIn,
    thickness,
  )
  surface.restore()
}
