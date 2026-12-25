/**
 * The accessibility statement's pure half (VH-130): the fragment that opens
 * it, and its sentences cut around their links and dates in every language.
 */

import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

import { compile } from '../../../../shared/core/language/compile'
import type { enGB } from '../../i18n/en-GB'
import { LANGUAGE_TABLES } from '../../i18n/index'
import { fragmentOpensStatement, messageParts, STATEMENT_ID } from './accessibility-statement'

const markup = readFileSync(new URL('../../../index.html', import.meta.url), 'utf8')

describe('fragmentOpensStatement', () => {
  it('opens the statement for its own fragment', () => {
    expect(fragmentOpensStatement('#accessibility-statement')).toBe(true)
  })

  it('leaves it shut for no fragment, another one, or one that only looks like it', () => {
    for (const hash of ['', '#', '#main', '#Accessibility-statement', 'accessibility-statement']) {
      expect(fragmentOpensStatement(hash), hash).toBe(false)
    }
  })

  it('names the statement the page has, so a link to it lands on it', () => {
    expect(markup).toContain(`<details class="panel statement" id="${STATEMENT_ID}">`)
  })
})

describe('messageParts', () => {
  it('cuts a sentence around its one slot, keeping the words either side', () => {
    const english = compile<typeof enGB>(LANGUAGE_TABLES['en-GB']!)
    expect(messageParts(english.statement.contact.text, ['address'])).toEqual([
      {
        text: 'If you find a problem with this tool, or need its information in another way, email the learning content team at ',
      },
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

  it.each(Object.entries(LANGUAGE_TABLES))(
    '%s puts each link and date in its sentence exactly once',
    (_tag, table) => {
      // A slot said twice would move its one link or date to the second
      // place; a slot missing would lose it. Either is a broken sentence.
      const words = compile<typeof enGB>(table).statement
      const sentences = [
        [words.contact.text, ['address']],
        [words.enforcement.text, ['service']],
        [words.testing.wave, ['date']],
        [words.about.dates, ['date', 'updatedDate', 'reviewDate']],
        [words.about.updated, ['date', 'updatedDate', 'reviewDate']],
      ] as const
      for (const [message, names] of sentences) {
        const slots = messageParts(
          message as (params: Readonly<Record<string, string>>) => string,
          names,
        ).flatMap((part) => ('slot' in part ? [part.slot] : []))
        expect([...slots].sort()).toEqual([...names].sort())
      }
    },
  )
})
