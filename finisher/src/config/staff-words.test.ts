/**
 * VH-129: the staff edition's own words, which the student side never
 * names. Each table and config is loaded twice, as Vitest's staff edition
 * and as the student edition (`__EDITION__` stubbed, the modules reloaded),
 * so a guard left off a listed message, or put on an unlisted one, fails
 * here before `check-build` builds the bundles.
 */

import { readFileSync } from 'node:fs'

import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  guardedTableSource,
  placeholdersOf,
  tableModule,
} from '../../scripts/strings-table-source.mjs'
import {
  FILLED_SHEET,
  messagesOf,
  parseCsv,
  SHEET_LANGUAGES,
  tableFrom,
  translationsFrom,
} from '../i18n/sheet'
import { STAFF_ONLY_KEYS } from './staff-words'

/**
 * Every table the page shows, read from the translation register for the
 * translated languages (VH-247), the historical generated modules the root's
 * seed still reads, and the staff edition's config values, as `edition`
 * loads them.
 */
async function loaded(edition: 'staff' | 'student') {
  vi.stubGlobal('__EDITION__', edition)
  vi.resetModules()
  const { enGB } = await import('../i18n/en-GB')
  const { LANGUAGE_TABLES } = await import('../i18n/index')
  const { msMY } = await import('../i18n/ms-MY')
  const { zhHans } = await import('../i18n/zh-Hans')
  const { EDITION_ADDRESSES, EDITION_NAMES } = await import('./edition-build')
  const { CREATORS_TEAM_URL, FEEDBACK_FORM_URLS } = await import('./feedback')
  const messages = (table: object) =>
    new Map(messagesOf(table).map(({ key, english }) => [key, english]))
  return {
    objects: { 'ms-MY': msMY, 'zh-Hans': zhHans },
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

  it('is what the table generator writes, in both editions (codex-2)', async () => {
    const staff = await loaded('staff')
    const student = await loaded('student')
    // The guard as either edition reads it, so the source parses as JSON.
    const as = (source: string, side: 1 | 2) =>
      JSON.parse(
        source.replace(
          /STAFF_WORDS \? ("(?:[^"\\]|\\.)*") : ("(?:[^"\\]|\\.)*")/g,
          (_guard, ...sides: string[]) => sides[side - 1]!,
        ),
      ) as object
    for (const tag of ['ms-MY', 'zh-Hans'] as const) {
      const source = guardedTableSource(staff.objects[tag], STAFF_ONLY_KEYS)
      expect(source.match(/STAFF_WORDS \?/g), tag).toHaveLength(STAFF_ONLY_KEYS.length)
      expect(as(source, 1), tag).toEqual(staff.objects[tag])
      expect(as(source, 2), tag).toEqual(student.objects[tag])
    }
  })

  it('is, byte for byte, what the generator writes from the filled sheet (codex-3)', async () => {
    const cells = parseCsv(readFileSync(new URL(`../../${FILLED_SHEET}`, import.meta.url), 'utf8'))
    for (const { tag, heading, meta } of SHEET_LANGUAGES) {
      const { table } = tableFrom(translationsFrom(cells, heading), meta)
      const written = await tableModule({
        tag,
        heading,
        source: FILLED_SHEET,
        table,
        staffOnlyKeys: STAFF_ONLY_KEYS,
      })
      expect(written, tag).toBe(readFileSync(new URL(`../i18n/${tag}.ts`, import.meta.url), 'utf8'))
    }
  })

  it('falls back to the placeholders the compiler reads, and no other braces (codex-3)', () => {
    expect(placeholdersOf('{_id} {0} then {name}, {count2} {}')).toBe('{name} {count2}')
    expect(placeholdersOf('No placeholder')).toBe('')
  })

  it('refuses a message holding a NUL, and only that (codex-3)', () => {
    const table = { app: { title: { staff: 'Staff' } } }
    expect(() => guardedTableSource({ ...table, note: 'a\u0000b' }, ['app.title.staff'])).toThrow('NUL')
    expect(guardedTableSource({ ...table, note: 'a \\u0000 b' }, ['app.title.staff'])).toContain(
      'STAFF_WORDS ? "Staff" : ""',
    )
  })
})
