/**
 * The feedback email's redaction profile (VH-93). Its text, its `mailto:` link
 * and the browser's line are tested with the code they come from, in
 * `shared/core/problem-report.test.ts`, and as this tool sends them in
 * `report-as-sent.test.ts` (VH-262).
 *
 * This is the diagnostics bundle's first reader outside the maintainer's own
 * machine, so the invariant worth holding is what it may NOT carry: the file's
 * name, anywhere, in any case; and any fact it does not name. The rest holds
 * the user's own words, never the part of a link that is dropped.
 */

import { beforeEach, describe, expect, it } from 'vitest'

import {
  buildDiagnosticsBundle,
  resetDiagnosticsContext,
  setDiagnosticsContext,
} from '../../../../shared/core/diagnostics'
import { clearLogRecords, log } from '../../../../shared/core/logger'
import { setLanguage } from '../../i18n'
import { reportMailto } from '../../../../shared/core/problem-report'
import { REDACTED } from '../../../../shared/core/redact'
import {
  FEEDBACK_HEADINGS,
  feedbackDetails,
  feedbackDisclosure,
  feedbackDisclosureParts,
} from './feedback'

const FILE = 'Week 3 - Thermodynamics Lecture.mp4'

/** Shaped like the real `SourceReport`, with the fields the details read and some they must not. */
const source = {
  container: 'MP4',
  fileSizeBytes: 4_812_004_112,
  durationSeconds: 3612.4,
  video: {
    codec: 'avc',
    codecString: 'avc1.640028',
    displayWidth: 1920,
    displayHeight: 1080,
    rotation: 0,
    frameRate: { bestGuess: 29.97, average: 29.97, isConstant: true },
    isVariableFrameRate: false,
    averageBitrateBps: 10_000_000,
  },
  audio: { codec: 'aac', sampleRate: 48_000, channelCount: 2 },
}

/** Shaped like the real `PreflightSummary`, likewise. */
const capability = {
  presetId: 'best',
  contentClass: 'screen',
  projectedOutputBytes: 612_000_000,
  verdict: {
    outcome: 'warn',
    reasons: [{ code: 'long-job', outcome: 'warn' }],
    requiredStorageBytes: 1_300_000_000,
  },
}

const details = (fileNames: readonly string[] = [FILE]) =>
  feedbackDetails(buildDiagnosticsBundle(), {
    browser: 'Chrome 142 on macOS',
    fileNames,
    marker: REDACTED,
  })

beforeEach(() => {
  clearLogRecords()
  resetDiagnosticsContext('idle')
})

describe('what a report says', () => {
  it('names the build, the browser and the stage, and nothing else, before a file is chosen', () => {
    const lines = details([])
    expect(lines).toHaveLength(3)
    expect(lines[0]).toMatch(/^App: UoN Staff Video Finisher v/)
    expect(lines[1]).toBe('Browser: Chrome 142 on macOS')
    expect(lines[2]).toBe('Stage: idle')
  })

  it('names the edition on the App line, beside the build (VH-129)', () => {
    const student = feedbackDetails(buildDiagnosticsBundle(), {
      browser: 'Chrome 142 on macOS',
      fileNames: [],
      marker: REDACTED,
      edition: 'student',
    })
    expect(student[0]).toMatch(/^App: UoN Student Video Finisher v\d/)
  })

  it('says what the video is, what the device said, and what was chosen', () => {
    setDiagnosticsContext({
      stage: 'processing',
      source,
      capability,
      job: { presetId: 'best', closingType: 'fade', closingOnset: 'freeze', closingColour: 'white' },
    })
    const lines = details()
    expect(lines).toContain('Stage: processing')
    expect(lines).toContain('Choices: output best, closing fade freeze white')
    expect(lines).toContain('Device check: warn (long-job), picture screen')
    expect(lines).toContain('Video: 3612 s, 1920x1080, 29.97 frames a second, avc, MP4')
    expect(lines).toContain('Audio: aac, 2 ch, 48000 Hz')
  })

  it('says a video has no sound rather than leaving it out', () => {
    setDiagnosticsContext({ stage: 'inspected', source: { ...source, audio: null } })
    expect(details()).toContain('Audio: none')
  })

  it('carries only the facts it names', () => {
    // Everything else the bundle holds stays behind: the file's size, the
    // projected output, the language and core count from the environment.
    setDiagnosticsContext({ stage: 'ready', source, capability })
    const all = details().join('\n')
    expect(all).not.toMatch(/4812004112|612000000|1300000000|10000000/)
    expect(all).not.toMatch(/hardwareConcurrency|language/)
  })

  it('keeps the latest log lines, cut to a readable length', () => {
    for (let i = 0; i < 20; i++) log.info('test', `line ${i}`)
    log.warn('test', 'long', { detail: 'x'.repeat(400) })
    const lines = details()
    const logged = lines.slice(lines.indexOf('Recent log:') + 1)
    expect(logged).toHaveLength(8)
    expect(logged.at(-1)).toMatch(/…$/)
    expect(logged.at(-1)!.length).toBeLessThanOrEqual(140)
    expect(logged[0]).toMatch(/line 13/)
  })
})

