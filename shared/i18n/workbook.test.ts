/**
 * An Excel workbook written by hand (UVT-4): a well-formed zip whose parts
 * name every sheet, each sheet's cells written as inline strings, escaped,
 * the header bold and frozen. Read back here by a stored-zip walk of the
 * test's own; the register's reader of returned workbooks comes with the
 * merge.
 */

import type { Buffer } from 'node:buffer'
import { crc32 } from 'node:zlib'
import { describe, expect, it } from 'vitest'

import { MAX_CELL, workbook } from './workbook'

/**
 * Each stored entry of a zip, by name, its CRC checked against its bytes; and
 * the central directory walked, each record naming the same file at the same
 * local header's offset, ending where the end record begins.
 */
function entries(bytes: Buffer): Map<string, string> {
  const found = new Map<string, string>()
  const offsets: [string, number][] = []
  let offset = 0
  while (bytes.readUInt32LE(offset) === 0x04034b50) {
    expect(bytes.readUInt16LE(offset + 8), 'stored').toBe(0)
    const crc = bytes.readUInt32LE(offset + 14)
    const size = bytes.readUInt32LE(offset + 18)
    const nameLength = bytes.readUInt16LE(offset + 26)
    const extraLength = bytes.readUInt16LE(offset + 28)
    const name = bytes.toString('utf8', offset + 30, offset + 30 + nameLength)
    const start = offset + 30 + nameLength + extraLength
    const data = bytes.subarray(start, start + size)
    expect(crc32(data), name).toBe(crc)
    found.set(name, data.toString('utf8'))
    offsets.push([name, offset])
    offset = start + size
  }
  const end = bytes.length - 22
  expect(bytes.readUInt32LE(end), 'end of central directory').toBe(0x06054b50)
  expect(bytes.readUInt16LE(end + 8), 'entries on this disk').toBe(found.size)
  expect(bytes.readUInt16LE(end + 10), 'entries in the directory').toBe(found.size)
  expect(bytes.readUInt32LE(end + 16), 'directory offset').toBe(offset)
  let record = offset
  for (const [name, local] of offsets) {
    expect(bytes.readUInt32LE(record), `directory record for ${name}`).toBe(0x02014b50)
    const nameLength = bytes.readUInt16LE(record + 28)
    const extraLength = bytes.readUInt16LE(record + 30)
    const commentLength = bytes.readUInt16LE(record + 32)
    expect(bytes.toString('utf8', record + 46, record + 46 + nameLength)).toBe(name)
    expect(bytes.readUInt32LE(record + 42), `${name}'s local header`).toBe(local)
    expect(bytes.readUInt32LE(record + 16), `${name}'s CRC`).toBe(bytes.readUInt32LE(local + 14))
    record += 46 + nameLength + extraLength + commentLength
  }
  expect(record, 'the directory ends where the end record begins').toBe(end)
  expect(bytes.readUInt32LE(end + 12), 'directory size').toBe(end - offset)
  return found
}

const book = workbook([
  {
    name: 'Strings & notes',
    rows: [
      ['key', 'English', 'Chinese (Simplified)'],
      ['app.skipLink', 'Skip to <main> content & "more"', '跳到主要内容'],
    ],
    widths: [34, 60, 50],
    header: true,
  },
  { name: 'Instructions', rows: [['How to fill this sheet'], ['']], widths: [120], header: false },
])
const parts = entries(book)

