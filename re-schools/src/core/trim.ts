/** The part of a recording kept (UVT-12): the start and end as set, checked against its length. */
import { TRIM } from '../config/timing'
import { formatTime, parseTime } from './text'

/**
 * A time field: the text shown, and the exact time behind it where the page
 * set it (the recording's length, the player's position). Text is shown to a
 * tenth of a second; a field the user has not typed in keeps its exact time.
 */
export interface TimeField {
  readonly text: string
  /** The exact time, in seconds; null once the user has typed, when the text is the time. */
  readonly exactSeconds: number | null
}

/** A field set by the page to an exact time. */
export function exactField(seconds: number): TimeField {
  return { text: formatTime(seconds), exactSeconds: seconds }
}

/** A field as the user typed it. */
export function typedField(text: string): TimeField {
  return { text, exactSeconds: null }
}

/** A field's time in seconds, or null where its text is not a time. */
export function fieldSeconds(field: TimeField): number | null {
  return field.exactSeconds ?? parseTime(field.text)
}

/** The part kept, in seconds of the recording, or what is wrong with a field. */
export interface TrimReading {
  /** The part kept; null while either field is wrong. */
  readonly trim: { readonly startSeconds: number; readonly endSeconds: number } | null
  /** What to do about each field, in words for the user; null where it is right. */
  readonly startProblem: string | null
  readonly endProblem: string | null
}

/**
 * Read the start and end against a recording's length.
 *
 * @param start - The start in seconds, or null where the field is not a time.
 * @param end - The end in seconds, or null where the field is not a time.
 * @param lengthSeconds - The recording's exact length.
 * @returns The part kept, each time as entered: only an end past the length, by no more than a shown time's rounding, is brought back to it.
 */
export function readTrim(start: number | null, end: number | null, lengthSeconds: number): TrimReading {
  const startProblem = start === null ? 'Type a time, such as 0:05.5 for five and a half seconds in.' : null
  if (end === null) return { trim: null, startProblem, endProblem: 'Type a time, such as 4:30 for four and a half minutes in.' }
  if (end > lengthSeconds + TRIM.endOverrunSeconds) {
    return { trim: null, startProblem, endProblem: `The recording is ${formatTime(lengthSeconds)} long. Type an earlier end.` }
  }
  const endSeconds = Math.min(end, lengthSeconds)
  if (start === null) return { trim: null, startProblem, endProblem: null }
  if (start >= endSeconds) return { trim: null, startProblem, endProblem: 'The end must come after the start.' }
  return { trim: { startSeconds: start, endSeconds }, startProblem: null, endProblem: null }
}
