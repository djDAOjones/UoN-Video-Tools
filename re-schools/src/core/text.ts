/** Small pieces of text the page needs (UVT-12): a file's name, a time typed and shown, a size. */

/** The characters a file's name may not hold on Windows or macOS, and control characters. */
// eslint-disable-next-line no-control-regex -- control characters are exactly what a file's name must lose
const UNSAFE_IN_FILE_NAME = /[<>:"/\\|?*\u0000-\u001f]/g
/** The longest name made, before the extension. */
const MAX_NAME_LENGTH = 120

/**
 * The finished video's file name, from the card's text.
 *
 * @param title - The card's title.
 * @param subtitle - The card's subtitle; its line breaks become spaces.
 * @returns A name ending in `.mp4` that any system will save.
 */
export function outputFileName(title: string, subtitle: string): string {
  const clean = (text: string): string => text.replace(UNSAFE_IN_FILE_NAME, ' ').replace(/\s+/g, ' ').trim()
  const parts = [clean(title), clean(subtitle)].filter((part) => part !== '')
  const name = parts.join(' - ').slice(0, MAX_NAME_LENGTH).replace(/[. ]+$/, '')
  return `${name === '' ? 'RE in Schools video' : name}.mp4`
}

const SECONDS_IN_MINUTE = 60

/** A time as minutes and seconds to a tenth, such as `4:07.5`. */
export function formatTime(seconds: number): string {
  const tenths = Math.max(0, Math.round(seconds * 10))
  const minutes = Math.floor(tenths / (SECONDS_IN_MINUTE * 10))
  const rest = (tenths - minutes * SECONDS_IN_MINUTE * 10) / 10
  return `${minutes}:${rest < 10 ? '0' : ''}${rest.toFixed(1)}`
}

/**
 * A time as typed: seconds (`75`, `75.5`) or minutes and seconds (`1:15`, `1:15.5`).
 *
 * Minutes are added in whole seconds, and the fraction read with their sum, so
 * a time is one number however it is typed: 60 + 40.02 is 100.02000000000001,
 * a hair past the frame at 100.02 (UVT-57).
 *
 * @returns The time in seconds, or null when the text is not a time.
 */
export function parseTime(text: string): number | null {
  const match = /^\s*(?:(\d+):)?(\d+)(\.\d+)?\s*$/.exec(text)
  if (match === null) return null
  const [, minutes, wholeSeconds = '', fraction = ''] = match
  if (minutes === undefined) return Number(wholeSeconds + fraction)
  if (Number(wholeSeconds + fraction) >= SECONDS_IN_MINUTE) return null
  return Number(`${BigInt(minutes) * BigInt(SECONDS_IN_MINUTE) + BigInt(wholeSeconds)}${fraction}`)
}

const BYTES_IN_MEGABYTE = 1_000_000

/** A file's size in megabytes, such as `412 MB`. */
export function formatSize(bytes: number): string {
  const megabytes = bytes / BYTES_IN_MEGABYTE
  return `${megabytes < 10 ? megabytes.toFixed(1) : Math.round(megabytes).toString()} MB`
}
