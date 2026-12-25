/**
 * What "Report a problem" sends, word for word (VH-262): the text Copy gives
 * and the link the email app is opened with, as they were before the report
 * came from the shared code. What is expected is written out here, never made
 * by the code under test; only the few lines under "As the page makes it" know
 * where the report's code is.
 */

import { afterEach, describe, expect, it } from 'vitest'

import { LANGUAGE_TABLES, language, setLanguage, t } from '../../i18n'
import { describeBrowser, reportMailto, reportText } from '../../../../shared/core/problem-report'
import { FEEDBACK_HEADINGS, feedbackDetails, feedbackDisclosureParts, type FeedbackBundle } from './feedback'

const ADDRESS = 'someone@example.ac.uk'
const SUBJECT = 'UoN Staff Video Finisher problem report (v0.4.3+20261225.abc1234)'
const LIMIT = 1800
const USER_AGENT =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36'

// --- As the page makes it --------------------------------------------------

const detailsOf = (bundle: FeedbackBundle, fileNames: readonly string[] = []): string[] =>
  feedbackDetails(bundle, { browser: describeBrowser(USER_AGENT), fileNames, marker: '[redacted]', edition: 'staff' })
const textOf = (message: string, details: readonly string[]): string => reportText(message, details)
const linkOf = (message: string, details: readonly string[], { address = ADDRESS, maxCharacters = LIMIT } = {}) =>
  reportMailto({ address, subject: SUBJECT, message, details, headings: FEEDBACK_HEADINGS, maxCharacters })

// --- What is expected of it ------------------------------------------------

const LINK_START = `mailto:${ADDRESS}?subject=UoN%20Staff%20Video%20Finisher%20problem%20report%20(v0.4.3%2B20261225.abc1234)&body=`
const START = ['App: UoN Staff Video Finisher v0.4.3+20261225.abc1234', 'Browser: Chrome 142 on macOS']
const HEADING = '--- Details from the app ---'

/** A link with this body, its lines given one by one. */
const linkWith = (...lines: readonly string[]): string => `${LINK_START}${lines.map(encodeURIComponent).join('%0D%0A')}`

const bundleOf = (parts: Partial<FeedbackBundle>): FeedbackBundle => ({
  buildId: 'v0.4.3+20261225.abc1234',
  context: { stage: 'idle' },
  errors: [],
  logs: [],
  ...parts,
})

/** A session's facts, the names of its files, and the lines a report gives of them. */
const SESSIONS: ReadonlyArray<
  readonly [what: string, bundle: FeedbackBundle, fileNames: readonly string[], lines: readonly string[]]
> = [
  ['nothing chosen', bundleOf({}), [], [...START, 'Stage: idle']],
  [
    'every fact a report names',
    bundleOf({
      context: {
        stage: 'processing',
        job: { presetId: 'best', closingType: 'fade', closingOnset: 'freeze', closingColour: 'white' },
        capability: { contentClass: 'screen', verdict: { outcome: 'warn', reasons: [{ code: 'long-job' }, { code: 'low-storage' }] } },
        source: {
          container: 'MP4',
          durationSeconds: 3612.4,
          video: { codec: 'avc', displayWidth: 1920, displayHeight: 1080, frameRate: { bestGuess: 29.97003 }, isVariableFrameRate: true },
          audio: { codec: 'aac', sampleRate: 48_000, channelCount: 2 },
        },
      },
    }),
    [],
    [
      ...START,
      'Stage: processing',
      'Choices: output best, closing fade freeze white',
      'Device check: warn (long-job, low-storage), picture screen',
      'Video: 3612 s, 1920x1080, 29.97 frames a second, variable frame rate, avc, MP4',
      'Audio: aac, 2 ch, 48000 Hz',
    ],
  ],
  [
    'as little as each fact can say',
    bundleOf({ context: { job: { presetId: 'small' }, capability: { contentClass: 'unknown', verdict: {} }, source: { video: { codec: 'hevc' }, audio: null } } }),
    [],
    [...START, 'Stage: unknown', 'Choices: output small', 'Device check: unknown', 'Video: hevc', 'Audio: none'],
  ],
  [
    'errors nothing caught, the last two of them',
    bundleOf({
      context: { stage: 'failed' },
      errors: [
        { ts: 1, message: 'RangeError', origin: 'error', thread: 'main' },
        { ts: 2, message: 'TypeError', origin: 'error', thread: 'main' },
        { ts: 3, message: 'Unknown kind', origin: 'unhandledrejection', thread: 'worker' },
      ],
    }),
    [],
    [...START, 'Stage: failed', 'Error (main): TypeError', 'Error (worker): Unknown kind'],
  ],
  [
    'a long log, with a file’s name in it',
    bundleOf({
      logs: [
        ...Array.from({ length: 6 }, (_, index) => ({ level: 'info', scope: 'job', message: `line ${index}` })),
        { level: 'warn', scope: 'job', message: 'gave up on week 3 lecture', data: { reason: 'TypeError' } },
        { level: 'info', scope: 'job', message: 'opened Week 3 Lecture.mp4 to read' },
        { level: 'error', scope: 'job', message: 'x'.repeat(200) },
      ],
    }),
    ['Week 3 Lecture.mp4'],
    [
      ...START,
      'Stage: idle',
      'Recent log:',
      ...[1, 2, 3, 4, 5].map((index) => `  info job: line ${index}`),
      '  warn job: gave up on [redacted] {"reason":"TypeError"}',
      '  info job: opened [redacted] to read',
      `  error job: ${'x'.repeat(126)}…`,
    ],
  ],
]

