/**
 * The trim range's times (UVT-44): writing and reading one, what is wrong with
 * a typed one, how far each handle may go and where a key takes it.
 *
 * From the Finisher's `src/ui/trim.ts` at `ca50fd31`, its behaviour unchanged
 * and its settings now arguments. What stays there: every sentence, and whether
 * a range can be used, which is the rule its worker shares.
 *
 * Pure, and apart from the part itself, so a page without React can use it.
 */

import { TIME_ROUNDING_SECONDS } from '../core/media/kept-range'

/** One end of the part kept. */
export type TrimEnd = 'start' | 'end'

/** How a tool's times are typed. */
export interface TrimTyping {
  /**
   * The Unicode form a typed time is read in: `NFKC` folds the full-width
   * digits, colon and full stop a Chinese keyboard types to the Latin ones.
   */
  readonly fold: 'NFC' | 'NFD' | 'NFKC' | 'NFKD'
  /** The mark between seconds and their fraction, as shown and as read. */
  readonly decimalPoint: string
  /** Other marks read as the decimal point, such as the ideographic full stop, which no fold reaches. */
  readonly fullStops: readonly string[]
  /** Whether a time past an hour is written with its hours apart, `1:00:00.0`, or in minutes throughout, `60:00.0`; both are read. */
  readonly hasHours: boolean
}

/**
 * A time as a tool's fields show it: `m:ss.s`, or `h:mm:ss.s` past an hour where its hours are written apart.
 *
 * Latin digits and a colon in every language: the parser's contract. Tenths,
 * because that is as fine as anyone types; the handles keep the exact value,
 * and the field only rounds what it displays.
 */
export function formatTrimTime(seconds: number, { decimalPoint, hasHours }: Pick<TrimTyping, 'decimalPoint' | 'hasHours'>): string {
  const tenths = Math.max(0, Math.round(seconds * 10))
  const hours = hasHours ? Math.floor(tenths / 36000) : 0
  const minutes = Math.floor((tenths - hours * 36000) / 600)
  const rest = (tenths % 600) / 10
  const secondsText = rest.toFixed(1).padStart(4, '0').replace('.', decimalPoint)
  return hours > 0
    ? `${hours}:${String(minutes).padStart(2, '0')}:${secondsText}`
    : `${minutes}:${secondsText}`
}

/**
 * Reads a typed time: `75`, `75.5`, `1:15`, `1:15.5` or `1:02:03.4`.
 *
 * Folded first: a Chinese keyboard types `０：０５`, which reads on screen as the
 * form a tool's help asks for, and in Chinese punctuation `。` for the decimal
 * point (the Finisher's VH-243).
 *
 * Hours and minutes are added in whole seconds, and the fraction read with
 * their sum as one decimal, so a time is one number however it is typed
 * (UVT-57): 60 + 40.02 is 100.02000000000001, a hair past the frame at 100.02,
 * which a cut there then kept. Rounded once, a time with more digits than a
 * number holds is the nearest one to it.
 *
 * @returns Seconds, or `null` for anything that is not a time — never a guess.
 */
export function parseTrimTime(text: string, { fold, decimalPoint, fullStops }: TrimTyping): number | null {
  const folded = fullStops.reduce((time, stop) => time.replaceAll(stop, decimalPoint), text.normalize(fold))
  const parts = folded
    .trim()
    .split(':')
    .map((part) => part.split(decimalPoint))
  if (parts.length > 3 || parts.some((part) => part.length > 2 || part.some((digits) => !/^\d+$/.test(digits)))) return null
  // Only the last part may carry a fraction, and minutes and seconds after a
  // colon stay under 60.
  if (parts.slice(0, -1).some((part) => part.length > 1)) return null
  if (parts.slice(1).some((part) => Number(part.join('.')) >= 60)) return null
  const wholeSeconds = parts.reduce((total, [whole = '']) => total * 60n + BigInt(whole), 0n)
  const [, fraction = '0'] = parts.at(-1) ?? []
  return Number(`${wholeSeconds}.${fraction}`)
}

/** Why a typed time cannot be used: a descriptor, not a sentence, so a page can say it again in another language. */
export type TrimFieldProblem =
  | { readonly kind: 'not-a-time'; readonly which: TrimEnd }
  | { readonly kind: 'after-end'; readonly which: TrimEnd; readonly durationSeconds: number }

/**
 * A typed time for one end, or why it cannot be used.
 *
 * Refused if it is not a time or lies past the end of the video, never brought
 * back to it: a person who typed it would then see "the whole video" beside a
 * field still holding their number.
 */
export function trimFieldValue(
  text: string,
  which: TrimEnd,
  durationSeconds: number,
  typing: TrimTyping,
): { readonly seconds: number } | { readonly problem: TrimFieldProblem } {
  const seconds = parseTrimTime(text, typing)
  if (seconds === null) return { problem: { kind: 'not-a-time', which } }
  // Within the rounding of the sums, a time is the end: a length worked out
  // from a file's own clock can fall a hair short of it (VH-266.1).
  if (seconds <= durationSeconds + TIME_ROUNDING_SECONDS) return { seconds: Math.min(seconds, durationSeconds) }
  // The one exception: the end exactly as the fields show it, rounded to a
  // tenth, which can read later than the video really runs — a 130.46 s
  // video's end reads "2:10.5". Typing back what the page showed is the end;
  // any other time past it is refused.
  const shownEnd = parseTrimTime(formatTrimTime(durationSeconds, typing), typing)
  if (shownEnd !== null && Math.abs(seconds - shownEnd) < TIME_ROUNDING_SECONDS) return { seconds: durationSeconds }
  return { problem: { kind: 'after-end', which, durationSeconds } }
}

