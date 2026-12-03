/**
 * A tool's language table read as messages (UVT-4): every string at any
 * depth, keyed by its dotted path in the table's order, the table's `meta`
 * left out; and a template's placeholders as the Finisher's compiler reads
 * them.
 */

import { describe, expect, it } from 'vitest'

import { messagesOf, placeholdersOf } from './messages'

const table = {
  meta: { locale: 'en-GB', separators: { list: ', ' } },
  app: { title: 'Name Graphics', skipLink: 'Skip to main content' },
  statement: { abilities: ['Zoom in', 'Use a keyboard'] },
  count: { one: '{count} file', other: '{count} files' },
}

describe('messagesOf', () => {
  it('lists every message in the table’s order, keyed by its dotted path', () => {
    expect(messagesOf(table)).toEqual([
      { key: 'app.title', english: 'Name Graphics' },
      { key: 'app.skipLink', english: 'Skip to main content' },
      { key: 'statement.abilities.0', english: 'Zoom in' },
      { key: 'statement.abilities.1', english: 'Use a keyboard' },
      { key: 'count.one', english: '{count} file' },
      { key: 'count.other', english: '{count} files' },
    ])
  })

  it('leaves out the top-level meta, which is set per table and never translated, but not a nested one', () => {
    expect(messagesOf(table).some(({ key }) => key.startsWith('meta'))).toBe(false)
    expect(messagesOf({ app: { meta: 'Shown' } })).toEqual([{ key: 'app.meta', english: 'Shown' }])
  })

  it('skips what is neither a string nor a table', () => {
    expect(messagesOf({ a: 'A', b: null, c: 3, d: true })).toEqual([{ key: 'a', english: 'A' }])
  })
})

describe('placeholdersOf', () => {
  it('names each placeholder once, in order of first appearance', () => {
    expect(placeholdersOf('{size} of {name}, {size} again')).toEqual(['size', 'name'])
  })

  it('reads only a letter then letters and digits as a name, as the compiler does', () => {
    expect(placeholdersOf('{0} {_id} {a1} {kHz} { spaced }')).toEqual(['a1', 'kHz'])
  })

  it('finds none in plain words', () => {
    expect(placeholdersOf('Skip to main content')).toEqual([])
  })
})
