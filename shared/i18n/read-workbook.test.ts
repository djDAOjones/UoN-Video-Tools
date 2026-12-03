/**
 * A returned workbook read back (UVT-4): the house writer's own stored zip,
 * and one shaped as Excel saves it, deflated, its text in shared strings with
 * rich and phonetic runs, its cells sparse; and each zip it refuses.
 */

import { Buffer } from 'node:buffer'
import { crc32, deflateRawSync } from 'node:zlib'
import { describe, expect, it } from 'vitest'

import { cellAddress, MAX_BYTES, MAX_CELLS, MAX_ROWS, readWorkbook, unzip, WorkbookError, xmlText } from './read-workbook'
import { workbook } from './workbook'

interface Entry {
  readonly name: string
  readonly data: Buffer
  /** 0 stored, 8 deflated, or another method to be refused. */
  readonly method?: number
  readonly flags?: number
  /** A CRC to write in place of the right one. */
  readonly crc?: number
  /** An unpacked size to write in place of the right one. */
  readonly size?: number
  /** Extra fields for the directory record. */
  readonly extra?: Buffer
}

/** A zip of these entries as a spreadsheet program writes one, deflated unless an entry says otherwise. */
function zipOf(entries: readonly Entry[]): Buffer {
  const locals: Buffer[] = []
  const central: Buffer[] = []
  let offset = 0
  for (const { name, data, method = 8, flags = 0, crc = crc32(data), size = data.length, extra = Buffer.alloc(0) } of entries) {
    const packed = method === 8 ? deflateRawSync(data) : data
    const nameBytes = Buffer.from(name, 'utf8')
    const local = Buffer.alloc(30)
    local.writeUInt32LE(0x04034b50, 0)
    local.writeUInt16LE(20, 4)
    local.writeUInt16LE(flags, 6)
    local.writeUInt16LE(method, 8)
    local.writeUInt32LE(crc, 14)
    local.writeUInt32LE(packed.length, 18)
    local.writeUInt32LE(size, 22)
    local.writeUInt16LE(nameBytes.length, 26)
    locals.push(local, nameBytes, packed)
    const record = Buffer.alloc(46)
    record.writeUInt32LE(0x02014b50, 0)
    record.writeUInt16LE(20, 4)
    record.writeUInt16LE(20, 6)
    record.writeUInt16LE(flags, 8)
    record.writeUInt16LE(method, 10)
    record.writeUInt32LE(crc, 16)
    record.writeUInt32LE(packed.length, 20)
    record.writeUInt32LE(size, 24)
    record.writeUInt16LE(nameBytes.length, 28)
    record.writeUInt16LE(extra.length, 30)
    record.writeUInt32LE(offset, 42)
    central.push(record, nameBytes, extra)
    offset += local.length + nameBytes.length + packed.length
  }
  const directory = Buffer.concat(central)
  const end = Buffer.alloc(22)
  end.writeUInt32LE(0x06054b50, 0)
  end.writeUInt16LE(entries.length, 8)
  end.writeUInt16LE(entries.length, 10)
  end.writeUInt32LE(directory.length, 12)
  end.writeUInt32LE(offset, 16)
  return Buffer.concat([...locals, directory, end])
}

const text = (name: string, xml: string): Entry => ({ name, data: Buffer.from(xml, 'utf8') })

/** A workbook as Excel saves one: deflated, shared strings, a sheet found through the relationships, cells sparse. */
const excel = zipOf([
  text('[Content_Types].xml', '<Types/>'),
  text(
    'xl/workbook.xml',
    '<workbook xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Instructions" sheetId="2" r:id="rId7"/><sheet name="zh-Hans" sheetId="1" r:id="rId3"/></sheets></workbook>',
  ),
  text(
    'xl/_rels/workbook.xml.rels',
    '<Relationships><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId7" Type="worksheet" Target="/xl/worksheets/sheet9.xml"/><Relationship Id="rId9" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/sharedStrings" Target="sharedStrings.xml"/><Relationship Id="rId10" Type="hyperlink" Target="https://example.org/" TargetMode="External"/></Relationships>',
  ),
  text(
    'xl/sharedStrings.xml',
    '<sst count="5" uniqueCount="5"><si><t>key</t></si><si><t>your translation</t></si><si><r><rPr><b/></rPr><t>保留 </t></r><r><t xml:space="preserve">{duration} 中的 {kept}</t></r></si><si><t>语言</t><rPh sb="0" eb="2"><t>yǔyán</t></rPh></si><si><t>a &amp; b &lt;c&gt; line_x000D_two</t></si></sst>',
  ),
  text(
    'xl/worksheets/sheet1.xml',
    '<worksheet><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="C1" t="s"><v>1</v></c></row><row r="3"><c r="A3" t="inlineStr"><is><t>finisher:trim.keeping</t></is></c><c r="C3" t="s"><v>2</v></c></row><row r="4"><c r="C4" t="s"><v>3</v></c><c r="AA4" t="s"><v>4</v></c><c r="AB4"><v>42</v></c><c r="AC4" t="str"><v>made</v></c><c r="AD4"/></row></sheetData></worksheet>',
  ),
  text('xl/worksheets/sheet9.xml', '<worksheet><sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>How to fill</t></is></c></row></sheetData></worksheet>'),
])

