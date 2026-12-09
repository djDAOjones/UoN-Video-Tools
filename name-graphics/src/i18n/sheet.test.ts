/**
 * Name Graphics' rows for the translation register (VNG-12): every message of
 * the English table once, in its order, each with a place, its placeholders
 * explained, and the drawn mark; no place or note for a key the table does
 * not have. A key added to `en-GB.ts` without a place fails here, so the
 * register never takes a row a translator cannot place.
 */

import { describe, expect, it } from 'vitest'

import { messagesOf, placeholdersOf } from '../../../shared/i18n/messages'
import { enGB } from './en-GB'
import { DRAWN_KEYS, NOTES, sheetRows, WHERE } from './sheet'

const english = messagesOf(enGB)
const rows = sheetRows()

describe('the register’s rows', () => {
  it('are every English message once, in the table’s order, with its English', () => {
    expect(rows.map(({ key, english: text }) => [key, text])).toEqual(english.map(({ key, english: text }) => [key, text]))
  })

  it('say where each message shows', () => {
    for (const { key, where } of rows) expect(where.trim(), key).not.toBe('')
  })

  it('place and note only messages the English table has', () => {
    const keys = english.map(({ key }) => key)
    expect(Object.keys(WHERE).filter((key) => !keys.includes(key))).toEqual([])
    expect(Object.keys(NOTES).filter((key) => !keys.includes(key))).toEqual([])
  })

  it('tell a translator to keep each placeholder, and what it holds', () => {
    for (const { key, english: text, notes } of rows) {
      for (const name of placeholdersOf(text)) {
        expect(notes, key).toContain(`{${name}}`)
        expect(notes, key).not.toContain('filled in by the page')
      }
    }
  })

  it('mark what is drawn into the graphic: nothing of the table today, and a drawn key only a message', () => {
    expect(rows.filter(({ drawn }) => drawn)).toEqual([])
    const keys = english.map(({ key }) => key)
    for (const prefix of DRAWN_KEYS) expect(keys.some((key) => key === prefix || key.startsWith(`${prefix}.`)), prefix).toBe(true)
  })
})