/**
 * What a trim field shows once focus leaves it: the time it was taken as, in
 * the page's own format, or `null` to leave the field alone.
 *
 * Only text that reads as the time already taken is rewritten: a refused time
 * stays for the person to correct, and a draft not yet taken is never replaced.
 */
export function trimFieldTextOnLeave(
  text: string,
  which: TrimEnd,
  durationSeconds: number,
  takenSeconds: number,
  typing: TrimTyping,
): string | null {
  const read = trimFieldValue(text, which, durationSeconds, typing)
  if ('problem' in read || read.seconds !== takenSeconds) return null
  const shown = formatTrimTime(takenSeconds, typing)
  return shown === text ? null : shown
}

/** The least and the most a handle may stand at, in seconds. */
export interface TrimReach {
  readonly min: number
  readonly max: number
}

/** At least the last digit that the larger of two numbers holds, whichever their signs. */
const lastDigit = (a: number, b: number) => Math.max(Math.abs(a), Math.abs(b)) * Number.EPSILON

/**
 * How far one handle may go: its own side of the other, at least the shortest
 * keep apart. A constraint on the handles, never a correction of a typed time.
 *
 * From the Finisher's `src/main.ts`, where the keys and a drag each worked it out.
 * There 1.1 and 4.1 seconds were three apart to a handle and less to the rule
 * its worker shares, 4.1 − 1.1 being 2.9999999999999996. That rule now allows
 * for rounding (UVT-53); a reach needs no allowance, as here it gives way
 * by the last digit a number holds until the difference itself is long enough.
 */
export function trimReach(
  which: TrimEnd,
  kept: { readonly startSeconds: number; readonly endSeconds: number },
  durationSeconds: number,
  shortestKeepSeconds: number,
): TrimReach {
  const { startSeconds, endSeconds } = kept
  if (which === 'start') {
    let max = endSeconds - shortestKeepSeconds
    while (max > 0 && endSeconds - max < shortestKeepSeconds) max -= lastDigit(max, endSeconds)
    return { min: 0, max: Math.max(0, max) }
  }
  let min = startSeconds + shortestKeepSeconds
  while (min < durationSeconds && min - startSeconds < shortestKeepSeconds) min += lastDigit(min, startSeconds)
  return { min: Math.min(durationSeconds, min), max: durationSeconds }
}

/** Where a handle comes to rest when it is taken to `seconds`: there, or the end of its reach that it would pass. */
export function trimRest(seconds: number, { min, max }: TrimReach): number {
  return Math.min(max, Math.max(min, seconds))
}

/** How far one key press moves a handle. */
export interface TrimKeySteps {
  /** An arrow key's, in seconds. */
  readonly keyStepSeconds: number
  /** The least Page Up and Page Down move, in seconds. */
  readonly pageStepSeconds: number
  /** The share of the video's length a page is where that is more, so a long recording can be crossed by keyboard. */
  readonly pageStepFraction: number
}

/**
 * Where a key press moves a handle, or `null` for a key that does not move it.
 *
 * The handles are the browser's own range inputs with `step="any"`, so they can
 * hold an exact time; the keys are read here so one press is a known distance
 * rather than whatever the browser picks.
 */
export function trimKeyTarget(
  key: string,
  value: number,
  reach: TrimReach,
  durationSeconds: number,
  { keyStepSeconds, pageStepSeconds, pageStepFraction }: TrimKeySteps,
): number | null {
  const pageSeconds = Math.max(pageStepSeconds, durationSeconds * pageStepFraction)
  switch (key) {
    case 'ArrowRight':
    case 'ArrowUp':
      return trimRest(value + keyStepSeconds, reach)
    case 'ArrowLeft':
    case 'ArrowDown':
      return trimRest(value - keyStepSeconds, reach)
    case 'PageUp':
      return trimRest(value + pageSeconds, reach)
    case 'PageDown':
      return trimRest(value - pageSeconds, reach)
    case 'Home':
      return reach.min
    case 'End':
      return reach.max
    default:
      return null
  }
}

/**
 * What committed a change to the trim: a `handle`, by a key or a drag, which
 * commits again on every key held; or a time `given` outright, typed into a
 * field or set by a button.
 */
export type TrimCommit = 'handle' | 'given'

/**
 * Whether a commit writes its status sentence into the live region.
 *
 * A handle's key is one of many, and a sentence the line already holds is not
 * written again for each. A time given outright is one deliberate act and is
 * answered every time, the same sentence included: with both ends refused, one
 * put right leaves the sentence standing, and saying nothing would leave a
 * screen-reader user unsure whether the page still waits (the Finisher's VH-243).
 *
 * @param by - What committed the change.
 * @param held - The status line's text now.
 * @param sentence - The sentence this commit would say.
 */
export function trimStatusOwed(by: TrimCommit, held: string | null, sentence: string): boolean {
  return by === 'given' || held !== sentence
}
