import { describe, expect, it } from 'vitest'

import { compile } from './language/compile'
import { messageParts } from './message-parts'

describe('messageParts', () => {
  it('cuts a sentence around its one slot, keeping the words either side', () => {
    const table = { meta: { locale: 'en-GB' }, contact: 'If you find a problem, email the team at {address}.' } as const
    const words = compile<typeof table>(table)
    expect(messageParts(words.contact, ['address'])).toEqual([
      { text: 'If you find a problem, email the team at ' },
      { slot: 'address' },
      { text: '.' },
    ])
  })

  it('keeps the slots in the order the language puts them, and drops empty pieces', () => {
    const both = (params: Readonly<Record<'first' | 'second', string>>): string =>
      `${params.second}${params.first} and nothing else`
    expect(messageParts(both, ['first', 'second'])).toEqual([
      { slot: 'second' },
      { slot: 'first' },
      { text: ' and nothing else' },
    ])
  })

  it('takes a number among the words for words, beside a slot or not', () => {
    const dated = ({ date }: Readonly<Record<'date', string>>): string => `Checked 2 times by ${date}2026`
    expect(messageParts(dated, ['date'])).toEqual([{ text: 'Checked 2 times by ' }, { slot: 'date' }, { text: '2026' }])
  })
})
