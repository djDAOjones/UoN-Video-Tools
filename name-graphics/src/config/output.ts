/**
 * The output's numbers (VNG-3): the sizes and frame rate the brief's Output
 * line asks for, and the output spike's test graphic, candidates, checks and
 * measurement. The spike's page (`src/spike/output.ts`) and its runner
 * (`scripts/spike-output.mjs`) read them from here, the runner through Vite;
 * VNG-5 and VNG-6 take the sizes and the frame rate.
 */

/** A frame size in pixels. */
export interface FrameSize {
  readonly width: number
  readonly height: number
}

/** The brief's two sizes: native 3840 × 2160 and the 1920 × 1080 option. */
export const OUTPUT_SIZES = {
  uhd: { width: 3840, height: 2160 },
  hd: { width: 1920, height: 1080 },
} as const satisfies Record<string, FrameSize>

/** How far a graphic has got, in percent, when a screen reader is told: a few milestones, never every percent. */
export const ANNOUNCED_PERCENTS: readonly number[] = [25, 50, 75]

/** A file's size as the page says it: in millions of bytes, never less than a tenth. */
export const BYTES_PER_MEGABYTE = 1_000_000
export const SMALLEST_MEGABYTES_SHOWN = 0.1

/** Frames a second: the UK's 25 [guess: VNG-5 or VNG-6 may offer another]. */
export const FRAME_RATE = 25

/**
 * The spike's test graphic: a translucent bar with a soft trailing edge and
 * an opaque accent block at its left, sliding in from the left; opaque text
 * on it naming the file; everything fading out at the end; a transparent
 * ground. Times in seconds; the bar's geometry as fractions of the frame, the
 * accent's and the places read as fractions of the bar; neutral colours
 * naming no brand. The fade's middle falls on a frame at `FRAME_RATE`.
 */
export const TEST_GRAPHIC = {
  lengthSeconds: 4,
  slideInSeconds: 0.5,
  fadeOutSeconds: 0.4,
  /** The moment the spike reads a held frame: everything in, nothing faded. */
  heldSeconds: 2,
  barLeft: 0.06,
  barTop: 0.76,
  barWidth: 0.5,
  barHeight: 0.13,
  /** Where the bar's soft edge starts, as a fraction of its width. */
  softEdgeFrom: 0.8,
  barAlpha: 0.6,
  barRgb: [22, 22, 22],
  accentWidth: 0.03,
  accentColour: '#ffffff',
  textColour: '#ffffff',
  /** Text height as a fraction of the bar's height. */
  textScale: 0.36,
  /** Text's left edge from the bar's left, as a fraction of the bar's width. */
  textLeft: 0.06,
  barProbe: { across: 0.4, down: 0.92 },
  accentProbe: { across: 0.015, down: 0.5 },
  /** The ground's place, as fractions of the frame: its top-left corner, which the graphic never covers. */
  groundProbe: { across: 0, down: 0 },
} as const

/** A video candidate: a codec mediabunny can write with alpha, in a container that takes it. */
export interface VideoCandidate {
  readonly codec: 'vp9' | 'vp8' | 'av1' | 'avc' | 'hevc'
  readonly container: 'webm' | 'mkv'
  /** The codec's name on the graphic and in the record. */
  readonly label: string
  /** The codec's name as ffprobe reports it. */
  readonly ffprobeName: string
}

/** Every codec mediabunny writes with alpha: WebM's three, and Matroska's VP9 beside the two WebM refuses (VNG-3's plan). */
export const VIDEO_CANDIDATES: readonly VideoCandidate[] = [
  { codec: 'vp9', container: 'webm', label: 'VP9', ffprobeName: 'vp9' },
  { codec: 'vp8', container: 'webm', label: 'VP8', ffprobeName: 'vp8' },
  { codec: 'av1', container: 'webm', label: 'AV1', ffprobeName: 'av1' },
  { codec: 'vp9', container: 'mkv', label: 'VP9', ffprobeName: 'vp9' },
  { codec: 'avc', container: 'mkv', label: 'H.264', ffprobeName: 'h264' },
  { codec: 'hevc', container: 'mkv', label: 'HEVC', ffprobeName: 'hevc' },
]

/** The ffmpeg references, each made from a VP9 WebM file the page labels for it (VNG-3's plan). */
export const REFERENCES = [
  {
    name: 'ref-ffmpeg-prores4444-1080p.mov',
    label: 'ProRes 4444 reference (ffmpeg) · MOV',
    ffprobeName: 'prores',
    ffmpegEncode: ['-c:v', 'prores_ks', '-profile:v', '4444', '-pix_fmt', 'yuva444p10le'],
  },
  {
    name: 'ref-ffmpeg-vp9-1080p.webm',
    label: 'VP9 reference (ffmpeg) · WebM',
    ffprobeName: 'vp9',
    ffmpegEncode: ['-c:v', 'libvpx-vp9', '-pix_fmt', 'yuva420p', '-b:v', '0', '-crf', '30', '-auto-alt-ref', '0'],
  },
] as const

/** Each candidate is made this many times; the record keeps every run and the median. */
export const SPIKE_RUNS = 3

/**
 * The checks' tolerances on alpha, 0 to 255, read back from a lossy file:
 * the ground's above 0 and an opaque place's below 255, and a partly
 * transparent place's either way.
 */
export const ALPHA_TOLERANCE = { endTolerance: 6, middleTolerance: 12 } as const
