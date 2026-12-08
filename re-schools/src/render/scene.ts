/**
 * The finished video's graphics at any moment (UVT-12): which card, if any,
 * is over the recording, and how far through its moves it is. The page's
 * previews and the encoder's frames both draw through here.
 */
import type { CardLayout } from '../core/card-layout'
import { easeInOutCubic, progress } from '../core/easing'
import type { Timeline } from '../core/timeline'
import { drawPartnerCard, drawUonCard } from './ending'
import type { Surface } from './surface'
import { drawTitleCard } from './title-card'

/** Every picture a video's graphics are drawn with. */
export interface SceneArt {
  readonly illustration: ImageBitmap | null
  readonly projectLogo: ImageBitmap
  /** The partners chosen, in the order drawn. */
  readonly partnerLogos: readonly ImageBitmap[]
  readonly uonLogo: ImageBitmap
}

/** A video's graphics: its text, its choices, its pictures and its times. */
export interface Scene {
  /** The title card's text, or null for a video with no title card. */
  readonly card: CardLayout | null
  /** Whether the project's logo heads the partners' card. */
  readonly projectLogoOnEnding: boolean
  readonly art: SceneArt
  readonly timeline: Timeline
}

/** Whether the recording is on screen at a time, alone or under a card. */
export function recordingShows(timeline: Timeline, timeSeconds: number): boolean {
  return timeSeconds >= timeline.recordingStartSeconds && timeSeconds < timeline.recordingEndSeconds
}

/**
 * Draw whatever is over the recording at a time: nothing in the middle of
 * the video, and a card that covers the whole frame outside the recording.
 */
export function drawGraphics(surface: Surface, width: number, height: number, scene: Scene, timeSeconds: number): void {
  const { timeline } = scene
  if (scene.card !== null && timeSeconds < timeline.recordingStartSeconds + timeline.revealSeconds) {
    const reveal = progress(timeSeconds, timeline.recordingStartSeconds, timeline.revealSeconds)
    drawTitleCard(surface, width, height, scene.card, scene.art, timeSeconds, timeSeconds < timeline.recordingStartSeconds ? 0 : reveal)
  }
  timeline.endingScenes.forEach((ending, index) => {
    if (timeSeconds < ending.startSeconds) return
    // A card wholly under the next one, once that has faded in, is not drawn.
    const next = timeline.endingScenes[index + 1]
    if (next !== undefined && timeSeconds >= next.startSeconds + next.fadeInSeconds) return
    const opacity = easeInOutCubic(progress(timeSeconds, ending.startSeconds, ending.fadeInSeconds))
    const local = timeSeconds - ending.startSeconds
    if (ending.kind === 'partners') {
      drawPartnerCard(
        surface,
        width,
        height,
        { projectLogo: scene.projectLogoOnEnding ? scene.art.projectLogo : null, partnerLogos: scene.art.partnerLogos },
        local,
        opacity,
      )
    } else {
      drawUonCard(surface, width, height, scene.art.uonLogo, local, opacity)
    }
  })
}
