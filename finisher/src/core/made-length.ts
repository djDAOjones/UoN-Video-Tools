/**
 * How long the video made runs, the card and the closing left out: the one
 * sum behind the running time a Submission's card prints and the length the
 * release guard holds it against (VH-270; VH-215 for the two of them).
 *
 * Pre-flight and the encode both call it, so the number printed and the number
 * made are the same number, with nothing allowed for between them. Each used
 * to end its tracks by a sum of its own, and a finished video was refused
 * where the two fell either side of a half second.
 *
 * It counts what the file is given, not what the source declares: whole
 * frames at the output's rate, and the samples of sound put in. A last frame
 * a hair short of a half second is still shown for its whole place, and a
 * sliver of sound the job leaves out is no part of the video.
 */

/** A decoded frame of the source's picture, in source seconds. */
export interface SourceFrame {
  readonly timestampSeconds: number
  readonly durationSeconds: number
}

/** How the encode moves a frame of the source to its place in the file. */
export interface PicturePlacement {
  /** The source time that lands where the content starts, from {@link contentOriginSeconds}. */
  readonly originSeconds: number
  /** Where the content starts: the title card's length, and any opening's. */
  readonly contentOffsetSeconds: number
  /** The sound encoder's own delay, by which the whole picture is moved later (VH-55); zero with no sound. */
  readonly videoDelaySeconds: number
}

/**
 * The source time the picture is placed from. The shared origin, or the first
 * frame's own time where that is earlier, as when an edit list puts it before
 * zero. Not with a trim: there the first frame starts before the cut by
 * design, and taking it would put the picture up to a frame behind the sound.
 */
export function contentOriginSeconds(
  sharedOriginSeconds: number,
  isTrimmed: boolean,
  firstFrameSeconds: number,
): number {
  return isTrimmed ? sharedOriginSeconds : Math.min(sharedOriginSeconds, firstFrameSeconds)
}

/** Where a frame of the source is put in the file. The encode stamps its frames with this, so the sum below cannot part from it. */
export function placedSeconds(timestampSeconds: number, placement: PicturePlacement): number {
  const sourceTime = Math.max(0, timestampSeconds - placement.originSeconds)
  return placement.contentOffsetSeconds + placement.videoDelaySeconds + sourceTime
}

/** Where a frame of the title card is put in the file, for the same reason. */
export function cardFrameSeconds(
  index: number,
  frameRate: number,
  openingClipSeconds: number,
  videoDelaySeconds: number,
): number {
  return videoDelaySeconds + openingClipSeconds + index / frameRate
}

/**
 * How long the picture runs in the file, in whole frames at its own rate.
 *
 * Mediabunny gives each frame the place its start falls in, fills a place left
 * empty with the frame before, and holds the last frame to the place its end
 * falls in, always for one at least (1.55.2, `media-source.ts`). So the last
 * frame alone says where the picture ends. The arithmetic is written as it is
 * there, on the times the encode gives, since a place is lost or kept by the
 * last digit of a sum.
 *
 * @param last - The last frame of the source the file is given.
 * @param lastCardFrameSeconds - Where the title card's last frame was put, or
 *   `null` with no card: its place is the card's, whatever falls in it next.
 * @returns `null` where that frame was over before the content starts: a part
 *   kept with no picture of its own is given the frame before it.
 */
export function pictureLengthSeconds(
  last: SourceFrame,
  placement: PicturePlacement,
  frameRate: number,
  lastCardFrameSeconds: number | null,
): number | null {
  const startsBefore = last.timestampSeconds < placement.originSeconds
  if (startsBefore && last.timestampSeconds + last.durationSeconds <= placement.originSeconds) return null
  const placeOf = (seconds: number): number => Math.floor(seconds * frameRate)
  const shownFrom = placedSeconds(last.timestampSeconds, placement)
  const endPlace = Math.max(placeOf(shownFrom) + 1, placeOf(shownFrom + last.durationSeconds))
  const contentPlace = placeOf(placement.contentOffsetSeconds + placement.videoDelaySeconds)
  const startPlace =
    lastCardFrameSeconds === null
      ? contentPlace
      : Math.max(placeOf(lastCardFrameSeconds) + 1, contentPlace)
  return (endPlace - startPlace) / frameRate
}

/**
 * How long the sound runs in the file, from where the content starts: how late
 * it joins, and the sound given out. Counted in samples and divided once: the
 * file starts the sound on a whole sample, and two lengths added as seconds
 * can fall a rounding short of a half second that the samples reach.
 *
 * @param givenOutSamples - Every sample given out, the silence that fills a
 *   hole included: never where the last block says it ends, since blocks that
 *   overlap are given out end to end.
 */
export function soundLengthSeconds(audioOffsetSeconds: number, givenOutSamples: number, sampleRate: number): number {
  return (Math.round(audioOffsetSeconds * sampleRate) + givenOutSamples) / sampleRate
}

/**
 * The length made: the longer of the two.
 *
 * @param pictureSeconds - From {@link pictureLengthSeconds}; `null` with no frame.
 * @param soundSeconds - From {@link soundLengthSeconds}; `null` for a silent job.
 * @returns `null` when there is neither, or no finite length: then no card.
 */
export function madeLengthSeconds(
  pictureSeconds: number | null,
  soundSeconds: number | null,
): number | null {
  const lengths = [pictureSeconds, soundSeconds].filter((length): length is number => length !== null)
  if (lengths.length === 0) return null
  const longest = Math.max(...lengths)
  return Number.isFinite(longest) && longest >= 0 ? longest : null
}
