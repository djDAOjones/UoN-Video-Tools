/**
 * The accessibility statement (VH-130): the fragment that opens it, its
 * sentences cut around their links and dates in every language, and its
 * dates written as each language writes a date. The DOM — the panel opening,
 * staying open through a change of language, the links' targets — needs a
 * real browser and was checked in Chrome; what is pinned here is every
 * decision it is built from.
 */

import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

import {
  ACCESSIBILITY_CONTACT_ADDRESS,
  EQUALITY_ADVISORY_SERVICE_URL,
  STATEMENT_NEXT_REVIEW_DATE,
  STATEMENT_PREPARED_DATE,
  STATEMENT_UPDATED_DATE,
  STUDENT_STATEMENT_NEXT_REVIEW_DATE,
  STUDENT_STATEMENT_UPDATED_DATE,
  STUDENT_STATEMENT_WRITTEN_DATE,
  STUDENT_WAVE_CHECK_DATE,
  WAVE_CHECK_DATE,
} from '../config/accessibility'
import { FEEDBACK_ADDRESS } from '../config/feedback'
import { LANGUAGE_TABLES } from '../i18n/index'
import { dateFormatter } from '../../../shared/core/language/intl'

describe('the statement’s dates (VH-130)', () => {
  it('writes a date as each language writes one, long', () => {
    expect(dateFormatter('en-GB')(STATEMENT_PREPARED_DATE)).toBe('18 October 2026')
    expect(dateFormatter('zh-Hans')(STATEMENT_PREPARED_DATE)).toBe('2026年10月18日')
    expect(dateFormatter('ms-MY')(STATEMENT_PREPARED_DATE)).toBe('18 Oktober 2026')
    expect(dateFormatter('en-GB')(STATEMENT_NEXT_REVIEW_DATE)).toBe('2 March 2027')
  })

  it('shows anything that is not a real ISO date as given, never a wrong day', () => {
    const write = dateFormatter('en-GB')
    // `Date` would roll 31 February on to 3 March without a word.
    expect(write('2026-02-31')).toBe('2026-02-31')
    expect(write('18/10/2026')).toBe('18/10/2026')
    expect(write('')).toBe('')
  })

  it('shows the ISO date where the locale cannot be formatted', () => {
    expect(dateFormatter('not a locale')(WAVE_CHECK_DATE)).toBe(WAVE_CHECK_DATE)
  })

  it('holds real dates, updated after it was written and reviewed after that', () => {
    for (const date of [
      STATEMENT_PREPARED_DATE,
      STATEMENT_UPDATED_DATE,
      STATEMENT_NEXT_REVIEW_DATE,
      WAVE_CHECK_DATE,
      STUDENT_STATEMENT_WRITTEN_DATE,
      STUDENT_STATEMENT_UPDATED_DATE,
      STUDENT_STATEMENT_NEXT_REVIEW_DATE,
      STUDENT_WAVE_CHECK_DATE,
    ]) {
      expect(dateFormatter('en-GB')(date), date).not.toBe(date)
    }
    expect(STATEMENT_UPDATED_DATE >= STATEMENT_PREPARED_DATE).toBe(true)
    expect(STATEMENT_NEXT_REVIEW_DATE > STATEMENT_UPDATED_DATE).toBe(true)
    expect(STUDENT_STATEMENT_UPDATED_DATE >= STUDENT_STATEMENT_WRITTEN_DATE).toBe(true)
    expect(STUDENT_STATEMENT_NEXT_REVIEW_DATE > STUDENT_STATEMENT_UPDATED_DATE).toBe(true)
  })

  it('dates each WAVE check no later than its statement’s update, which says what it found (VH-129)', () => {
    // A statement updated before its page's check could not have reported it.
    expect(WAVE_CHECK_DATE <= STATEMENT_UPDATED_DATE).toBe(true)
    expect(STUDENT_WAVE_CHECK_DATE <= STUDENT_STATEMENT_UPDATED_DATE).toBe(true)
    expect(STUDENT_WAVE_CHECK_DATE >= STUDENT_STATEMENT_WRITTEN_DATE).toBe(true)
  })
})

describe('where the statement sends a reader', () => {
  it('names the feedback address as its contact, not a second copy of it', () => {
    expect(ACCESSIBILITY_CONTACT_ADDRESS).toBe(FEEDBACK_ADDRESS)
  })

  it('links the advice service over a secure connection', () => {
    expect(new URL(EQUALITY_ADVISORY_SERVICE_URL).protocol).toBe('https:')
  })
})

describe('the advice service’s link (VH-135)', () => {
  const source = readFileSync(new URL('./accessibility-statement.ts', import.meta.url), 'utf8')
  /** How each language says a link opens in a new tab. */
  const NEW_TAB: Record<keyof typeof LANGUAGE_TABLES, string> = {
    'en-GB': '(new tab)',
    'zh-Hans': '在新标签页中打开',
    'ms-MY': 'dibuka dalam tab baharu',
  }

  it('opens in a new tab, sending no referrer', () => {
    // Inside a Xerte frame the service's site may refuse to load.
    expect(source).toMatch(/serviceLink\.target = '_blank'/)
    expect(source).toMatch(/serviceLink\.rel = 'noopener noreferrer'/)
  })

  it('says so in its own words, in every language (WCAG technique G201)', () => {
    for (const [tag, table] of Object.entries(LANGUAGE_TABLES)) {
      expect(table.statement.enforcement.service, tag).toContain(
        NEW_TAB[tag as keyof typeof NEW_TAB],
      )
    }
  })

  // VH-153: the footer's Creators team link says it in the same words.
  it('the footer’s Creators team link says so in the same words, in every language', () => {
    for (const [tag, table] of Object.entries(LANGUAGE_TABLES)) {
      expect(table.footer.contact.creators, tag).toContain(NEW_TAB[tag as keyof typeof NEW_TAB])
    }
  })

  // VH-160: so does the feedback form's link.
  it('the footer’s feedback form link says so in the same words, in every language', () => {
    for (const [tag, table] of Object.entries(LANGUAGE_TABLES)) {
      expect(table.footer.feedbackForm, tag).toContain(NEW_TAB[tag as keyof typeof NEW_TAB])
    }
  })

  it('is the only link that changes: the contact address stays in this tab', () => {
    expect(source).not.toMatch(/contactLink\.(target|rel)\b/)
    expect(source.match(/\.target = /g)).toHaveLength(1)
  })
})
