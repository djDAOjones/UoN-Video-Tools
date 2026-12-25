/**
 * The feedback email: what goes in it (VH-93). Its text and its `mailto:` link
 * are the shared code's (`shared/core/problem-report.ts`, VH-262).
 *
 * The app is static files, so it cannot send mail, and "no media egress"
 * forbids a request carrying media characteristics anyway. So the user's own
 * email app sends it: they see every word before it goes, and send it as
 * themselves. Nothing here makes a request.
 *
 * This is the diagnostics bundle's first production reader, so it has its own
 * redaction profile, deliberately narrower than the bundle's: it starts from
 * the already-redacted bundle (`shared/core/redact.ts` has removed filenames, paths,
 * titles and caption text) and then keeps only a short list of named facts.
 * Nothing it does not name gets through. Over-redaction is the safe direction.
 *
 * Pure, so what a report contains is tested in Node.
 */

import { EDITION, type Edition } from '../../config/edition'
import { EDITION_NAMES } from '../../config/edition-build'
import { FEEDBACK_LOG_LINE_MAX_CHARACTERS, FEEDBACK_RECENT_LOG_LINES } from '../../config/feedback'
import { language, t } from '../../i18n'

/**
 * What the details read of the redacted diagnostics bundle
 * (`shared/core/diagnostics.ts`, whose own types name the browser).
 */
export interface FeedbackBundle {
  readonly buildId: string
  readonly context: unknown
  readonly errors: readonly unknown[]
  readonly logs: readonly unknown[]
}

type Loose = Record<string, unknown> | undefined

const record = (value: unknown): Loose =>
  value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined
const text = (value: unknown): string | undefined =>
  typeof value === 'string' && value.length > 0 ? value : undefined
const number = (value: unknown): number | undefined =>
  typeof value === 'number' && Number.isFinite(value) ? value : undefined

/** The one line that only heads those under it. */
const LOG_HEADING = 'Recent log:'

/** Those of the details that say nothing with no line under them, for the email's link. */
export const FEEDBACK_HEADINGS: readonly string[] = [LOG_HEADING]

function clip(line: string): string {
  return line.length > FEEDBACK_LOG_LINE_MAX_CHARACTERS
    ? `${line.slice(0, FEEDBACK_LOG_LINE_MAX_CHARACTERS - 1)}…`
    : line
}

/**
 * Removes the chosen file's name from a line, whole or without its extension.
 *
 * `redact()` catches a path or a string ending `.mp4`, but not a name inside a
 * sentence. The logs never carry one by rule; this is the check that does not
 * depend on the rule being kept. A stem shorter than four characters is left,
 * since removing "a" from every line would destroy the report.
 */
function withoutFileNames(line: string, fileNames: readonly string[], marker: string): string {
  const needles = fileNames
    .flatMap((name) => [name, name.replace(/\.[^.]*$/, '')])
    .filter((needle) => needle.length >= 4)
  let out = line
  for (const needle of needles) {
    // Case-insensitive, because an error message may have changed the case.
    out = out.replace(new RegExp(needle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), () => marker)
  }
  return out
}

/**
 * The details that go with a message, one fact per line.
 *
 * Only these facts, by name: the build; the browser in a few words; how far
 * the user got; the choices they made; the device check's outcome and reason
 * codes; what the video is (length, size, frame rate, codecs — never which
 * video); the last errors; the most recent log lines, already redacted.
 *
 * @param bundle - The redacted diagnostics bundle. Its user agent is itself
 *   redacted (it contains slashes), so the browser arrives separately.
 * @param options.browser - `describeBrowser`'s few words.
 * @param options.fileNames - The names of files the user has chosen, removed
 *   from every line wherever they appear.
 * @param options.marker - What stands where a name was: `redact()`'s own.
 * @param options.edition - The edition, named on the App line beside the
 *   build (VH-129); this build's by default.
 */
