/**
 * A report's text, link and lines (UVT-42). The link's cases are the
 * Finisher's own (`src/ui/feedback.test.ts` at `ca50fd31`): short enough not to
 * be cut, with the person's own words never the part that is dropped.
 */

import { describe, expect, it } from 'vitest'

import { describeBrowser, describeUncaught, reportMailto, reportText } from './problem-report'

const HEADING = 'Recent log:'
const LINES = ['App: v0.1.0+20260930.abc1234', 'Browser: Chrome 142 on macOS', 'Stage: failed', HEADING, '  info a: one', '  info a: two']
const EMAIL = { address: 'a@b.c', subject: 's', details: LINES, headings: [HEADING], maxCharacters: 1800 }

/** The body a link carries, read back. */
const bodyOf = (url: string | null) => decodeURIComponent((url ?? '').split('&body=')[1] ?? '')

describe('reportMailto', () => {
  it('goes to the address it is given, with the subject and a CRLF body', () => {
    const { url, keptDetails } = reportMailto({ ...EMAIL, address: 'someone@example.ac.uk', subject: 'Feedback v0.1.0', message: 'It stopped.\nTwice.' })
    expect(keptDetails).toBe(LINES.length)
    expect(url).toMatch(/^mailto:someone@example\.ac\.uk\?subject=Feedback%20v0\.1\.0&body=/)
    expect(bodyOf(url)).toBe(reportText('It stopped.\nTwice.', LINES).replace(/\n/g, '\r\n'))
  })

  it('drops details from the end to fit, never the message, and never leaves a bare heading', () => {
    const message = 'm'.repeat(150)
    const full = reportMailto({ ...EMAIL, message, maxCharacters: 10_000 }).url ?? ''
    const { url, keptDetails } = reportMailto({ ...EMAIL, message, maxCharacters: full.length - 40 })
    expect(keptDetails).toBe(3)
    expect(url?.length).toBeLessThanOrEqual(full.length - 40)
    expect(bodyOf(url)).toContain(message)
    expect(bodyOf(url).trimEnd().endsWith('Stage: failed')).toBe(true)
  })

  it('takes the headings from the tool: every one left bare goes, and a line that is none stays', () => {
    const details = ['App: v', 'Errors:', HEADING]
    expect(reportMailto({ ...EMAIL, message: 'm', details, headings: ['Errors:', HEADING] }).keptDetails).toBe(1)
    expect(reportMailto({ ...EMAIL, message: 'm', details, headings: [] }).keptDetails).toBe(3)
    expect(bodyOf(reportMailto({ ...EMAIL, message: 'm', details: [HEADING] }).url)).toBe('m\r\n')
    expect(reportMailto({ ...EMAIL, message: 'm', details: [], headings: [''] }).keptDetails).toBe(0)
  })

  it('makes no link at all when the message alone is too long, rather than one a client may cut', () => {
    expect(reportMailto({ ...EMAIL, message: 'é'.repeat(700) })).toEqual({ url: null, keptDetails: 0 })
  })

  it('never returns a link over the limit, whatever it is given', () => {
    for (const length of [0, 100, 400, 600, 900, 2000]) {
      const { url } = reportMailto({ ...EMAIL, message: 'ü'.repeat(length) })
      if (url !== null) expect(url.length).toBeLessThanOrEqual(EMAIL.maxCharacters)
    }
  })

  it('replaces a broken half of a character, which a link cannot hold, and leaves a whole one', () => {
    const broken = '😀'.slice(0, 1)
    expect(bodyOf(reportMailto({ ...EMAIL, message: `😀 ${broken}`, details: [`x${broken}`] }).url)).toContain('😀 \uFFFD\r\n')
    expect(bodyOf(reportMailto({ ...EMAIL, message: broken, details: [] }).url)).toBe('\uFFFD\r\n')
    expect(reportText(broken, [])).toContain('\uFFFD')
  })
})

describe('describeUncaught', () => {
  const SCRIPTS = ['https://example.org/assets/index-Ab1_c.js?v=1']

  it('gives the thread, the kind and the place of the record the error capture keeps', () => {
    expect(describeUncaught({ ts: 1, message: 'TypeError', place: 'index-Ab1_c.js:1:20412', origin: 'error', thread: 'worker' }, SCRIPTS)).toBe('Error (worker): TypeError at index-Ab1_c.js:1:20412')
    expect(describeUncaught({ ts: 1, message: 'NotAllowedError', origin: 'unhandledrejection', thread: 'main' }, SCRIPTS)).toBe('Error (main): NotAllowedError at an unknown place')
  })

  it('passes on nothing else, whatever it is handed', () => {
    const typed = 'Amina Bello, 20412345'
    for (const record of [typed, null, { thread: typed, message: typed, place: typed, stack: typed }, { message: `TypeError: ${typed}`, place: `index-Ab1_c.js:1:1 ${typed}` }, { message: typed, place: 'Amina.js:20412345:1' }])
      expect(describeUncaught(record, SCRIPTS)).toBe('Error (main): Unknown kind at an unknown place')
  })
})

describe('describeBrowser', () => {
  it.each([
    ['Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36', 'Chrome 142 on macOS'],
    ['Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36 Edg/142.0.0.0', 'Edge 142 on Windows'],
    ['Mozilla/5.0 (X11; Linux x86_64; rv:154.0) Gecko/20100101 Firefox/154.0', 'Firefox 154 on Linux'],
    ['Mozilla/5.0 (iPhone; CPU iPhone OS 26_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.5 Mobile/15E148 Safari/604.1', 'Safari 26 on iOS'],
    ['Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.5.2 Safari/605.1.15', 'Safari 26 on macOS'],
    ['Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36', 'Chrome 142 on ChromeOS'],
    ['', 'an unrecognised browser on an unrecognised system'],
  ])('%s', (userAgent, expected) => {
    expect(describeBrowser(userAgent)).toBe(expected)
  })
})