/** A one-sheet workbook, sheet `S`, of these rows, with these shared strings, its sheet's XML after `declaration`. */
function book(sheet: string, declaration = '', strings = ''): Buffer {
  return zipOf([
    text('xl/workbook.xml', '<workbook><sheets><sheet name="S" r:id="rId1"/></sheets></workbook>'),
    text('xl/_rels/workbook.xml.rels', '<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="sharedStrings" Target="sharedStrings.xml"/></Relationships>'),
    ...(strings === '' ? [] : [text('xl/sharedStrings.xml', strings)]),
    text('xl/worksheets/sheet1.xml', `${declaration}<worksheet><sheetData>${sheet}</sheetData></worksheet>`),
  ])
}

describe('readWorkbook', () => {
  it('reads the house writer’s own stored workbook back, cell for cell', () => {
    const rows = [
      ['key', 'English now', 'your translation'],
      ['finisher:title', 'A & <b> "c"', '标题\n第二行'],
      ['finisher:odd', 'Line\fbreak, _x0041_ as written, \uFFFF', 'a\rb\r\nc _x0041\f'],
    ]
    const sheets = readWorkbook(workbook([{ name: 'zh-Hans', rows, widths: [10, 10, 10], header: true }, { name: 'Instructions', rows: [['x']], widths: [10], header: false }]))
    expect(sheets.map(({ name }) => name)).toEqual(['zh-Hans', 'Instructions'])
    expect(sheets[0]?.rows).toEqual(rows)
  })

  it('reads a workbook as Excel saves it: deflated, shared strings, rich runs, phonetic runs left out, cells by address', () => {
    const [instructions, sheet] = readWorkbook(excel)
    expect(instructions).toEqual({ name: 'Instructions', rows: [['How to fill']], untyped: [] })
    expect(sheet?.name).toBe('zh-Hans')
    expect(sheet?.rows[0]).toEqual(['key', '', 'your translation'])
    expect(sheet?.rows[1]).toEqual([])
    expect(sheet?.rows[2]).toEqual(['finisher:trim.keeping', '', '保留 {duration} 中的 {kept}'])
    const fourth = sheet?.rows[3] ?? []
    expect(fourth[2]).toBe('语言')
    expect(fourth[26]).toBe('a & b <c> line\rtwo')
    expect(fourth.slice(27)).toEqual(['42', 'made', ''])
    expect(sheet?.untyped).toEqual([{ row: 4, column: 27, why: 'is a number' }])
  })

  it('lists each cell that is not typed text, its cached text read, so a merge can refuse it: a formula, an error, a number, TRUE or a date', () => {
    const cells =
      '<row r="2"><c r="A2" t="str"><f>IFERROR(GOOGLETRANSLATE(C2,"en","ms"),"Bahasa")</f><v>Bahasa</v></c><c r="B2" t="e"><f>1/0</f><v>#DIV/0!</v></c><c r="C2" t="str"><f>H2</f></c><c r="D2" t="inlineStr"><is><t>typed</t></is></c>' +
      '<c r="E2"><v>0.5</v></c><c r="F2" t="b"><v>1</v></c><c r="G2" t="d"><v>2026-12-05</v></c><c r="H2" s="3"/><c r="I2" t="s"><v>0</v></c></row>'
    const [sheet] = readWorkbook(book(cells, '', '<sst><si><t>shared</t></si></sst>'))
    expect(sheet?.rows[1]).toEqual(['Bahasa', '#DIV/0!', '', 'typed', '0.5', '1', '2026-12-05', '', 'shared'])
    expect(sheet?.untyped).toEqual([
      { row: 2, column: 0, why: 'is a formula' },
      { row: 2, column: 1, why: 'shows the error #DIV/0!' },
      { row: 2, column: 2, why: 'is a formula' },
      { row: 2, column: 4, why: 'is a number' },
      { row: 2, column: 5, why: 'is TRUE or FALSE' },
      { row: 2, column: 6, why: 'is a date' },
    ])
  })

  it('lists every cell an array formula covers, though only the first holds the formula', () => {
    const cells =
      '<row r="2"><c r="B2" t="str"><f t="array" ref="B2:C3">GOOGLETRANSLATE(A2:A3,"en","ms")</f><v>Satu</v></c><c r="C2" t="str"><v>Satu lagi</v></c><c r="D2" t="inlineStr"><is><t>typed</t></is></c></row>' +
      '<row r="3"><c r="B3" t="str"><v>Dua</v></c><c r="C3" t="str"><v>Dua lagi</v></c><c r="D3" t="inlineStr"><is><t>typed</t></is></c></row>' +
      '<row r="4"><c r="B4" t="inlineStr"><is><t>Tiga</t></is></c></row>'
    const [sheet] = readWorkbook(book(cells))
    expect(sheet?.rows.slice(1)).toEqual([
      ['', 'Satu', 'Satu lagi', 'typed'],
      ['', 'Dua', 'Dua lagi', 'typed'],
      ['', 'Tiga'],
    ])
    expect(sheet?.untyped).toEqual([
      { row: 2, column: 1, why: 'is a formula' },
      { row: 2, column: 2, why: 'is a formula' },
      { row: 3, column: 1, why: 'is a formula' },
      { row: 3, column: 2, why: 'is a formula' },
    ])
    expect(() => readWorkbook(book('<row r="2"><c r="B2" t="str"><f t="array" ref="B2:?">x</f><v>1</v></c></row>'))).toThrow(WorkbookError)
    expect(() => readWorkbook(book('<row r="2"><c r="B2" t="str"><f t="array" ref="B2:B3:B4">x</f><v>1</v></c></row>'))).toThrow(/has more than two ends/)
    expect(() => readWorkbook(book('<row r="2"><c r="B2" t="str"><f t="array" ref="B4:B2">x</f><v>1</v></c></row>'))).toThrow(/runs backwards/)
  })

  it('lists a shared formula’s cells by their own <f>, never a typed cell inside its rectangle', () => {
    const cells =
      '<row r="2"><c r="I2" t="str"><f t="shared" ref="I2:I4" si="0">GOOGLETRANSLATE(F2)</f><v>Satu</v></c></row>' +
      '<row r="3"><c r="I3" t="inlineStr"><is><t>Tajuk</t></is></c></row>' +
      '<row r="4"><c r="I4" t="str"><f t="shared" si="0"/><v>Tiga</v></c></row>'
    expect(readWorkbook(book(cells))[0]?.untyped).toEqual([
      { row: 2, column: 8, why: 'is a formula' },
      { row: 4, column: 8, why: 'is a formula' },
    ])
  })

  it('lists a cell an array formula covers though the XML leaves it out, in the rows the sheet has, never past them', () => {
    const cells =
      '<row r="1"><c r="A1" t="inlineStr"><is><t>key</t></is></c></row>' +
      '<row r="2"><c r="A2" t="inlineStr"><is><t>finisher:title</t></is></c><c r="I2" t="str"><f t="array" ref="I2:I900">GOOGLETRANSLATE(F2:F900)</f><v>Tajuk</v></c></row>' +
      '<row r="3"><c r="A3" t="inlineStr"><is><t>finisher:sub</t></is></c><c r="J3" t="inlineStr"><is><t>note</t></is></c></row>'
    const [sheet] = readWorkbook(book(cells))
    expect(sheet?.rows[2]).toEqual(['finisher:sub', '', '', '', '', '', '', '', '', 'note'])
    expect(sheet?.untyped).toEqual([
      { row: 2, column: 8, why: 'is a formula' },
      { row: 3, column: 8, why: 'is a formula' },
    ])
  })

  it('reads a workbook whose SpreadsheetML elements carry a namespace prefix, its parts found through the package’s relationships', () => {
    const prefixed = zipOf([
      text('_rels/.rels', '<Relationships><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="book/main.xml"/></Relationships>'),
      text('book/main.xml', '<x:workbook xmlns:x="m" xmlns:r="r"><x:sheets><x:sheet name="ms-MY" sheetId="1" r:id="rId1"/></x:sheets></x:workbook>'),
      text('book/_rels/main.xml.rels', '<Relationships><Relationship Id="rId1" Type="worksheet" Target="sheets/one.xml"/><Relationship Id="rId2" Type="sharedStrings" Target="../strings.xml"/></Relationships>'),
      text('strings.xml', '<x:sst><x:si><x:t>key</x:t></x:si><x:si><x:r><x:t xml:space="preserve">Ba</x:t></x:r><x:r><x:t>hasa</x:t></x:r></x:si></x:sst>'),
      text('book/sheets/one.xml', '<x:worksheet><x:sheetData><x:row r="1"><x:c r="A1" t="s"><x:v>0</x:v></x:c><x:c r="B1" t="s"><x:v>1</x:v></x:c></x:row></x:sheetData></x:worksheet>'),
    ])
    expect(readWorkbook(prefixed)).toEqual([{ name: 'ms-MY', rows: [['key', 'Bahasa']], untyped: [] }])
  })

  it('places a row without a number by its first cell, and refuses a row or cell given twice or out of order, and a cell outside its row', () => {
    expect(readWorkbook(book('<row r="1"><c r="A1"><v>1</v></c></row><row><c r="A4"><v>4</v></c></row><row><c><v>5</v></c></row>'))[0]?.rows).toEqual([['1'], [], [], ['4'], ['5']])
    expect(() => readWorkbook(book('<row r="2"/><row r="2"/>'))).toThrow(/row 2 comes after row 2/)
    expect(() => readWorkbook(book('<row r="3"/><row r="2"/>'))).toThrow(/row 2 comes after row 3/)
    expect(() => readWorkbook(book('<row r="2"><c r="A3"><v>1</v></c></row>'))).toThrow(/the cell A3 is in row 2/)
    expect(() => readWorkbook(book('<row r="1"><c r="B1"><v>1</v></c><c r="B1"><v>2</v></c></row>'))).toThrow(/the cell B1 comes twice, or out of order/)
    expect(() => readWorkbook(book('<row r="1"><c r="C1"><v>1</v></c><c r="A1"><v>2</v></c></row>'))).toThrow(/the cell A1 comes twice/)
  })

  it('refuses a part that is not UTF-8, or says it is in another encoding', () => {
    const bad = zipOf([
      text('xl/workbook.xml', '<workbook><sheets><sheet name="S" r:id="rId1"/></sheets></workbook>'),
      text('xl/_rels/workbook.xml.rels', '<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/></Relationships>'),
      { name: 'xl/worksheets/sheet1.xml', data: Buffer.from([...Buffer.from('<worksheet><sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>'), 0xff, ...Buffer.from('</t></is></c></row></sheetData></worksheet>')]) },
    ])
    expect(() => readWorkbook(bad)).toThrow(/xl\/worksheets\/sheet1.xml is not UTF-8/)
    expect(() => readWorkbook(book('<row r="1"/>', '<?xml version="1.0" encoding="UTF-16"?>'))).toThrow(/is in UTF-16, not UTF-8/)
  })

  it('refuses a sheet whose gaps would make more cells than the most it reads', () => {
    expect(() => readWorkbook(book(`<row r="1"/><row r="${MAX_CELLS + 1}"/>`))).toThrow(/more than 1000000 cells/)
    const wide = Array.from({ length: 70 }, (_, row) => `<row r="${row + 1}"><c r="XFD${row + 1}"><v>1</v></c></row>`).join('')
    expect(() => readWorkbook(book(wide))).toThrow(/more than 1000000 cells/)
  })

  it('reads an element written empty as empty, never as opening the next: <si/>, <t/>, <v/>, <is/>', () => {
    const strings = '<sst><si/><si><t xml:space="preserve"/></si><si><t>two</t></si><si><r><t/></r><r><t>three</t></r></si></sst>'
    const cells = '<row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c><c r="C1" t="s"><v>2</v></c><c r="D1" t="s"><v>3</v></c><c r="E1"><v/></c><c r="F1" t="inlineStr"><is/></c><c r="G1" t="inlineStr"><is><t>seven</t></is></c></row>'
    expect(readWorkbook(book(cells, '', strings))[0]?.rows).toEqual([['', '', 'two', 'three', '', '', 'seven']])
  })

  it('refuses a cell placed past Excel’s last column or row, and a character reference past Unicode', () => {
    expect(readWorkbook(book('<row r="1"><c r="XFD1"><v>1</v></c></row>'))[0]?.rows[0]?.length).toBe(16_384)
    expect(() => readWorkbook(book('<row r="1"><c r="XFE1"><v>1</v></c></row>'))).toThrow(/past Excel's last column/)
    expect(() => readWorkbook(book('<row r="1"><c r="ZZZZZZ1"><v>1</v></c></row>'))).toThrow(/no column and row/)
    expect(() => readWorkbook(book(`<row r="${MAX_ROWS + 1}"/>`))).toThrow(/a row numbered 1048577/)
    expect(() => readWorkbook(book('<row r="0"/>'))).toThrow(/a row numbered 0/)
    expect(() => xmlText('&#x110000;')).toThrow(/past Unicode/)
  })

  it('refuses what is not a spreadsheet', () => {
    expect(() => readWorkbook(zipOf([text('a.txt', 'hello')]))).toThrow(/no xl\/workbook.xml/)
    expect(() => readWorkbook(Buffer.from('key,fingerprint\n'))).toThrow(WorkbookError)
  })
})

describe('unzip', () => {
  it('refuses an entry whose CRC or size is wrong, one encrypted, one packed another way, and a zip too large', () => {
    const data = Buffer.from('<x/>')
    expect(() => unzip(zipOf([{ name: 'a', data, crc: 1 }]))).toThrow(/a fails its CRC/)
    expect(() => unzip(zipOf([{ name: 'a', data, size: 3 }]))).toThrow(/a does not unpack to the 3 bytes its record claims/)
    expect(() => unzip(zipOf([{ name: 'a', data, size: 5 }]))).toThrow(/a unpacks to 4 bytes, not 5/)
    expect(() => unzip(zipOf([{ name: 'a', data, size: 3, method: 0 }]))).toThrow(WorkbookError)
    const garbled = zipOf([{ name: 'a', data }])
    garbled[30 + 1] = 0xff
    expect(() => unzip(garbled)).toThrow(WorkbookError)
    expect(() => unzip(zipOf([{ name: 'a', data, flags: 1 }]))).toThrow(/a is encrypted/)
    expect(() => unzip(zipOf([{ name: 'a', data, method: 12 }]))).toThrow(/a is packed by method 12/)
    expect(() => unzip(zipOf([{ name: 'a', data, size: MAX_BYTES + 1, method: 0 }]))).toThrow(/more than/)
  })

  it('refuses a ZIP64 zip whose numbers still fit: a ZIP64 extra field, or a ZIP64 end locator', () => {
    const data = Buffer.from('<x/>')
    const zip64 = Buffer.alloc(20)
    zip64.writeUInt16LE(0x0001, 0)
    zip64.writeUInt16LE(16, 2)
    expect(() => unzip(zipOf([{ name: 'a', data, extra: zip64 }]))).toThrow(/a ZIP64 zip/)
    const plain = zipOf([{ name: 'a', data }])
    const end = plain.length - 22
    const locator = Buffer.alloc(20)
    locator.writeUInt32LE(0x07064b50, 0)
    const located = Buffer.concat([plain.subarray(0, end), locator, plain.subarray(end)])
    expect(() => unzip(located)).toThrow(/a ZIP64 zip/)
    const other = Buffer.alloc(8)
    other.writeUInt16LE(0x5455, 0)
    other.writeUInt16LE(4, 2)
    expect(unzip(zipOf([{ name: 'a', data, extra: other }])).get('a')?.toString()).toBe('<x/>')
  })

  it('refuses a zip naming one entry twice, and bytes with no end of directory', () => {
    const data = Buffer.from('<x/>')
    expect(() => unzip(zipOf([{ name: 'a', data }, { name: 'a', data }]))).toThrow(/a is in the zip twice/)
    expect(() => unzip(Buffer.alloc(100))).toThrow(/no end of central directory/)
  })
})

describe('the XML read', () => {
  it('decodes entities, character references and SpreadsheetML’s escapes', () => {
    expect(xmlText('&lt;&gt;&amp;&quot;&apos; &#35821; &#x8A00; _x000A_')).toBe('<>&"\' 语 言 \n')
    expect(xmlText('a\r\nb\rc&#13;d_x000D_e _x005F_x0041_')).toBe('a\nb\nc\rd\re _x0041_')
  })

  it('reads a column and a row from a cell address', () => {
    expect(cellAddress('A1')).toEqual({ column: 0, row: 1 })
    expect(cellAddress('Z9')).toEqual({ column: 25, row: 9 })
    expect(cellAddress('AA12')).toEqual({ column: 26, row: 12 })
    expect(() => cellAddress('12')).toThrow(/no column and row/)
    expect(() => cellAddress('A0')).toThrow(/not in rows 1 to 1048576/)
  })
})