export function feedbackDetails(
  bundle: FeedbackBundle,
  options: {
    readonly browser: string
    readonly fileNames: readonly string[]
    readonly marker: string
    readonly edition?: Edition
  },
): string[] {
  const lines = [
    `App: ${EDITION_NAMES[options.edition ?? EDITION]} ${bundle.buildId}`,
    `Browser: ${options.browser}`,
  ]

  const context = record(bundle.context)
  lines.push(`Stage: ${text(context?.['stage']) ?? 'unknown'}`)

  const job = record(context?.['job'])
  if (job) {
    const parts = [text(job['presetId']) && `output ${text(job['presetId'])}`]
    const type = text(job['closingType'])
    if (type) {
      const onset = text(job['closingOnset'])
      const colour = text(job['closingColour'])
      parts.push(`closing ${[type, onset, colour].filter(Boolean).join(' ')}`)
    }
    lines.push(`Choices: ${parts.filter(Boolean).join(', ')}`)
  }

  const capability = record(context?.['capability'])
  const verdict = record(capability?.['verdict'])
  if (verdict) {
    const reasons = Array.isArray(verdict['reasons'])
      ? verdict['reasons'].map((reason) => text(record(reason)?.['code'])).filter(Boolean)
      : []
    const picture = text(capability?.['contentClass'])
    lines.push(
      `Device check: ${text(verdict['outcome']) ?? 'unknown'}` +
        (reasons.length > 0 ? ` (${reasons.join(', ')})` : '') +
        (picture && picture !== 'unknown' ? `, picture ${picture}` : ''),
    )
  }

  const source = record(context?.['source'])
  const video = record(source?.['video'])
  if (video) {
    const seconds = number(source?.['durationSeconds'])
    const width = number(video['displayWidth'])
    const height = number(video['displayHeight'])
    const rate = number(record(video['frameRate'])?.['bestGuess'])
    const facts = [
      seconds !== undefined && `${Math.round(seconds)} s`,
      width !== undefined && height !== undefined && `${width}x${height}`,
      rate !== undefined && `${Math.round(rate * 100) / 100} frames a second`,
      video['isVariableFrameRate'] === true && 'variable frame rate',
      text(video['codec']),
      text(source?.['container']),
    ]
    lines.push(`Video: ${facts.filter(Boolean).join(', ')}`)
    const audio = record(source?.['audio'])
    const channels = number(audio?.['channelCount'])
    const sampleRate = number(audio?.['sampleRate'])
    lines.push(
      audio
        ? `Audio: ${[text(audio['codec']), channels !== undefined && `${channels} ch`, sampleRate !== undefined && `${sampleRate} Hz`].filter(Boolean).join(', ')}`
        : 'Audio: none',
    )
  }

  for (const error of bundle.errors.slice(-2)) {
    const captured = record(error)
    lines.push(
      clip(`Error (${text(captured?.['thread']) ?? '?'}): ${text(captured?.['message']) ?? 'no message'}`),
    )
  }

  const recent = bundle.logs.slice(-FEEDBACK_RECENT_LOG_LINES)
  if (recent.length > 0) {
    lines.push(LOG_HEADING)
    for (const entry of recent) {
      const logged = record(entry)
      const data = logged?.['data'] === undefined ? '' : ` ${JSON.stringify(logged['data'])}`
      lines.push(
        clip(`  ${text(logged?.['level']) ?? ''} ${text(logged?.['scope']) ?? ''}: ${text(logged?.['message']) ?? ''}${data}`),
      )
    }
  }
  return lines.map((line) => withoutFileNames(line, options.fileNames, options.marker))
}

/**
 * What the dialog shows as sent: the lines the link carries, then any it could
 * not, marked as travelling only in the copy. The user reviews what the email
 * will actually contain, not a longer list than it has. The details are
 * English diagnostics; the one line of guidance among them is the page's
 * (VH-105).
 */
export function feedbackDisclosure(details: readonly string[], keptDetails: number): string {
  return feedbackDisclosureParts(details, keptDetails)
    .map((part) => part.text)
    .join('')
}

/** Language-tagged passages keep the translated guidance out of the English diagnostics (VH-141). */
export function feedbackDisclosureParts(
  details: readonly string[],
  keptDetails: number,
): readonly { readonly text: string; readonly lang: string }[] {
  const sent = details.slice(0, keptDetails).join('\n')
  const left = details.slice(keptDetails).join('\n')
  if (!left) return [{ text: sent, lang: 'en-GB' }]
  return [
    { text: sent ? `${sent}\n\n` : '', lang: 'en-GB' },
    { text: `${t().feedback.onlyInCopy}\n`, lang: language() },
    { text: left, lang: 'en-GB' },
  ]
}
