/** Every duration the video's graphics run to, in seconds (UVT-12). */
export const TIMING = {
  /** The title card alone, before the recording starts under it. */
  cardSeconds: 4.9,
  /** The card's two panels sliding apart over the recording's first moments. */
  revealSeconds: 0.9,
  /** The ending's first card fading in over the recording's last moments. */
  dissolveSeconds: 0.6,
  /** The partners' card, from the recording's end. */
  partnerCardSeconds: 3.4,
  /** The University's card, the last thing in the video. */
  uonCardSeconds: 3.6,
  /** One ending card fading into the next, inside the later card's time. */
  crossfadeSeconds: 0.6,
} as const

/** The title card's entrance: each element's start and length, in seconds from the video's first frame. */
export const ENTRANCE = {
  logo: { startSeconds: 0.1, lengthSeconds: 0.5 },
  illustration: { startSeconds: 0.15, lengthSeconds: 0.6 },
  title: { startSeconds: 0.45, lengthSeconds: 0.5 },
  rule: { startSeconds: 0.6, lengthSeconds: 0.6 },
  subtitle: { startSeconds: 0.8, lengthSeconds: 0.5 },
  /** How far the illustration and logo grow as they arrive: from this scale to 1. */
  illustrationFromScale: 0.86,
  logoFromScale: 0.96,
  /** How far text rises as it arrives, as a fraction of the frame's height. */
  textRise: 0.015,
} as const

/** The ending cards' entrances, in seconds from each card's own start. */
export const ENDING_ENTRANCE = {
  projectLogo: { startSeconds: 0.2, lengthSeconds: 0.5 },
  rule: { startSeconds: 0.4, lengthSeconds: 0.5 },
  /** The first partner's logo; each later one starts `partnerStaggerSeconds` after the one before. */
  partner: { startSeconds: 0.6, lengthSeconds: 0.5 },
  partnerStaggerSeconds: 0.15,
  /** The University's logo fades in at its one size: its brand allows a fade or a push, never a scale. */
  uonLogo: { startSeconds: 0.3, lengthSeconds: 0.7 },
  /** How far a logo rises as it arrives, as a fraction of the frame's height. */
  rise: 0.012,
} as const

/** The page's previews: how much recording is imagined around a card, in seconds. */
export const PREVIEW_TIMING = {
  /** The stand-in recording's length. */
  recordingSeconds: 6,
  /** How long the opening's preview runs past the panels parting. */
  openingTailSeconds: 0.6,
  /** How long before the recording's end the ending's preview starts. */
  endingLeadSeconds: 1.2,
  /** A card at rest is shown this long before it gives way. */
  restBeforeEndSeconds: 0.05,
  /** The preview's frames a second, for its timeline only. */
  frameRate: 25,
} as const

/** The trim's fields. */
export const TRIM = {
  /**
   * A typed end may pass the recording's length by this much and mean its
   * end: times are shown to a tenth of a second, so the length as shown is up
   * to half a tenth past the true one.
   */
  endOverrunSeconds: 0.06,
} as const
