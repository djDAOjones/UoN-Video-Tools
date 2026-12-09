/**
 * VH-129: the staff edition's own words, which the student side never
 * names. Each table and config is loaded twice, as Vitest's staff edition
 * and as the student edition (`__EDITION__` stubbed, the modules reloaded),
 * so a guard left off a listed message, or put on an unlisted one, fails
 * here before `check-build` builds the bundles.
 */

import { afterEach, describe, expect, it, vi } from 'vitest'

import { messagesOf } from '../i18n/sheet'
import { STAFF_ONLY_KEYS } from './staff-words'

/**
 * A message's placeholders alone, space-separated, or `''` for one with none:
 * what a staff-only message is in the student edition's English table.
 */
const placeholdersOf = (value: string): string =>
  (value.match(/\{[A-Za-z][A-Za-z0-9]*\}/g) ?? []).join(' ')

/**
 * Every table the page shows, the translated ones read from the translation
 * register (VH-247), and the staff edition's config values, as `edition`
 * loads them.
 */
async function loaded(edition: 'staff' | 'student') {
  vi.stubGlobal('__EDITION__', edition)
  vi.resetModules()
  const { enGB } = await import('../i18n/en-GB')
  const { LANGUAGE_TABLES } = await import('../i18n/index')
  const { EDITION_ADDRESSES, EDITION_NAMES } = await import('./edition-build')
  const { CREATORS_TEAM_URL, FEEDBACK_FORM_URLS } = await import('./feedback')
  const messages = (table: object) =>
    new Map(messagesOf(table).map(({ key, english }) => [key, english]))
  return {
    tables: {
      'en-GB': messages(enGB),
      'ms-MY': messages(LANGUAGE_TABLES['ms-MY']!),
      'zh-Hans': messages(LANGUAGE_TABLES['zh-Hans']!),
    },
    config: [EDITION_NAMES.staff, EDITION_ADDRESSES.staff, CREATORS_TEAM_URL, FEEDBACK_FORM_URLS.staff],
  }
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.resetModules()
})

describe('the staff edition’s own words (VH-129)', () => {
  it('keeps every one in the staff edition', async () => {
    const { tables, config } = await loaded('staff')
    for (const [tag, table] of Object.entries(tables)) {
      for (const key of STAFF_ONLY_KEYS) expect(table.get(key), `${tag} ${key}`).toMatch(/\p{L}{2}/u)
    }
    for (const value of config) expect(value).toMatch(/^https:\/\/|^UoN /)
  })

  it('folds exactly the listed messages, and the staff config, out of the student edition', async () => {
    const staff = await loaded('staff')
    const student = await loaded('student')
    for (const [tag, table] of Object.entries(student.tables)) {
      const changed = [...table].filter(([key, text]) => staff.tables[tag as 'en-GB']?.get(key) !== text)
      expect(changed.map(([key]) => key).sort(), tag).toEqual([...STAFF_ONLY_KEYS].sort())
      // What is left is English's placeholders alone, so a template stays one:
      // the student table has no staff word, so the loader shows English's (VH-247).
      for (const [key, text] of changed) {
        expect(text, `${tag} ${key}`).toBe(placeholdersOf(staff.tables['en-GB'].get(key)!))
      }
    }
    expect(student.config).toEqual(['', '', '', ''])
  })
})