describe('the report as it is sent', () => {
  it.each(SESSIONS)('gives the same text and link for %s', (_what, bundle, fileNames, lines) => {
    const details = detailsOf(bundle, fileNames)
    expect(details).toEqual(lines)
    expect(textOf('It stopped.', details)).toBe(`It stopped.\n\n${HEADING}\n${lines.join('\n')}\n`)
    expect(linkOf('It stopped.', details)).toEqual({ url: linkWith('It stopped.', '', HEADING, ...lines, ''), keptDetails: lines.length })
  })

  it('is this link, whole', () => {
    expect(linkOf('It stopped.', ['Stage: idle']).url).toBe(
      'mailto:someone@example.ac.uk?subject=UoN%20Staff%20Video%20Finisher%20problem%20report%20(v0.4.3%2B20261225.abc1234)' +
        '&body=It%20stopped.%0D%0A%0D%0A---%20Details%20from%20the%20app%20---%0D%0AStage%3A%20idle%0D%0A',
    )
  })

  it.each([
    ['no message', '', ''],
    ['a message with space round it', ' \n It stopped. \n', 'It stopped.'],
    ['a message of several lines', 'It stopped.\n\nTwice.', 'It stopped.\n\nTwice.'],
    ['a message whose lines end as Windows ends them', 'It stopped.\r\nTwice.', 'It stopped.\r\nTwice.'],
    ['a message in other letters, with a sign that is a pair of characters', 'Café 停了 😀 & 50%?', 'Café 停了 😀 & 50%?'],
  ])('gives the same text and link for %s', (_what, message, kept) => {
    expect(textOf(message, ['Stage: idle'])).toBe(`${kept}\n\n${HEADING}\nStage: idle\n`)
    expect(linkOf(message, ['Stage: idle']).url).toBe(linkWith(...kept.split(/\r?\n/), '', HEADING, 'Stage: idle', ''))
    expect(linkOf(message, []).url).toBe(linkWith(...kept.split(/\r?\n/), ''))
  })
})

describe('the report in each language of the page', () => {
  afterEach(() => setLanguage('en-GB'))

  it.each(Object.keys(LANGUAGE_TABLES) as Parameters<typeof setLanguage>[0][])('is the same in %s but for the one line of guidance', (tag) => {
    setLanguage(tag)
    expect(language()).toBe(tag)
    const [, bundle, fileNames, lines] = SESSIONS.at(-1)!
    const details = detailsOf(bundle, fileNames)
    expect(textOf('It stopped.', details)).toBe(`It stopped.\n\n${HEADING}\n${lines.join('\n')}\n`)
    const all = linkWith('It stopped.', '', HEADING, ...lines, '')
    const { url, keptDetails } = linkOf('It stopped.', details, { maxCharacters: all.length - 1 })
    expect(url).toBe(linkWith('It stopped.', '', HEADING, ...lines.slice(0, -1), ''))
    expect(feedbackDisclosureParts(details, keptDetails)).toEqual([
      { text: `${lines.slice(0, -1).join('\n')}\n\n`, lang: 'en-GB' },
      { text: `${t().feedback.onlyInCopy}\n`, lang: tag },
      { text: lines.at(-1), lang: 'en-GB' },
    ])
  })
})

describe('the link at its longest', () => {
  const LINES = ['Stage: failed', 'Recent log:', '  info a: one']
  const all = linkWith('It stopped.', '', HEADING, ...LINES, '')
  const alone = linkWith('It stopped.', '')

  it.each([
    ['carries every line in a link of just the limit', all.length, all, 3],
    ['drops the last line one character under it, and the heading left bare', all.length - 1, linkWith('It stopped.', '', HEADING, 'Stage: failed', ''), 1],
    ['carries the message alone where only that fits', alone.length, alone, 0],
    ['is none where the message does not fit', alone.length - 1, null, 0],
  ])('%s', (_what, maxCharacters, url, keptDetails) => {
    expect(linkOf('It stopped.', LINES, { maxCharacters })).toEqual({ url, keptDetails })
  })

  it('counts the address: one that just fits is kept whole, and one character more leaves no link', () => {
    const address = `${'a'.repeat(LIMIT - alone.length)}${ADDRESS}`
    const { url, keptDetails } = linkOf('It stopped.', LINES, { address })
    expect(url).toBe(alone.replace(ADDRESS, address))
    expect(url).toHaveLength(LIMIT)
    expect(keptDetails).toBe(0)
    expect(linkOf('It stopped.', LINES, { address: `a${address}` })).toEqual({ url: null, keptDetails: 0 })
  })
})

describe('what the shared code changes in it', () => {
  // Before the switch the text kept the half, and the link could not be made: encoding it threw.
  it('replaces a broken half of a character pair, in the message and the details, and leaves a whole one', () => {
    const half = '😀'.slice(0, 1)
    const details = [`  info a: ${half}`]
    expect(textOf(`😀 ${half}`, details)).toBe(`😀 \uFFFD\n\n${HEADING}\n  info a: \uFFFD\n`)
    expect(linkOf(`😀 ${half}`, details).url).toBe(linkWith('😀 \uFFFD', '', HEADING, '  info a: \uFFFD', ''))
  })
})
