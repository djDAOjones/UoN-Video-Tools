/**
 * VNG-12: Chinese and Malay read from the translation register's generated
 * tables. English leads: a message takes the register's text only where it
 * has some, not blank, with English's placeholder names, so an English edit
 * never waits on the register (the parent's answer (b)); and the
 * machine-translation note follows each table's `reviewed`, by rule.
 */

import { describe, expect, it } from 'vitest'

import { placeholdersOf } from '../../../shared/core/language/compile'
import { messagesOf } from '../../../shared/i18n/messages'
import malay from '../../../shared/i18n/tables/name-graphics.ms-MY.json'
import chinese from '../../../shared/i18n/tables/name-graphics.zh-Hans.json'
import { enGB } from './en-GB'
import { LANGUAGE_TABLES } from './index'
import {
  fits,
  fromRegister,
  isMachineTranslated,
  sameShape,
  translated,
  type RegisterTable,
} from './register-tables'

/** Each language's generated table, named here apart from the loader's own wiring. */
const FILES = { 'zh-Hans': chinese, 'ms-MY': malay } as const

/** A generated table holding `texts`, by key. */
const table = (texts: Record<string, string>, reviewed = false): RegisterTable => ({
  reviewed,
  messages: Object.fromEntries(Object.entries(texts).map(([key, text]) => [key, { text }])),
})

/** A table's messages, by key. */
const byKey = (messages: ReturnType<typeof messagesOf>) =>
  new Map(messages.map(({ key, english: text }) => [key, text]))

describe('a table from the register', () => {
  it('takes the register’s text where it has some, and English’s where it is missing', () => {
    const built = fromRegister('zh-Hans', table({ 'app.skipLink': '跳至内容' }))
    expect(built.app.skipLink).toBe('跳至内容')
    expect(built.app.description).toBe(enGB.app.description)
    expect(built.language.machine.title).toBe(enGB.language.machine.title)
  })

  it('keeps English’s keys in English’s order, with the language’s own locale', () => {
    const built = fromRegister('ms-MY', table({}))
    expect(built.meta).toEqual({ locale: 'ms-MY' })
    expect(messagesOf(built).map(({ key }) => key)).toEqual(messagesOf(enGB).map(({ key }) => key))
  })

  it('shows English where the placeholder names differ, and the register’s where only their order or repetition does', () => {
    const english = enGB.language.switched
    const switched = (text: string) =>
      fromRegister('zh-Hans', table({ 'language.switched': text })).language.switched
    expect(switched('页面语言：{nom}。')).toBe(english)
    expect(switched('页面语言。')).toBe(english)
    expect(switched('页面语言：{name}，{extra}。')).toBe(english)
    expect(switched('{name}，{name}。')).toBe('{name}，{name}。')
    // Two names, in the other order: still English's names, so the register's.
    expect(fits('{second}，{first}', '{first} {second}')).toBe(true)
    expect(fits('{second}，{second}', '{first} {second}')).toBe(false)
    expect(fits('{first} {second} {third}', '{first} {second}')).toBe(false)
    // `{0}` is no placeholder to the compiler, so it is text here too.
    expect(fits('{0} {name}', '{name}')).toBe(true)
  })

  it('keeps an array where English has one, and finds its shape lost where it does not', () => {
    const english = { list: ['one {n}', 'two'], group: { other: '{count} items' } }
    const walked = translated(english, table({ 'list.1': '二', 'group.other': '{count} 项' }))
    // Strictly equal: an object with numbered keys is not the array English has.
    expect(walked).toStrictEqual({ list: ['one {n}', '二'], group: { other: '{count} 项' } })
    expect(sameShape(walked, english)).toBe(true)
    expect(sameShape({ list: { 0: 'one {n}', 1: 'two' }, group: { other: 'x' } }, english)).toBe(
      false,
    )
    expect(sameShape({ group: { other: 'x' }, list: ['a', 'b'] }, english)).toBe(false)
    expect(sameShape({ list: ['a'], group: { other: 'x' } }, english)).toBe(false)
  })

  it('shows English for a blank text, and never takes a key English does not have', () => {
    const built = fromRegister(
      'zh-Hans',
      table({ 'app.skipLink': '  ', 'nope.gone': '旧', meta: 'x' }),
    )
    expect(built.app.skipLink).toBe(enGB.app.skipLink)
    expect(messagesOf(built).some(({ key }) => key === 'nope.gone')).toBe(false)
    expect(built.meta).toEqual({ locale: 'zh-Hans' })
  })
})

describe('the tables the page shows', () => {
  it.each(['zh-Hans', 'ms-MY'] as const)(
    '%s is the register’s text, or English’s where the register has none to give',
    (tag) => {
      const shown = byKey(messagesOf(LANGUAGE_TABLES[tag]))
      expect(LANGUAGE_TABLES[tag].meta).toEqual({ locale: tag })
      const file = FILES[tag]
      expect(file.language).toBe(tag)
      const register: Readonly<Record<string, { readonly text: string }>> = file.messages
      const names = (text: string): string => [...new Set(placeholdersOf(text))].sort().join(' ')
      for (const { key, english: text } of messagesOf(enGB)) {
        // Stated apart from the loader: the register's text where it has some,
        // not blank, with English's placeholder names; English's otherwise.
        const given = Object.hasOwn(register, key) ? register[key]?.text : undefined
        const expected =
          given !== undefined && given.trim() !== '' && names(given) === names(text) ? given : text
        expect(shown.get(key), key).toBe(expected)
      }
    },
  )
})

describe('the machine-translation note, by rule', () => {
  it('shows in a language until its table is wholly reviewed, and never in English', () => {
    const tables = { 'zh-Hans': { reviewed: false }, 'ms-MY': { reviewed: true } }
    expect(isMachineTranslated('zh-Hans', tables)).toBe(true)
    expect(isMachineTranslated('ms-MY', tables)).toBe(false)
    expect(isMachineTranslated('en-GB', tables)).toBe(false)
    const reviewed = { 'zh-Hans': { reviewed: true }, 'ms-MY': { reviewed: false } }
    expect(isMachineTranslated('zh-Hans', reviewed)).toBe(false)
    expect(isMachineTranslated('ms-MY', reviewed)).toBe(true)
  })

  it('follows the shown tables', () => {
    for (const tag of ['zh-Hans', 'ms-MY'] as const)
      expect(isMachineTranslated(tag), tag).toBe(!FILES[tag].reviewed)
    expect(isMachineTranslated('en-GB')).toBe(false)
  })
})
