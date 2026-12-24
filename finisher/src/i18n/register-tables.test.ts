/**
 * VH-247: the Chinese and Malay tables read from the translation register's
 * generated tables. English leads: a message takes the register's text only
 * where it has some with English's placeholder names, so an English edit
 * never waits on the register (the owner's answer (b)); the student edition
 * never takes a staff word; and the machine-translation note follows each
 * table's `reviewed`, by rule.
 */

import { describe, expect, it } from 'vitest'

import { STAFF_ONLY_KEYS } from '../config/staff-words'
import { messageAt as messageOf } from '../ui/bind'
import { placeholdersOf } from '../../../shared/core/language/compile'
import { enGB } from './en-GB'
import { LANGUAGE_TABLES, MACHINE_TRANSLATED } from './index'
import {
  fromRegister,
  LANGUAGE_META,
  machineTranslatedIn,
  REGISTER_TABLES,
  type RegisterTable,
} from './register-tables'
import { messagesOf } from './sheet'

/** A generated table holding `texts`, by key. */
const table = (texts: Record<string, string>, reviewed = false): RegisterTable => ({
  reviewed,
  messages: Object.fromEntries(Object.entries(texts).map(([key, text]) => [key, { text }])),
})

const meta = LANGUAGE_META['zh-Hans']

describe('a table from the register', () => {
  it('takes the register’s text where it has some, and English’s where it has none', () => {
    const built = fromRegister(enGB, table({ 'app.skipLink': '跳至内容' }), meta)
    expect(built.app.skipLink).toBe('跳至内容')
    expect(built.app.description).toBe(enGB.app.description)
  })

  it('keeps English’s shape and order, arrays and count groups included, with the language’s own meta', () => {
    const built = fromRegister(
      enGB,
      table({ 'lede.promises.1': '添加', 'announce.lossesCount.other': '{count} 项' }),
      meta,
    )
    expect(built.meta).toEqual(meta)
    expect(Array.isArray(built.lede.promises)).toBe(true)
    expect(built.lede.promises[1]).toBe('添加')
    expect(built.announce.lossesCount.other).toBe('{count} 项')
    expect(messagesOf(built).map(({ key }) => key)).toEqual(messagesOf(enGB).map(({ key }) => key))
  })

  it('shows English where the placeholder names differ, and the register’s where only their order or repetition does', () => {
    const english = enGB.language.switched
    expect(english).toContain('{name}')
    expect(
      fromRegister(enGB, table({ 'language.switched': '页面语言：{nom}。' }), meta).language
        .switched,
    ).toBe(english)
    expect(fromRegister(enGB, table({ 'language.switched': '无名' }), meta).language.switched).toBe(
      english,
    )
    expect(
      fromRegister(enGB, table({ 'language.switched': '{name}，{name}。' }), meta).language
        .switched,
    ).toBe('{name}，{name}。')
  })

  it('shows English for a blank text, and never takes a key English does not have', () => {
    const built = fromRegister(enGB, table({ 'app.skipLink': '  ', 'nope.gone': '旧' }), meta)
    expect(built.app.skipLink).toBe(enGB.app.skipLink)
    expect(messagesOf(built).some(({ key }) => key === 'nope.gone')).toBe(false)
  })

  it('never takes a staff word in the student edition, whatever the table holds', () => {
    const texts = Object.fromEntries(STAFF_ONLY_KEYS.map((key) => [key, '员工']))
    const student = messagesOf(fromRegister(enGB, table(texts), meta, false))
    const staff = messagesOf(fromRegister(enGB, table(texts), meta, true))
    const english = new Map(messagesOf(enGB).map(({ key, english: text }) => [key, text]))
    for (const key of STAFF_ONLY_KEYS) {
      expect(student.find((message) => message.key === key)?.english, key).toBe(english.get(key))
      if (/\{/.test(english.get(key)!)) continue
      expect(staff.find((message) => message.key === key)?.english, key).toBe('员工')
    }
  })
})

describe('the tables the page shows', () => {
  it.each(['zh-Hans', 'ms-MY'] as const)(
    '%s is the register’s text, or English’s where the register has none to give',
    (tag) => {
      const shown = LANGUAGE_TABLES[tag]!
      expect(shown.meta).toEqual(LANGUAGE_META[tag])
      const register = REGISTER_TABLES[tag].messages
      const names = (text: string): string => [...placeholdersOf(text)].sort().join(' ')
      for (const { key, english: text } of messagesOf(enGB)) {
        // Stated apart from the loader: the register's text where it has some,
        // not blank, with English's placeholder names; English's otherwise.
        const given = register[key]?.text
        const expected =
          given !== undefined && given.trim() !== '' && names(given) === names(text) ? given : text
        expect(messageOf(shown, key), key).toBe(expected)
      }
    },
  )
})

describe('the machine-translation note, by rule', () => {
  it('marks a language until its table is wholly reviewed, and English never', () => {
    expect(
      machineTranslatedIn({ 'zh-Hans': { reviewed: false }, 'ms-MY': { reviewed: true } }),
    ).toEqual(['zh-Hans'])
    expect(
      machineTranslatedIn({ 'zh-Hans': { reviewed: true }, 'ms-MY': { reviewed: true } }),
    ).toEqual([])
    expect(
      machineTranslatedIn({ 'zh-Hans': { reviewed: false }, 'ms-MY': { reviewed: false } }),
    ).toEqual(['zh-Hans', 'ms-MY'])
  })

  it('follows the shown tables', () => {
    expect([...MACHINE_TRANSLATED]).toEqual(
      (['zh-Hans', 'ms-MY'] as const).filter((tag) => !REGISTER_TABLES[tag].reviewed),
    )
    expect(MACHINE_TRANSLATED).not.toContain('en-GB')
  })
})
