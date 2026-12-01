/**
 * Staff video or Student submission: the switch below step 1
 * (VH-131); since VH-129, the student edition's Coursework submission or
 * Other video, and no switch in the staff edition.
 *
 * The owner asked for it on 2026-10-19 and answered its questions the same
 * day (decisions, 2026-10-19): the page opens on Staff video; the choice is
 * remembered in this browser, as the language is; a submission may have no
 * closing, and whenever it has one, that closing is Internal use only; a
 * staff video keeps Internal use only as a toggle. The title cards that sit
 * under each side are VH-127's and VH-128's.
 */

import type { ClosingControls } from './branding'
import { EDITION, type Edition } from './edition'

export type VideoKind = 'staff' | 'submission' | 'other'

/** Every side, in the page's order: `index.html` holds them all (VH-129). */
export const VIDEO_KINDS: readonly VideoKind[] = ['staff', 'submission', 'other']

/**
 * Each edition's sides, its default first (VH-129, answers 4 and 5): the
 * staff edition has staff videos only, and so no switch; the student edition
 * Coursework submission, with its card, or Other video, with none.
 */
export const VIDEO_KINDS_BY_EDITION: Readonly<Record<Edition, readonly VideoKind[]>> = {
  staff: ['staff'],
  student: ['submission', 'other'],
}

/** The side a page opens on when nothing valid is remembered: its edition's first. */
export function defaultVideoKind(edition: Edition = EDITION): VideoKind {
  return VIDEO_KINDS_BY_EDITION[edition][0]!
}

/** A side that carries a title card: Other video never does (VH-129). */
export type CardVideoKind = Exclude<VideoKind, 'other'>

/** Where the chosen side is remembered, in this browser only. Nothing about it leaves the device. */
export const VIDEO_KIND_PREFERENCE_KEY = 'uon-video-helper:video-kind'

/**
 * Reads the switch's raw value, falling back to the edition's default for
 * anything that is not one of its sides: the DOM is editable, and a stored
 * value may be junk or another edition's.
 */
export function readVideoKind(raw: unknown, edition: Edition = EDITION): VideoKind {
  return VIDEO_KINDS_BY_EDITION[edition].find((kind) => kind === raw) ?? defaultVideoKind(edition)
}

/**
 * The closing controls as the job reads them on each side: a student's
 * closing, on either side, is always Internal use only, whatever the checkbox
 * holds, so an edited page cannot unmark one (VH-131, VH-129). Under None
 * there is no closing to mark, and `brandingChoiceFor` asks for none.
 */
export function closingControlsFor(kind: VideoKind, controls: ClosingControls): ClosingControls {
  return kind === 'staff' ? controls : { ...controls, internal: true }
}
