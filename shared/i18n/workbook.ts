/**
 * An Excel workbook written by hand (UVT-4): a zip of a few XML parts, stored
 * uncompressed, so a request to the colleagues costs no dependency. Each
 * sheet's cells are inline strings with wrapped text; a header row is bold
 * and frozen; a sheet with open columns is protected, those columns' cells
 * the only ones unlocked.
 *
 * Moved from the Finisher's `scripts/strings-sheet.mjs` at `df64e6a5`
 * (VH-105), each body unchanged but for its types (decisions, 2026-12-03);
 * then, for the change-only request, the plan's third step, given open
 * columns under protection, and its cell text escaped as SpreadsheetML
 * requires. Dev tooling, run in Node; no page imports it.
 */

import { Buffer } from 'node:buffer'
import { crc32 } from 'node:zlib'

/** One worksheet: its tab's name, its rows of cells, each column's width in characters, and whether its first row is a header. */
export interface Sheet {
  readonly name: string
  readonly rows: readonly (readonly string[])[]
  readonly widths: readonly number[]
  readonly header: boolean
  /**
   * The zero-based columns a reader writes in. Given, the sheet is protected,
   * without a password, and every cell is locked but these columns' below the
   * header, which are formatted as text, so what is typed is kept as typed
   * (`001` stays `001`); a locked cell can still be selected and copied.
   * Absent, nothing is protected.
   */
  readonly open?: readonly number[]
}

/** XML text, escaped. */
function xml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

/** A UTF-16 surrogate without its pair: text that cannot be written as UTF-8 without changing. */
const LONE_SURROGATE = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/

/** The most characters a cell holds in Excel: a longer text would be cut. */
export const MAX_CELL = 32_767

/**
 * Cell text as SpreadsheetML holds it, then escaped as XML, so it reads back
 * as written: a character XML forbids (a control character but tab and line
 * feed, and U+FFFE and U+FFFF) written `_xHHHH_`, which Excel reads back as
 * the character, a carriage return among them, since an XML reader turns a
 * bare one into a line feed; and every underscore before an `x` written
 * `_x005F_`, so no escape is read where the text, or the text and an escape
 * beside it, only looks like one.
 */
function cellText(text: string): string {
  if (LONE_SURROGATE.test(text))
    throw new Error(`workbook: a cell's text is not well-formed UTF-16, so it cannot be written unchanged: ${JSON.stringify(text)}`)
  if (text.length > MAX_CELL)
    throw new Error(`workbook: a cell's text is ${text.length} characters, more than the ${MAX_CELL} Excel keeps: ${JSON.stringify(text.slice(0, 40))}…`)
  let out = ''
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i)
    const forbidden = (code < 0x20 && code !== 0x09 && code !== 0x0a) || code === 0xfffe || code === 0xffff
    if (forbidden) out += `_x${code.toString(16).toUpperCase().padStart(4, '0')}_`
    else if (code === 0x5f && (text[i + 1] === 'x' || text[i + 1] === 'X')) out += '_x005F_'
    else out += text[i]
  }
  return xml(out)
}

/** A column letter for a zero-based index. */
function column(index: number): string {
  let name = ''
  for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26)) name = String.fromCharCode(65 + ((n - 1) % 26)) + name
  return name
}

/** One worksheet: inline strings, wrapped text, the header row bold and frozen, any open columns unlocked under protection. */
function worksheet({ rows, widths, header, open }: Sheet): string {
  const cols = widths.map((width, index) => `<col min="${index + 1}" max="${index + 1}" width="${width}" customWidth="1"/>`)
  const body = rows.map((row, r) => {
    const cellsXml = row.map((text, c) => {
      const style = header && r === 0 ? 1 : open?.includes(c) ? 3 : 2
      return `<c r="${column(c)}${r + 1}" t="inlineStr" s="${style}"><is><t xml:space="preserve">${cellText(text)}</t></is></c>`
    })
    return `<row r="${r + 1}">${cellsXml.join('')}</row>`
  })
  // After sheetData, where the schema puts it; columns and rows may still be resized.
  const protection = open ? '<sheetProtection sheet="1" objects="1" scenarios="1" formatColumns="0" formatRows="0"/>' : ''
  const pane = header
    ? '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>'
    : ''
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">${pane}<cols>${cols.join('')}</cols><sheetData>${body.join('')}</sheetData>${protection}</worksheet>`
}

