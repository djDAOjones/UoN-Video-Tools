/**
 * The table compiler (VH-105, UVT-15), on a small table of its own: a message
 * with no placeholder stays a string, one with placeholders becomes a function
 * of them, a count group one function of `{count}`, numbers and noun lists are
 * written in the table's locale, and a missing value shows as written. The
 * Finisher's own tables are tested against it in the Finisher.
 */

import { describe, expect, it } from 'vitest'

import { compile, fill, isCountGroup, placeholdersOf } from './compile'
import { listFormatter, numberFormatter } from './intl'

const table = {
  meta: { locale: 'en-GB', note: 'passed through' },
  plain: 'Page language',
  named: 'Page language: {name}.',
  twice: '{a} and {b}, then {a}',
  nested: { deeper: { line: 'Kept {count} of {total}.' } },
  listed: 'Missing {items}.',
  files: { one: '{count} file', other: '{count} files' },
  said: { '0': 'none', '1': 'one only', other: '{count} of them' },
  steps: ['First', 'Then {what}'],
  chosen: { blue: 'blue', white: 'white' },
} as const

describe('compiling a table', () => {
  const text = compile<typeof table>(table)

  it('keeps a message with no placeholder a string, and passes meta through as data', () => {
    expect(text.plain).toBe('Page language')
    expect(text.meta).toEqual(table.meta)
    expect(text.chosen.blue).toBe('blue')
    expect(text.steps[0]).toBe('First')
  })

  it('makes a message with placeholders a function of them', () => {
    expect(text.named({ name: '中文' })).toBe('Page language: 中文.')
    expect(text.twice({ a: 'x', b: 'y' })).toBe('x and y, then x')
    expect(text.steps[1]({ what: 'save' })).toBe('Then save')
  })

  it('writes numbers in the table’s locale, and noun lists as the language joins them', () => {
    expect(text.nested.deeper.line({ count: 1200, total: 3 })).toBe('Kept 1,200 of 3.')
    expect(text.listed({ items: ['a name', 'a role'] })).toBe('Missing a name and a role.')
  })

  it('chooses a count’s form by the locale’s plural rules, a numbered form first', () => {
    expect(text.files({ count: 1 })).toBe('1 file')
    expect(text.files({ count: 2 })).toBe('2 files')
    expect(text.said({ count: 0 })).toBe('none')
    expect(text.said({ count: 1 })).toBe('one only')
    expect(text.said({ count: 7 })).toBe('7 of them')
  })

  it('chooses plurals and writes numbers by the table’s own locale when none is given', () => {
    const chinese = {
      meta: { locale: 'zh-Hans' },
      files: { one: '一个文件', other: '{count} 个文件' },
    } as const
    // Chinese plural rules have no "one": a count of 1 takes the other form.
    expect(compile<typeof chinese>(chinese).files({ count: 1 })).toBe('1 个文件')
    expect(compile<typeof chinese>(chinese, 'en-GB').files({ count: 1 })).toBe('一个文件')
  })

  it('writes in the locale it is given over the table’s own', () => {
    const german = compile<typeof table>(table, 'de-DE')
    expect(german.nested.deeper.line({ count: 1200, total: 3 })).toBe('Kept 1.200 of 3.')
  })

  it('falls back to one and other where the locale has no plural rules', () => {
    const unknown = compile<typeof table>(table, 'not a locale')
    expect(unknown.files({ count: 1 })).toBe('1 file')
    expect(unknown.files({ count: 3 })).toBe('3 files')
  })
})

describe('the parts', () => {
  it('names a template’s placeholders once each, in order', () => {
    expect(placeholdersOf('{b} {a} {b} {not one} {1x}')).toEqual(['b', 'a'])
    expect(placeholdersOf('no placeholder')).toEqual([])
  })

  it('leaves a placeholder with no value as written, never "undefined"', () => {
    const writers = {
      number: numberFormatter('en-GB'),
      list: listFormatter('en-GB'),
      plural: () => 'other',
    }
    expect(fill('{name} and {other}', { name: 'Ada' }, writers)).toBe('Ada and {other}')
  })

  it('tells a count group from a group chosen by name', () => {
    expect(isCountGroup(table.files)).toBe(true)
    expect(isCountGroup(table.said)).toBe(true)
    expect(isCountGroup(table.chosen)).toBe(false)
    expect(isCountGroup({ one: 'a' })).toBe(false)
    expect(isCountGroup({ other: 'a', nested: {} })).toBe(false)
  })
})
