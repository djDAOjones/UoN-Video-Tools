/**
 * Trimming the ends of the source (VH-30, VH-95).
 *
 * The one cut the conveyor allows: unwanted material off the start and the
 * end. Cutting from the middle stays out, so there is no number here for it.
 */

/**
 * The shortest video a trim may keep, in seconds.
 *
 * Set by the meter rather than by taste: short-term loudness is a 3 s window
 * (BS.1770-4 via EBU Tech 3341), and the macro-leveller and the source
 * warnings both read that curve. A shorter keep measures on too little to
 * level honestly. The closing build needs only 1 s of picture, and a keep
 * shorter than that is handled already by holding a freeze frame.
 */
export const KEPT_MIN_SECONDS = 3

/**
 * How close to either end of the file a cut may fall and still count as not
 * cutting there, in seconds.
 *
 * A trim the user never moved arrives as exactly 0 and the duration, but a
 * handle nudged back to the edge can come back a rounding away from it. Well
 * under one frame at any rate the app accepts, so no picture is kept or lost
 * by the tolerance.
 */
export const KEPT_EDGE_TOLERANCE_SECONDS = 0.001

/** The two together, as the shared `normaliseKeptRange` takes them: one object, so the page and the worker cannot differ. */
export const KEPT_RANGE_LIMITS = {
  edgeToleranceSeconds: KEPT_EDGE_TOLERANCE_SECONDS,
  minimumSeconds: KEPT_MIN_SECONDS,
} as const

/** How far one arrow-key press moves a trim handle, in seconds. The time fields take anything finer. */
export const TRIM_KEY_STEP_SECONDS = 1

/**
 * The least Page Up or Page Down moves a trim handle, in seconds (VH-183).
 * On a long video the step grows to `TRIM_PAGE_STEP_FRACTION` of it instead.
 */
export const TRIM_PAGE_STEP_SECONDS = 10

/**
 * The share of the video's length one Page Up or Page Down moves a trim
 * handle when that is more than `TRIM_PAGE_STEP_SECONDS` (VH-183): 1%, so an
 * hour-long recording is crossed in a hundred presses, not three hundred and
 * sixty.
 */
export const TRIM_PAGE_STEP_FRACTION = 0.01

/**
 * How far apart two times may be and still be the same time, in seconds
 * (VH-266): what is lost to rounding when a typed time and the video's length
 * are each worked out in floating point. We chose it: over a hundred times what
 * a sum loses at ten hours, and far less than one sample of sound.
 */
export const TRIM_ROUNDING_SECONDS = 1e-9

/**
 * The Unicode form a typed time is read in (VH-243, E-03): it folds the
 * full-width digits, colon and full stop a Chinese input method types to the
 * Latin ones the fields show, as the student ID numbers' box is read
 * (`STUDENT_ID_FOLD`).
 */
export const TRIM_TIME_FOLD = 'NFKC'

/**
 * The full stops read as a typed time's decimal point besides the Latin one
 * (VH-243): the ideographic full stop, U+3002, which a Chinese keyboard in
 * Chinese-punctuation mode types for it, and its half-width form, U+FF61.
 * `TRIM_TIME_FOLD` does not reach them: it folds the full-width `．` to `.`,
 * leaves `。` as it is and turns `｡` into it, so `1：05。5` was refused where
 * `1：05．5` was read.
 */
export const TRIM_TIME_FULL_STOPS = ['\u3002', '\uFF61'] as const

/** The decimal point a typed time is read with, and the fields show. */
export const TRIM_TIME_DECIMAL_POINT = '.'

/**
 * How long the trim must be still before the device check re-runs for it, in
 * milliseconds. An arrow key held down commits a change per step, and each
 * would otherwise start a pre-flight — decoding and encoding three seconds —
 * only to be superseded by the next.
 */
export const TRIM_RECHECK_DELAY_MS = 500
