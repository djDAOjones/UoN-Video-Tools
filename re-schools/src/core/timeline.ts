/**
 * When each part of the finished video happens (UVT-12): the title card, the
 * recording, and the ending's cards, in seconds of the finished video.
 */
import { TIMING } from '../config/timing'

/** What a video is to hold. */
export interface TimelineInput {
  /** Whether the title card opens the video. */
  readonly hasTitleCard: boolean
  /** The length of the recording kept, in seconds. */
  readonly recordingSeconds: number
  /** Whether the partners' card closes the video, before the University's. */
  readonly hasPartnerCard: boolean
  /** Whether the University's card closes the video. */
  readonly hasUonCard: boolean
  /** The video's frames a second; the title card lasts a whole number of frames. */
  readonly frameRate: number
}

/** A card of the ending and its time in the video. */
export interface EndingScene {
  readonly kind: 'partners' | 'uon'
  /** When the card's own clock starts: where its fade-in begins. */
  readonly startSeconds: number
  /** How long the card takes to fade in over what is under it. */
  readonly fadeInSeconds: number
  /** When the card gives way to the next, or the video ends. */
  readonly endSeconds: number
}

/** The finished video's times. */
export interface Timeline {
  /** When the recording starts: the title card's length, or 0 without one. */
  readonly recordingStartSeconds: number
  /** When the recording ends. */
  readonly recordingEndSeconds: number
  /** How long the title card's panels take to slide off the recording; 0 without a card. */
  readonly revealSeconds: number
  /** The ending's cards, in order. */
  readonly endingScenes: readonly EndingScene[]
  /** The whole video's length. */
  readonly totalSeconds: number
}

/**
 * Lay a video's parts end to end.
 *
 * The title card's panels part over the recording's first moments and the
 * ending's first card fades in over its last, so neither adds to the length
 * and neither is given more than half of a short recording.
 */
export function buildTimeline(input: TimelineInput): Timeline {
  const recordingSeconds = Math.max(0, input.recordingSeconds)
  const cardFrames = input.hasTitleCard ? Math.round(TIMING.cardSeconds * input.frameRate) : 0
  const recordingStartSeconds = cardFrames / input.frameRate
  const recordingEndSeconds = recordingStartSeconds + recordingSeconds
  const revealSeconds = input.hasTitleCard ? Math.min(TIMING.revealSeconds, recordingSeconds / 2) : 0
  const dissolveSeconds = Math.min(TIMING.dissolveSeconds, recordingSeconds / 2)

  const endingScenes: EndingScene[] = []
  let at = recordingEndSeconds
  const lengths: { kind: EndingScene['kind']; seconds: number }[] = []
  if (input.hasPartnerCard) lengths.push({ kind: 'partners', seconds: TIMING.partnerCardSeconds })
  if (input.hasUonCard) lengths.push({ kind: 'uon', seconds: TIMING.uonCardSeconds })
  lengths.forEach(({ kind, seconds }, index) => {
    const first = index === 0
    endingScenes.push({
      kind,
      startSeconds: first ? at - dissolveSeconds : at,
      fadeInSeconds: first ? dissolveSeconds : TIMING.crossfadeSeconds,
      endSeconds: at + seconds,
    })
    at += seconds
  })
  return { recordingStartSeconds, recordingEndSeconds, revealSeconds, endingScenes, totalSeconds: at }
}
