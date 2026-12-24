/**
 * The page's three tables as it shows them (VNG-4), Chinese and Malay loaded
 * from the register's tables (VNG-12), after the Finisher's `tables.test.ts`
 * (VH-105): each holds English's keys in English's order, each message
 * English's placeholders, none empty, and each table says the locale of its
 * tag. None is left in English by mistake: every message the language's
 * register table gives a fitting translation for shows it; one it has none
 * for yet shows in English until it does (the parent's answer (b),
 * 2026-12-03).
 */

import { describe, expect, it } from 'vitest'

import { messagesOf, placeholdersOf } from '../../../shared/i18n/messages'
import malay from '../../../shared/i18n/tables/name-graphics.ms-MY.json'
import chinese from '../../../shared/i18n/tables/name-graphics.zh-Hans.json'
import { enGB } from './en-GB'
import { LANGUAGE_TABLES } from './index'
import { fits } from './register-tables'

const english = messagesOf(enGB)
const translations = Object.entries(LANGUAGE_TABLES).filter(([tag]) => tag !== 'en-GB')

/** Each language's generated table, by tag. */
const generated: Readonly<
  Record<string, { readonly messages: Readonly<Record<string, { readonly text: string }>> }>
> = {
  'zh-Hans': chinese,
  'ms-MY': malay,
}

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
      'form.steps.words',
      'form.steps.style',
      'form.steps.output',
      'form.name.label',
      'form.name.help',
      'form.lines.legend',
      'form.lines.help',
      'form.lines.label',
      'form.styles.blueBar',
      'form.styles.darkBar',
      'form.style.label',
      'form.style.only',
      'form.output.label',
      'form.output.video',
      'form.output.still',
      'form.output.help',
      'form.size.label',
      'form.size.uhd',
      'form.size.hd',
      'form.size.help',
      'form.problems.noName',
      'form.problems.tooLong',
      'form.problems.tooLongMove',
      'form.problems.tooTall',
      'form.problems.tooTallLine',
      'form.problems.noLetters',
      'form.problems.said',
      'graphic.preview.empty',
      'graphic.preview.blocked',
      'graphic.preview.noLogo',
      'graphic.preview.alt',
      'graphic.preview.ground',
      'graphic.preview.motion',
      'graphic.make.start',
      'graphic.make.cancel',
      'graphic.make.working',
      'graphic.make.share',
      'graphic.make.tellMe',
      'graphic.make.ready',
      'graphic.make.saveVideo',
      'graphic.make.saveStill',
      'graphic.make.again',
      'graphic.make.stopped',
      'graphic.make.cancelled',
      'graphic.make.failed',
      'graphic.make.failedLarge',
      'graphic.make.noEncoder',
      'graphic.make.noEncoderLarge',
      'graphic.make.problems',
    ])
    for (const { key, english: text } of english) expect(text.trim(), key).not.toBe('')
  })

  it('uses only the placeholders the page fills', () => {
    const used = english.filter((m) => placeholdersOf(m.english).length > 0)
    expect(used.map((m) => [m.key, placeholdersOf(m.english)])).toEqual([
      ['language.switched', ['name']],
      ['language.machine.link', ['address']],
      ['form.lines.label', ['number']],
      ['form.style.only', ['style']],
      ['form.size.help', ['uhd', 'hd']],
      ['form.problems.tooLong', ['over']],
      ['form.problems.tooLongMove', ['over']],
      ['form.problems.noLetters', ['letters']],
      ['form.problems.said', ['field', 'problem']],
      ['graphic.preview.alt', ['style', 'words']],
      ['graphic.preview.motion', ['length', 'held']],
      ['graphic.make.share', ['percent']],
      ['graphic.make.ready', ['file', 'megabytes']],
    ])
  })
})

describe.each(translations)('the %s table', (tag, table) => {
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

  it('leaves no message in English where its register table gives a translation that fits', () => {
    const given = generated[tag]?.messages ?? {}
    const untranslated = messages
      .filter((m, index) => {
        const source = english[index]?.english ?? ''
        const text = Object.hasOwn(given, m.key) ? given[m.key]?.text : undefined
        return fits(text, source) && text !== source && m.english === source
      })
      .map((m) => m.key)
    expect(untranslated).toEqual([])
  })
})

describe.each(Object.entries(LANGUAGE_TABLES))('the %s table, English among them', (tag, table) => {
  it('writes its numbers and lists in its own locale', () => {
    expect(table.meta.locale).toBe(tag)
  })
})