describe('a workbook', () => {
  it('is a zip of the parts Excel needs, one worksheet per sheet', () => {
    expect([...parts.keys()]).toEqual([
      '[Content_Types].xml',
      '_rels/.rels',
      'xl/workbook.xml',
      'xl/_rels/workbook.xml.rels',
      'xl/styles.xml',
      'xl/worksheets/sheet1.xml',
      'xl/worksheets/sheet2.xml',
    ])
    expect(parts.get('[Content_Types].xml')).toContain('/xl/worksheets/sheet2.xml')
    expect(parts.get('xl/_rels/workbook.xml.rels')).toContain('Id="rId3"')
  })

  it('names each sheet, escaped, in order', () => {
    expect(parts.get('xl/workbook.xml')).toContain(
      '<sheet name="Strings &amp; notes" sheetId="1" r:id="rId1"/><sheet name="Instructions" sheetId="2" r:id="rId2"/>',
    )
  })

  it('writes every cell as an inline string, escaped, spaces kept, Chinese as UTF-8', () => {
    const sheet = parts.get('xl/worksheets/sheet1.xml')!
    expect(sheet).toContain(
      '<c r="B2" t="inlineStr" s="2"><is><t xml:space="preserve">Skip to &lt;main&gt; content &amp; &quot;more&quot;</t></is></c>',
    )
    expect(sheet).toContain('<t xml:space="preserve">跳到主要内容</t>')
    expect(parts.get('xl/worksheets/sheet2.xml')).toContain('<c r="A2" t="inlineStr" s="2"><is><t xml:space="preserve"></t></is></c>')
  })

  it('makes a header row bold and frozen, and only on a sheet that has one', () => {
    const strings = parts.get('xl/worksheets/sheet1.xml')!
    const instructions = parts.get('xl/worksheets/sheet2.xml')!
    expect(strings).toContain('<c r="A1" t="inlineStr" s="1">')
    const styles = parts.get('xl/styles.xml')!
    const fonts = [...styles.matchAll(/<font>(.*?)<\/font>/g)].map((match) => match[1])
    const cellXfs = /<cellXfs [^>]*>(.*?)<\/cellXfs>/.exec(styles)?.[1] ?? ''
    const cellFormats = [...cellXfs.matchAll(/<xf [^>]*fontId="(\d+)"/g)].map((match) => Number(match[1]))
    expect(fonts[cellFormats[1]!], 'the header’s font').toContain('<b/>')
    expect(fonts[cellFormats[2]!], 'a body cell’s font').not.toContain('<b/>')
    expect(strings).toContain('state="frozen"')
    expect(instructions).toContain('<c r="A1" t="inlineStr" s="2">')
    expect(instructions).not.toContain('<pane')
  })

  it('sets each column’s width', () => {
    expect(parts.get('xl/worksheets/sheet1.xml')).toContain(
      '<cols><col min="1" max="1" width="34" customWidth="1"/><col min="2" max="2" width="60" customWidth="1"/><col min="3" max="3" width="50" customWidth="1"/></cols>',
    )
  })

  it('protects no sheet without open columns, and locks every cell of one by Excel’s default', () => {
    expect(parts.get('xl/worksheets/sheet1.xml')).not.toContain('sheetProtection')
    const styles = parts.get('xl/styles.xml')!
    const cellXfs = /<cellXfs count="(\d+)">(.*?)<\/cellXfs>/.exec(styles)
    const formats = [...(cellXfs?.[2] ?? '').matchAll(/<xf [^>]*?(?:\/>|>.*?<\/xf>)/g)].map((match) => match[0])
    expect(Number(cellXfs?.[1])).toBe(formats.length)
    expect(formats.slice(0, 3).join('')).not.toContain('<protection')
    expect(formats[3]).toContain('applyProtection="1"')
    expect(formats[3]).toContain('<protection locked="0"/>')
    expect(formats[3]).toContain('numFmtId="49"')
    expect(formats[3]).toContain('applyNumberFormat="1"')
    expect(formats[3]).toContain('wrapText="1"')
  })

  it('protects a sheet with open columns, after its data, leaving only those columns’ body cells unlocked', () => {
    const rows = [
      ['key', 'English', 'answer', 'comments'],
      ['a', 'A', '', ''],
      ['b', 'B', 'x', 'y'],
    ]
    const sheet = entries(workbook([{ name: 'Open', rows, widths: [10, 10, 10, 10], header: true, open: [2, 3] }])).get('xl/worksheets/sheet1.xml')!
    expect(sheet).toMatch(/<\/sheetData><sheetProtection sheet="1" objects="1" scenarios="1" formatColumns="0" formatRows="0"\/><\/worksheet>$/)
    const styles = [...sheet.matchAll(/<c r="([A-Z]+\d+)" t="inlineStr" s="(\d)">/g)].map(([, cell, style]) => `${cell}:${style}`)
    expect(styles).toEqual(['A1:1', 'B1:1', 'C1:1', 'D1:1', 'A2:2', 'B2:2', 'C2:3', 'D2:3', 'A3:2', 'B3:2', 'C3:3', 'D3:3'])
  })

  /** A cell's text as an XML reader and then Excel give it back: line ends normalised, entities decoded, then `_xHHHH_` escapes, left to right. */
  const decoded = (xmlText: string): string =>
    xmlText
      .replace(/\r\n?/g, '\n')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&amp;/g, '&')
      .replace(/_x([0-9A-Fa-f]{4})_/g, (_match, code: string) => String.fromCharCode(parseInt(code, 16)))

  it('writes text that reads back as written: characters XML forbids or a reader would change, and what only looks like an escape', () => {
    const texts = [
      'Line\fbreak\u0000\u001F\uFFFE, tab\tand\nnew line',
      'a\rb\r\nc',
      '_x0041_ and _x12_ as written',
      '_x0041\f',
      '_X0041_ & <b> "q"',
    ]
    const sheet = entries(workbook([{ name: 'Odd', rows: texts.map((text) => [text]), widths: [10], header: false }])).get('xl/worksheets/sheet1.xml')!
    const cells = [...sheet.matchAll(/<t xml:space="preserve">(.*?)<\/t>/gs)].map((match) => match[1]!)
    expect(cells.map(decoded)).toEqual(texts)
    expect(cells[1]).toBe('a_x000D_b_x000D_\nc')
    const allowed = (code: number) => code === 0x09 || code === 0x0a || (code >= 0x20 && code !== 0xfffe && code !== 0xffff)
    expect([...sheet].every((character) => allowed(character.charCodeAt(0)))).toBe(true)
  })

  it('refuses text that is not well-formed UTF-16, and writes a surrogate pair whole', () => {
    const one = (text: string) => workbook([{ name: 'S', rows: [[text]], widths: [10], header: false }])
    expect(() => one('a\uD800b')).toThrow(/not well-formed UTF-16/)
    expect(() => one('a\uDC00b')).toThrow(/not well-formed UTF-16/)
    expect(() => one('\uDC00\uD800')).toThrow(/not well-formed UTF-16/)
    expect(entries(one('a\uD83D\uDE00b')).get('xl/worksheets/sheet1.xml')).toContain('<t xml:space="preserve">a😀b</t>')
  })

  it('keeps a cell of 32,767 characters, Excel’s most, and refuses one longer, which Excel would cut', () => {
    const one = (text: string) => () => workbook([{ name: 'S', rows: [['key', text]], widths: [10], header: false }])
    expect(MAX_CELL).toBe(32_767)
    expect(one('x'.repeat(32_767))).not.toThrow()
    expect(one('x'.repeat(32_768))).toThrow(/is 32768 characters, more than the 32767 Excel keeps/)
  })

  it('refuses a sheet name Excel would: too long, empty, a forbidden character, an apostrophe at an end, History, or another sheet’s', () => {
    const named = (...names: string[]) => () => workbook(names.map((name) => ({ name, rows: [['x']], widths: [10], header: false })))
    expect(named('zh-Hans-CN-u-ca-chinese-nu-hanidec')).toThrow(/"zh-Hans-CN-u-ca-chinese-nu-hanidec" is 34 characters, not 1 to 31/)
    expect(named('x'.repeat(31))).not.toThrow()
    expect(named('')).toThrow(/is 0 characters/)
    for (const bad of ['a/b', 'a\\b', 'a?b', 'a*b', 'a:b', 'a[b', 'a]b']) expect(named(bad)).toThrow(/holds one of/)
    expect(named("'a")).toThrow(/apostrophe/)
    expect(named('A\u0000B')).toThrow(/a control character, or half of one/)
    expect(named('A\uD800B')).toThrow(/a control character, or half of one/)
    expect(named('history')).toThrow(/Excel keeps for itself/)
    expect(named('zh-Hans', 'ZH-HANS')).toThrow(/"ZH-HANS" is another sheet’s/)
  })

  it('names a column past Z as Excel does', () => {
    const wide = entries(workbook([{ name: 'Wide', rows: [Array.from({ length: 28 }, (_, i) => `c${i}`)], widths: [], header: false }]))
    const sheet = wide.get('xl/worksheets/sheet1.xml')!
    expect(sheet).toContain('<c r="Z1"')
    expect(sheet).toContain('<c r="AA1"')
    expect(sheet).toContain('<c r="AB1"')
  })
})