/**
 * What makes a sheet's name one Excel refuses, or `null`: it must be 1 to 31
 * characters, well formed and with no control character, none of
 * `[ ] : * ? / \`, neither beginning nor ending with an apostrophe, not
 * `History`, and not another sheet's, in any case.
 */
function sheetNameProblem(name: string, others: readonly string[]): string | null {
  if (name.length === 0 || name.length > 31) return `is ${name.length} characters, not 1 to 31`
  if (LONE_SURROGATE.test(name) || [...name].some((character) => character.charCodeAt(0) < 0x20 || character === '\uFFFE' || character === '\uFFFF'))
    return 'holds a character a sheet name cannot: a control character, or half of one'
  if (/[[\]:*?/\\]/.test(name)) return 'holds one of [ ] : * ? / \\'
  if (name.startsWith("'") || name.endsWith("'")) return 'begins or ends with an apostrophe'
  if (name.toLowerCase() === 'history') return 'is History, which Excel keeps for itself'
  if (others.some((other) => other.toLowerCase() === name.toLowerCase())) return 'is another sheet’s'
  return null
}

/** The workbook's parts, zipped: the `.xlsx` file's bytes. Throws on a sheet's name Excel would refuse, or a cell's text it would not keep whole. */
export function workbook(sheets: readonly Sheet[]): Buffer {
  sheets.forEach(({ name }, i) => {
    const problem = sheetNameProblem(name, sheets.slice(0, i).map((sheet) => sheet.name))
    if (problem) throw new Error(`workbook: the sheet name "${name}" ${problem}`)
  })
  const parts: Record<string, string> = {
    '[Content_Types].xml': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`,
    '_rels/.rels': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${sheets.map((s, i) => `<sheet name="${xml(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`,
    'xl/_rels/workbook.xml.rels': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`,
    'xl/styles.xml': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Arial"/></font><font><b/><sz val="11"/><name val="Arial"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="4"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf><xf numFmtId="49" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyAlignment="1" applyProtection="1"><alignment vertical="top" wrapText="1"/><protection locked="0"/></xf></cellXfs></styleSheet>`,
  }
  sheets.forEach((s, i) => { parts[`xl/worksheets/sheet${i + 1}.xml`] = worksheet(s) })
  return zip(parts)
}

/** A zip of stored (uncompressed) entries: local headers, then the central directory. */
function zip(files: Readonly<Record<string, string>>): Buffer {
  const locals: Buffer[] = []
  const central: Buffer[] = []
  let offset = 0
  for (const [name, text] of Object.entries(files)) {
    const data = Buffer.from(text, 'utf8')
    const nameBytes = Buffer.from(name, 'utf8')
    const crc = crc32(data)
    const local = Buffer.alloc(30)
    local.writeUInt32LE(0x04034b50, 0)
    local.writeUInt16LE(20, 4)
    local.writeUInt16LE(0x0800, 6) // UTF-8 names
    local.writeUInt16LE(0, 8) // stored
    local.writeUInt32LE(crc, 14)
    local.writeUInt32LE(data.length, 18)
    local.writeUInt32LE(data.length, 22)
    local.writeUInt16LE(nameBytes.length, 26)
    locals.push(local, nameBytes, data)
    const entry = Buffer.alloc(46)
    entry.writeUInt32LE(0x02014b50, 0)
    entry.writeUInt16LE(20, 4)
    entry.writeUInt16LE(20, 6)
    entry.writeUInt16LE(0x0800, 8)
    entry.writeUInt32LE(crc, 16)
    entry.writeUInt32LE(data.length, 20)
    entry.writeUInt32LE(data.length, 24)
    entry.writeUInt16LE(nameBytes.length, 28)
    entry.writeUInt32LE(offset, 42)
    central.push(entry, nameBytes)
    offset += local.length + nameBytes.length + data.length
  }
  const directory = Buffer.concat(central)
  const end = Buffer.alloc(22)
  end.writeUInt32LE(0x06054b50, 0)
  end.writeUInt16LE(Object.keys(files).length, 8)
  end.writeUInt16LE(Object.keys(files).length, 10)
  end.writeUInt32LE(directory.length, 12)
  end.writeUInt32LE(offset, 16)
  return Buffer.concat([...locals, directory, end])
}
