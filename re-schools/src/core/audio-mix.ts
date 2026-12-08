/**
 * The finished video's sound, mixed a block at a time (UVT-12): the
 * recording's own, placed where the recording plays and faded at each end,
 * with the music laid over the cards. Everything is counted in frames of
 * sound at the output's sample rate, from the video's first frame.
 */

/** A piece of music and where it plays. */
export interface MusicPlacement {
  readonly left: Float32Array
  readonly right: Float32Array
  /** The output frame its first sample plays at. */
  readonly startFrame: number
  /** What its samples are multiplied by. */
  readonly gain: number
  /** How long it takes to fade in, in frames. */
  readonly fadeInFrames: number
  /** The output frame it starts to fade out at, and for how long; past that it is silent. */
  readonly fadeOutStartFrame: number
  readonly fadeOutFrames: number
}

/** Where the recording's sound plays, and its fades. */
export interface SourceWindow {
  readonly startFrame: number
  readonly endFrame: number
  readonly fadeInFrames: number
  readonly fadeOutFrames: number
}

/** A run of the recording's decoded sound, placed on the output. */
interface SourceChunk {
  readonly startFrame: number
  readonly left: Float32Array
  readonly right: Float32Array
}

/** A block of mixed stereo sound. */
export interface MixedBlock {
  readonly left: Float32Array
  readonly right: Float32Array
}

/** Decibels as a multiplier. */
export function gainFromDb(decibels: number): number {
  return 10 ** (decibels / 20)
}

/** A fade's level at a frame: rising over `fadeIn` frames from `start`, falling over `fadeOut` frames to `end`. */
function envelope(frame: number, start: number, fadeIn: number, fadeOutStart: number, fadeOut: number): number {
  let level = 1
  if (fadeIn > 0 && frame < start + fadeIn) level = Math.max(0, (frame - start) / fadeIn)
  if (frame >= fadeOutStart) level *= fadeOut > 0 ? Math.max(0, 1 - (frame - fadeOutStart) / fadeOut) : 0
  return level
}

/**
 * Mixes the output's sound in order. The recording's sound is pushed as it is
 * decoded; blocks are then rendered up to where it has reached, so no more of
 * it is held than the decoder is ahead by.
 */
export class AudioMixer {
  readonly #source: SourceWindow | null
  readonly #music: readonly MusicPlacement[]
  #chunks: SourceChunk[] = []
  #filledTo: number

  /**
   * @param source - Where the recording's sound plays, or null when it has none.
   * @param music - The music to lay over it.
   */
  constructor(source: SourceWindow | null, music: readonly MusicPlacement[]) {
    this.#source = source
    this.#music = music
    this.#filledTo = source?.startFrame ?? 0
  }

  /** The output frame the recording's sound has been pushed up to. */
  get sourceFilledTo(): number {
    return this.#filledTo
  }

  /**
   * Add a run of the recording's sound.
   *
   * @param startFrame - The output frame its first sample belongs at.
   * @param left - The left channel.
   * @param right - The right channel, as long as the left.
   *
   * A run starting before the last one ended loses its overlap; a gap between
   * runs stays silent; anything outside the recording's window is dropped.
   */
  pushSource(startFrame: number, left: Float32Array, right: Float32Array): void {
    const window = this.#source
    if (window === null) return
    const from = Math.max(startFrame, this.#filledTo, window.startFrame)
    const to = Math.min(startFrame + left.length, window.endFrame)
    if (to <= from) return
    this.#chunks.push({
      startFrame: from,
      left: left.subarray(from - startFrame, to - startFrame),
      right: right.subarray(from - startFrame, to - startFrame),
    })
    this.#filledTo = to
  }

  /**
   * Mix the frames from `from` up to `to`. Blocks are asked for in order, and
   * the recording's sound before `to` is let go once mixed.
   */
  render(from: number, to: number): MixedBlock {
    const length = Math.max(0, to - from)
    const left = new Float32Array(length)
    const right = new Float32Array(length)

    const window = this.#source
    if (window !== null) {
      const fadeOutStart = window.endFrame - window.fadeOutFrames
      for (const chunk of this.#chunks) {
        const start = Math.max(from, chunk.startFrame)
        const end = Math.min(to, chunk.startFrame + chunk.left.length)
        for (let frame = start; frame < end; frame += 1) {
          const level = envelope(frame, window.startFrame, window.fadeInFrames, fadeOutStart, window.fadeOutFrames)
          left[frame - from] = (chunk.left[frame - chunk.startFrame] ?? 0) * level
          right[frame - from] = (chunk.right[frame - chunk.startFrame] ?? 0) * level
        }
      }
      this.#chunks = this.#chunks.filter((chunk) => chunk.startFrame + chunk.left.length > to)
    }

    for (const music of this.#music) {
      const start = Math.max(from, music.startFrame)
      const end = Math.min(to, music.startFrame + music.left.length, music.fadeOutStartFrame + music.fadeOutFrames)
      for (let frame = start; frame < end; frame += 1) {
        const level =
          music.gain * envelope(frame, music.startFrame, music.fadeInFrames, music.fadeOutStartFrame, music.fadeOutFrames)
        left[frame - from] = (left[frame - from] ?? 0) + (music.left[frame - music.startFrame] ?? 0) * level
        right[frame - from] = (right[frame - from] ?? 0) + (music.right[frame - music.startFrame] ?? 0) * level
      }
    }
    return { left, right }
  }
}
