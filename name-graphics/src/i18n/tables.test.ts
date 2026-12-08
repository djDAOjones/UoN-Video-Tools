/**
 * The page's three tables (VNG-4), after the Finisher's `tables.test.ts`
 * (VH-105): each holds English's keys in English's order, each message
 * English's placeholders, none empty and none left in English by mistake,
 * and each table says the locale of its tag. Read as the translation register
 * will read them (`messagesOf`, VNG-12), so what passes here is what it gets.
 */

import { describe, expect, it } from 'vitest'

import { messagesOf, placeholdersOf } from '../../../shared/i18n/messages'
import { enGB } from './en-GB'
import { LANGUAGE_TABLES } from './index'

const english = messagesOf(enGB)
const translations = Object.entries(LANGUAGE_TABLES).filter(([tag]) => tag !== 'en-GB')

describe('the English table', () => {
  it('is the source the register reads: every message keyed, none empty, meta left out', () => {
    expect(english.map((m) => m.key)).toEqual([
      'app.title',
      'app.description',
      'app.skipLink',
      'language.label',
      'language.switched',
      'language.machine.title',
      'language.machine.text',
      'language.machine.link',
      'lede.promise',
      'lede.privacy',
      'lede.empty',
    ])
    for (const { key, english: text } of english) expect(text.trim(), key).not.toBe('')
  })

  it('uses only the placeholders the page fills', () => {
    const used = english.filter((m) => placeholdersOf(m.english).length > 0)
    expect(used.map((m) => [m.key, placeholdersOf(m.english)])).toEqual([
      ['language.switched', ['name']],
      ['language.machine.link', ['address']],
    ])
  })
})

describe.each(translations)('the %s table', (_tag, table) => {
  const messages = messagesOf(table)

  it('has English’s keys, in English’s order', () => {
    expect(messages.map((m) => m.key)).toEqual(english.map((m) => m.key))
  })

  it('keeps each message’s placeholders, and leaves none empty', () => {
    const placeholders = (list: typeof english) =>
      list.map((m) => [m.key, placeholdersOf(m.english).sort()])
    expect(placeholders(messages)).toEqual(placeholders(english))
    for (const { key, english: text } of messages) expect(text.trim(), key).not.toBe('')
  })

  it('fills every message, with no English left untranslated by mistake', () => {
    const untranslated = messages
      .filter((m, index) => m.english === english[index]?.english)
      .map((m) => m.key)
    expect(untranslated).toEqual([])
  })

})

describe.each(Object.entries(LANGUAGE_TABLES))('the %s table, English among them', (tag, table) => {
  it('writes its numbers and lists in its own locale', () => {
    expect(table.meta.locale).toBe(tag)
  })
})
