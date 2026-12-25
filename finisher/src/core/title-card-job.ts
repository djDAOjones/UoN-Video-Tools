/**
 * The title card in the job (VH-127): the worker's own fit, how long the card
 * holds on the output's frame grid, and the silence under it.
 *
 * The page fits the card first and refuses at a field; the worker fits again
 * with the fonts it has loaded, because a document and a worker can measure
 * the same text differently, and a card that does not fit is never drawn. The
 * card's text is the user's own words: nothing here logs it or puts it in an
 * error's message, which `handleProcess` logs.
 */

import { GAP_SILENCE_BLOCK_SECONDS } from '../config/audio'
import { LONGEST_CLOSING_SECONDS } from '../config/branding'
import { TITLE_CARD_SECONDS } from '../config/cards'
import { JobFailureError } from './failure'
import {
  fit,
  staffCardBlocks,
  submissionCardBlocks,
  type CardBlock,
  type CardFit,
  type CardFonts,
  type FrameSize,
} from './title-card'
import type { TitleCardText } from './title-card-request'

/** How long the card holds, in the output's whole frames. */
export interface TitleCardSpan {
  readonly frames: number
  /** Those frames' length, so the content after the card starts on the frame grid. */
  readonly durationSeconds: number
}

/**
 * {@link TITLE_CARD_SECONDS} rounded to the output's whole frames: 125 at
 * 25 fps, 150 at 29.97 (5.005 s). The content offset is that count over the
 * rate, never the nominal five seconds, so the first content frame lands on
 * the grid the card's frames are on.
 */
export function titleCardSpan(frameRate: number): TitleCardSpan {
  const frames = Math.round(TITLE_CARD_SECONDS * frameRate)
  return { frames, durationSeconds: frames / frameRate }
}

/**
 * What pre-flight adds to the kept length for the size and time estimates:
 * the longest closing and the title card, whether or not either is chosen,
 * since both are chosen after pre-flight (VH-31). Over-stating by a few
 * seconds on a job without them is the safe direction, and ticking the card's
 * box moves no estimate.
 */
export function brandingAllowanceSeconds(frameRate: number): number {
  return LONGEST_CLOSING_SECONDS + titleCardSpan(frameRate).durationSeconds
}

/** One block of the card's silence, planar, at its place on the output's clock. */
export interface SilenceBlock {
  readonly timestampSeconds: number
  readonly channels: Float32Array[]
}

/**
 * Silence from `fromSeconds` to `toSeconds` at the source plan's rate and
 * channel count, a block of at most {@link GAP_SILENCE_BLOCK_SECONDS} at a
 * time and each made only when asked for (AGENTS.md, "Streaming, not
 * buffering"). It is not the source's sound, so it bypasses the chain, as a
 * branding bed does (spec §4.4); the output check's gate leaves it out.
 */
export function* cardSilence(
  fromSeconds: number,
  toSeconds: number,
  sampleRate: number,
  channelCount: number,
): Generator<SilenceBlock> {
  const frames = Math.max(0, Math.round((toSeconds - fromSeconds) * sampleRate))
  const size = Math.max(1, Math.floor(sampleRate * GAP_SILENCE_BLOCK_SECONDS))
  for (let done = 0; done < frames; done += size) {
    const length = Math.min(size, frames - done)
    yield {
      timestampSeconds: fromSeconds + done / sampleRate,
      channels: Array.from({ length: channelCount }, () => new Float32Array(length)),
    }
  }
}

/** A card's blocks, by its layout: the staff card's fields, or Submission's. */
export function titleCardBlocks(card: TitleCardText): CardBlock[] {
  return card.layout === 'staff' ? staffCardBlocks(card.text) : submissionCardBlocks(card.text)
}

/**
 * The worker's own fit of the card, staff or Submission.
 *
 * @throws JobFailureError `title-card-refused` when the fit refuses. The
 *   message says only that: not the field, and never the text, because the
 *   page may show it in development, and no more is said than that a card was on.
 */
export function fitTitleCardForJob(card: TitleCardText, frame: FrameSize, fonts: CardFonts): CardFit {
  const fitted = fit(titleCardBlocks(card), frame, fonts)
  if (fitted.refused !== null) {
    throw new JobFailureError('title-card-refused', "The worker's own fit refused the title card")
  }
  return fitted
}
