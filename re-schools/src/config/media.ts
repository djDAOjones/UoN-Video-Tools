/** What the video is encoded as, and the sound's levels (UVT-12). */

/** The picture: H.264 in an MP4, as the Video Finisher makes. */
export const VIDEO = {
  /** Bits spent per pixel per frame: about 10 Mbit/s at 1080p25. */
  bitsPerPixel: 0.2,
  /** The bitrate never falls below this, nor rises above the ceiling, whatever the frame's size. */
  minBitsPerSecond: 4_000_000,
  maxBitsPerSecond: 45_000_000,
  /** A key frame at least this often, in seconds, so a player can seek. */
  keyFrameIntervalSeconds: 2,
  /** The frame rate assumed when a recording's own cannot be read. */
  fallbackFrameRate: 25,
  /** A measured rate within this share of a standard rate is taken as that rate. */
  frameRateTolerance: 0.01,
  /** The frame's shape: the cards are drawn for 16:9, and a recording of another shape is fitted inside it. */
  aspect: { width: 16, height: 9 },
  /** The colour around a recording that is not 16:9. */
  padColour: '#000000',
} as const

/** The rates a recording is expected to run at, in frames a second. */
export const STANDARD_FRAME_RATES = [24000 / 1001, 24, 25, 30000 / 1001, 30, 50, 60000 / 1001, 60] as const

/** The sound: AAC in stereo, the recording's own passed through untouched but for a fade at each end. */
export const AUDIO = {
  bitsPerSecond: 192_000,
  /** The most channels a recording's sound may have: mono or stereo; surround is refused, never guessed at. */
  maxSourceChannels: 2,
  /** The rate used when a recording has no sound of its own. */
  fallbackSampleRate: 48_000,
  /** The frames mixed and handed to the encoder at a time. */
  blockFrames: 4_800,
  /** The recording's sound fades in and out over these lengths, so a cut never clicks. */
  sourceFadeInSeconds: 0.01,
  sourceFadeOutSeconds: 0.15,
  /**
   * The music's gains, in decibels, bringing each sting to about −20 LUFS, a
   * step under speech delivered at −16 LUFS: the opening measures −15.6 LUFS
   * and the closing −14.6 LUFS as supplied (ffmpeg's ebur128, 2026-12-08).
   */
  openingGainDb: -4.4,
  closingGainDb: -5.4,
  /** The music's own fade in, and its fade out where it is cut short. */
  musicFadeInSeconds: 0.25,
  musicFadeOutSeconds: 0.9,
  /** The closing music starts this long before the recording ends, under the dissolve. */
  closingLeadSeconds: 0.3,
} as const

/**
 * The probe that measures the sound encoder's delay: a short burst at a known
 * time in half a second of silence, encoded, decoded and found again.
 */
export const DELAY_PROBE = {
  seconds: 0.5,
  burstAtSeconds: 0.2,
  burstSeconds: 0.005,
  burstLevel: 0.9,
  /** A decoded sample louder than this is the burst. */
  foundAboveLevel: 0.4,
  /** A measured delay longer than this is a failed probe, not a delay. */
  maxDelaySeconds: 0.2,
} as const

/**
 * How a finished file is named in the browser's private storage: each video
 * under its own name, `re-schools-video-<a random UUID>.mp4`, so two tabs
 * never share a file and files a closed tab left behind can be found and
 * removed. `firstName` is the one fixed name the tool's first build wrote.
 */
export const OUTPUT_STORE = { prefix: 're-schools-video-', extension: '.mp4', firstName: 're-schools-video.mp4' } as const