describe('what a report never says', () => {
  it("removes the file's name wherever it appears, whole or without its extension, in any case", () => {
    // The logs never carry a name by rule. This proves the report does not
    // depend on the rule being kept.
    log.info('test', `opened ${FILE} for reading`)
    log.warn('test', 'decoder gave up on week 3 - thermodynamics lecture at 00:14')
    const all = details().join('\n')
    expect(all).not.toMatch(/thermodynamics/i)
    expect(all).toContain(`opened ${REDACTED} for reading`)
  })

  it('leaves a very short name alone rather than blanking every line', () => {
    log.info('test', 'a line about audio')
    expect(details(['a.mp4']).join('\n')).toContain('a line about audio')
  })
})

describe('the mailto link', () => {
  const lines = ['App: v0.1.0+20260930.abc1234', 'Browser: Chrome 142 on macOS', 'Stage: failed', 'Recent log:', '  info a: one', '  info a: two']

  it('drops details from the end to fit, never the message, and never leaves a bare heading', () => {
    const message = 'm'.repeat(150)
    const full = reportMailto({ address: 'a@b.c', subject: 's', message, details: lines, headings: FEEDBACK_HEADINGS, maxCharacters: 10_000 }).url!
    const { url, keptDetails } = reportMailto({
      address: 'a@b.c',
      subject: 's',
      message,
      details: lines,
      headings: FEEDBACK_HEADINGS,
      maxCharacters: full.length - 40,
    })
    if (url === null) throw new Error('expected a link')
    const body = decodeURIComponent(url.split('&body=')[1]!)
    expect(keptDetails).toBe(3)
    expect(url.length).toBeLessThanOrEqual(full.length - 40)
    expect(body).toContain(message)
    expect(body).toContain('Stage: failed')
    expect(body).not.toContain('two')
    expect(body.trimEnd().endsWith('Recent log:')).toBe(false)
  })
})

describe('what the dialog shows as sent', () => {
  const lines = ['App: v', 'Stage: failed', 'Recent log:', '  info a: one', '  info a: two']

  it('shows every line when the email carries them all', () => {
    expect(feedbackDisclosure(lines, lines.length)).toBe(lines.join('\n'))
  })

  it('marks the lines the email could not carry, so what is reviewed is what is sent', () => {
    // Codex review of VH-93: the disclosure listed lines the link had dropped.
    const shown = feedbackDisclosure(lines, 4)
    const [sent, left] = shown.split('Too long for the email')
    expect(sent).toContain('  info a: one')
    expect(sent).not.toContain('two')
    expect(left).toContain('  info a: two')
  })
})

describe('feedback language of parts (VH-141)', () => {
  it('regression: only the omitted-details guidance takes the page language', () => {
    try {
      for (const lang of ['en-GB', 'zh-Hans', 'ms-MY'] as const) {
        setLanguage(lang)
        const parts = feedbackDisclosureParts(['Version: test', 'Recent log:'], 1)
        expect(parts.map((p) => p.lang)).toEqual(['en-GB', lang, 'en-GB'])
        expect(parts[0]?.text).toBe('Version: test\n\n')
        expect(parts[2]?.text).toBe('Recent log:')
        expect(parts.map((p) => p.text).join('')).toBe(
          feedbackDisclosure(['Version: test', 'Recent log:'], 1),
        )
      }
    } finally {
      setLanguage('en-GB')
    }
  })
  it('empty and all-included cases have no guidance passage', () => {
    expect(feedbackDisclosureParts([], 0)).toEqual([{ text: '', lang: 'en-GB' }])
    expect(feedbackDisclosureParts(['Version: test'], 1)).toEqual([
      { text: 'Version: test', lang: 'en-GB' },
    ])
  })
})
