/**
 * The translator's sheet as CSV (UVT-4): what goes out comes back cell for
 * cell, and what a spreadsheet writes back is read. The round trip is the
 * Finisher's test of VH-105, moved with the code, on cells of its own.
 */

import { describe, expect, it } from 'vitest'

import { parseCsv, toCsv } from './csv'

const HEADINGS = ['key', 'where it shows on the page', 'English', 'notes', 'Chinese (Simplified)', 'Bahasa Malaysia']

describe('a sheet as CSV', () => {
  it('comes back from CSV exactly as it went out, quotes, commas and Chinese included', () => {
    const cells = [
      HEADINGS,
      ['app.skipLink', 'A link at the very top', 'Skip to main content', '', '', ''],
      ['k', 'w', 'He said "no", then left.\r\nNext line', 'n', '中文，带逗号', 'Bahasa'],
    ]
    expect(parseCsv(toCsv(cells))).toEqual(cells)
  })

  it('starts with a byte-order mark and ends each row with CRLF, so Excel opens Chinese correctly', () => {
    const text = toCsv([['a', 'b'], ['c', 'd']])
    expect(text).toBe('\uFEFFa,b\r\nc,d\r\n')
  })

  it('quotes a cell only when it holds a comma, a quote or a line break', () => {
    expect(toCsv([['plain', 'a,b', 'say "hi"', 'one\ntwo', 'one\rtwo']])).toBe(
      '\uFEFFplain,"a,b","say ""hi""","one\ntwo","one\rtwo"\r\n',
    )
  })

  it('reads either line end, no byte-order mark and no final line end, as other spreadsheets write them', () => {
    expect(parseCsv('a,b\nc,d')).toEqual([
      ['a', 'b'],
      ['c', 'd'],
    ])
    expect(parseCsv('a,b\r\nc,"d\r\ne"\r\n')).toEqual([
      ['a', 'b'],
      ['c', 'd\r\ne'],
    ])
  })

  it('keeps an empty cell, an empty last cell and an empty quoted cell', () => {
    expect(parseCsv('a,,c\r\n,"",\r\n')).toEqual([
      ['a', '', 'c'],
      ['', '', ''],
    ])
  })

  it('reads nothing from an empty file', () => {
    expect(parseCsv('')).toEqual([])
    expect(parseCsv('\uFEFF')).toEqual([])
  })
})
