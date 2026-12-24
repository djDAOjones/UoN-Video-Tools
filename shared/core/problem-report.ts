/**
 * A problem report as an email the person sends: its text, its `mailto:` link,
 * and the lines that say which browser and which errors (UVT-42). A tool's
 * page is static files and sends nothing, so the person's own email app does,
 * and they see every word before it goes.
 *
 * What else a report says is each tool's own list of facts, by name. The
 * person's message is the only typed words in one.
 *
 * `describeBrowser`, the text and the link are from the Finisher's
 * `src/ui/feedback.ts` at `ca50fd31`; which lines are headings is now the
 * tool's to say, and a broken half of a character is replaced.
 */

import { listedKind, scriptName } from './error-kind'

/**
 * A browser and platform in a few words, from a user-agent string.
 *
 * The full string is long and fingerprint-shaped; a report needs only which
 * engine, which major version, and which system.
 */
export function describeBrowser(userAgent: string): string {
  const version = (pattern: RegExp) => pattern.exec(userAgent)?.[1]
  const browser = version(/Edg\/(\d+)/)
    ? `Edge ${version(/Edg\/(\d+)/)}`
    : version(/Firefox\/(\d+)/)
      ? `Firefox ${version(/Firefox\/(\d+)/)}`
      : version(/Chrome\/(\d+)/)
        ? `Chrome ${version(/Chrome\/(\d+)/)}`
        : version(/Version\/(\d+)[^ ]* .*Safari/)
          ? `Safari ${version(/Version\/(\d+)[^ ]* .*Safari/)}`
          : 'an unrecognised browser'
  const system = /iPhone|iPad/.test(userAgent)
    ? 'iOS'
    : /Android/.test(userAgent)
      ? 'Android'
      : /CrOS/.test(userAgent)
        ? 'ChromeOS'
        : /Mac OS X|Macintosh/.test(userAgent)
          ? 'macOS'
          : /Windows/.test(userAgent)
            ? 'Windows'
            : /Linux/.test(userAgent)
              ? 'Linux'
              : 'an unrecognised system'
  return `${browser} on ${system}`
}

/** A place as the error capture writes it: a script's own file name, a line and a column. */
const PLACE = /^([\w.-]+):\d+:\d+$/

/**
 * An uncaught error's line in a report, from its record in the diagnostics
 * bundle, whose `message` is its kind: which thread, what kind, and where, if
 * the browser said. Anything else a record holds is left out.
 *
 * @param scripts - The tool's own scripts, by the whole addresses it gives
 *   `nameOwnScripts`: a place in any other is not passed on.
 */
export function describeUncaught(record: unknown, scripts: readonly string[]): string {
  const { thread, message, place } = (typeof record === 'object' && record !== null ? record : {}) as Readonly<Record<string, unknown>>
  const file = typeof place === 'string' ? PLACE.exec(place)?.[1] : undefined
  const where = file !== undefined && scripts.some((address) => scriptName(address) === file) ? String(place) : 'an unknown place'
  return `Error (${thread === 'worker' ? 'worker' : 'main'}): ${listedKind(message)} at ${where}`
}

/** Text with each half of a character that has lost its other half, as a cut paste leaves, replaced: a link cannot hold one. */
const whole = (text: string) => text.replace(/\p{Surrogate}/gu, '\uFFFD')

/** The message and its details as one piece of text, for the clipboard. */
export function reportText(message: string, details: readonly string[]): string {
  return whole(`${message.trim()}\n\n--- Details from the app ---\n${details.join('\n')}\n`)
}

/** What an email's link is made of. */
export interface ReportEmail {
  readonly address: string
  readonly subject: string
  readonly message: string
  readonly details: readonly string[]
  /** Those of the details that only head the ones under them. */
  readonly headings: readonly string[]
  /** The longest link there may be. */
  readonly maxCharacters: number
}

/**
 * A `mailto:` link no longer than `maxCharacters`, or none.
 *
 * The details are dropped from the end until the link fits. The user's own
 * words are never cut: if they alone are too long, there is no link, because a
 * mail client that cuts a long link cuts the message with it. The copy route
 * carries everything instead.
 *
 * @returns `url` null when even the message alone does not fit; and how many
 *   of `details`, from the start, the link carries, which is what the dialog
 *   must show as sent.
 */
export function reportMailto({ address, subject, message, details, headings, maxCharacters }: ReportEmail): {
  readonly url: string | null
  readonly keptDetails: number
} {
  // RFC 6068 §5: a line break in a mailto body is CRLF.
  const body = (kept: readonly string[]) =>
    (kept.length > 0 ? reportText(message, kept) : whole(`${message.trim()}\n`)).replace(/\r?\n/g, '\r\n')
  const build = (kept: readonly string[]) =>
    `mailto:${address}?subject=${encodeURIComponent(whole(subject))}&body=${encodeURIComponent(body(kept))}`

  for (let count = details.length; count >= 0; count -= 1) {
    let kept = details.slice(0, count)
    // A heading with nothing under it says nothing.
    while (kept.length > 0 && headings.includes(kept.at(-1) ?? '')) kept = kept.slice(0, -1)
    const url = build(kept)
    if (url.length <= maxCharacters) return { url, keptDetails: kept.length }
  }
  return { url: null, keptDetails: 0 }
}
