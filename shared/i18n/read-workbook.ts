/**
 * A returned workbook read back (UVT-4): the `.xlsx` a colleague's Excel,
 * Numbers or Google Sheets saved, its entries stored or deflated, its parts
 * found through its relationships, its text in shared or inline strings, its
 * cells placed by their addresses, its elements matched by local name with or
 * without a namespace prefix. No dependency: the zip by its central directory
 * and `node:zlib`, the XML by the few patterns SpreadsheetML uses, read for
 * text only, never run.
 *
 * A cell that is not typed text, one computed by a formula (its own, or an
 * array formula's over a range), an error, a number, a date or TRUE or FALSE,
 * is read as its cached text and also listed in {@link ReadSheet.untyped}, so
 * the merge can refuse it as an answer: a formula such as GOOGLETRANSLATE
 * gives a machine's words, not a review, and a number's text is not what the
 * colleague saw.
 *
 * Bounded and strict: a zip over {@link MAX_BYTES} unpacked, encrypted, split
 * across disks, in ZIP64 or using a method other than stored or deflated is
 * refused, as is an entry whose CRC or size does not match, a part that is
 * not UTF-8, a cell whose address disagrees with its row, a row or cell given
 * twice or out of order, and a sheet past {@link MAX_CELLS} cells. Dev
 * tooling, run in Node; no page imports it.
 */

import { Buffer } from 'node:buffer'
import { TextDecoder } from 'node:util'
import { crc32, inflateRawSync } from 'node:zlib'

/** The most a workbook may unpack to, in bytes: far above any request, far below harm. */
export const MAX_BYTES = 64 * 1024 * 1024

/** Excel's most columns, A to XFD, and most rows: a cell placed past them is refused, not padded to. */
export const MAX_COLUMNS = 16_384
export const MAX_ROWS = 1_048_576

/** The most cells a workbook's sheets may come to, the gaps between sparse cells counted: far above any request's. */
export const MAX_CELLS = 1_000_000

/** A cell that is not typed text, and what it is instead. */
export interface Untyped {
  /** The sheet's row, 1 the first. */
  readonly row: number
  /** The column, 0 for A. */
  readonly column: number
  /** What the cell is, to follow "the cell": `is a formula`, `shows the error #VALUE!`, `is a number`, `is a date`, `is TRUE or FALSE`. */
  readonly why: string
}

/** One sheet's name and its rows of cells, every cell text, a gap an empty string; and its cells that are not typed text. */
export interface ReadSheet {
  readonly name: string
  readonly rows: readonly (readonly string[])[]
  readonly untyped: readonly Untyped[]
}

/** Why a workbook could not be read. */
export class WorkbookError extends Error {}

const fail = (why: string): never => {
  throw new WorkbookError(`workbook: ${why}`)
}

/** A deflated entry unpacked, never past the size its record claims; a fault of zlib's is the workbook's. */
function inflate(name: string, raw: Buffer, unpacked: number): Buffer {
  try {
    return inflateRawSync(raw, { maxOutputLength: Math.max(unpacked, 1) })
  } catch {
    return fail(`${name} does not unpack to the ${unpacked} bytes its record claims`)
  }
}

/** Whether a record's extra fields hold ZIP64's, id 1. */
function hasZip64(extra: Buffer): boolean {
  for (let at = 0; at + 4 <= extra.length; at += 4 + extra.readUInt16LE(at + 2)) if (extra.readUInt16LE(at) === 0x0001) return true
  return false
}

/** Each entry of a zip by name, read by its central directory. */
export function unzip(bytes: Uint8Array): Map<string, Buffer> {
  const zip = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  let end = -1
  for (let at = zip.length - 22; at >= Math.max(0, zip.length - 22 - 0xffff); at -= 1) {
    if (zip.readUInt32LE(at) === 0x06054b50) {
      end = at
      break
    }
  }
  if (end < 0) fail('not a zip: no end of central directory')
  if (zip.readUInt16LE(end + 4) !== 0 || zip.readUInt16LE(end + 6) !== 0) fail('a zip split across disks')
  const count = zip.readUInt16LE(end + 10)
  const size = zip.readUInt32LE(end + 12)
  const start = zip.readUInt32LE(end + 16)
  if (count === 0xffff || size === 0xffffffff || start === 0xffffffff) fail('a ZIP64 zip')
  if (end >= 20 && zip.readUInt32LE(end - 20) === 0x07064b50) fail('a ZIP64 zip')
  if (start + size > end) fail('a central directory past its end')
  const entries = new Map<string, Buffer>()
  let total = 0
  let record = start
  for (let i = 0; i < count; i += 1) {
    if (record + 46 > end || zip.readUInt32LE(record) !== 0x02014b50) fail(`no directory record ${i + 1}`)
    const flags = zip.readUInt16LE(record + 8)
    const method = zip.readUInt16LE(record + 10)
    const crc = zip.readUInt32LE(record + 16)
    const packed = zip.readUInt32LE(record + 20)
    const unpacked = zip.readUInt32LE(record + 24)
    const nameLength = zip.readUInt16LE(record + 28)
    const extraLength = zip.readUInt16LE(record + 30)
    const commentLength = zip.readUInt16LE(record + 32)
    const local = zip.readUInt32LE(record + 42)
    if (record + 46 + nameLength + extraLength + commentLength > end) fail(`directory record ${i + 1} runs past its end`)
    const name = zip.toString('utf8', record + 46, record + 46 + nameLength)
    if (hasZip64(zip.subarray(record + 46 + nameLength, record + 46 + nameLength + extraLength))) fail('a ZIP64 zip')
    record += 46 + nameLength + extraLength + commentLength
    if (flags & 1) fail(`${name} is encrypted`)
    if (method !== 0 && method !== 8) fail(`${name} is packed by method ${method}`)
    total += unpacked
    if (total > MAX_BYTES) fail(`more than ${MAX_BYTES} bytes unpacked`)
    if (local + 30 > start || zip.readUInt32LE(local) !== 0x04034b50) fail(`no local header for ${name}`)
    const from = local + 30 + zip.readUInt16LE(local + 26) + zip.readUInt16LE(local + 28)
    if (from + packed > start) fail(`${name} runs past the directory`)
    const raw = zip.subarray(from, from + packed)
    const data = method === 8 ? inflate(name, raw, unpacked) : raw
    if (data.length !== unpacked) fail(`${name} unpacks to ${data.length} bytes, not ${unpacked}`)
    if (crc32(data) !== crc) fail(`${name} fails its CRC`)
    if (entries.has(name)) fail(`${name} is in the zip twice`)
    entries.set(name, data)
  }
  if (record !== start + size) fail('the central directory is not the size its end says')
  return entries
}

/**
 * XML text decoded as an XML reader and then Excel would: line ends
 * normalised to a line feed, the five entities and numeric references, then
 * SpreadsheetML's `_xHHHH_` escapes, left to right.
 */
export function xmlText(text: string): string {
  return text
    .replace(/\r\n?/g, '\n')
    .replace(/&(?:#(\d+)|#x([0-9a-fA-F]+)|(amp|lt|gt|quot|apos));/g, (match, decimal?: string, hex?: string, name?: string) => {
      const code = decimal !== undefined ? Number(decimal) : hex !== undefined ? parseInt(hex, 16) : undefined
      if (code !== undefined) return code <= 0x10ffff ? String.fromCodePoint(code) : fail(`a character reference past Unicode: ${match}`)
      return { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }[name as 'amp']
    })
    .replace(/_x([0-9a-fA-F]{4})_/g, (_match, code: string) => String.fromCharCode(parseInt(code, 16)))
}

/** An optional namespace prefix: `x:` in `<x:row>`. */
const PREFIX = '(?:[A-Za-z_][\\w.-]*:)?'

/**
 * Every element of a local name, prefixed or not, written empty or with a
 * body: group 1 its attributes, group 2 its body. An element written empty,
 * `<t/>`, is read as empty, never as opening the next.
 */
function elements(name: string, flags = 'g'): RegExp {
  return new RegExp(`<${PREFIX}${name}\\b([^>]*?)(?:\\/>|>([\\s\\S]*?)<\\/${PREFIX}${name}\\s*>)`, flags)
}

const ROW = elements('row')
const CELL = elements('c')
const VALUE = elements('v', '')
const INLINE = elements('is', '')
const FORMULA = new RegExp(`<${PREFIX}f\\b([^>]*?)\\/?>`)
const STRING = elements('si')
const RUN_TEXT = elements('t')
const PHONETIC = elements('rPh')
const SHEET = new RegExp(`<${PREFIX}sheet\\b([^>]*?)\\/?>`, 'g')
const RELATIONSHIP = new RegExp(`<${PREFIX}Relationship\\b([^>]*?)\\/?>`, 'g')

/** An element's attributes by name, a namespace prefix kept: `r:id`. */
function attributes(tag: string): Map<string, string> {
  const found = new Map<string, string>()
  for (const match of tag.matchAll(/([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) found.set(match[1]!, xmlText(match[2] ?? match[3] ?? ''))
  return found
}

/** The text of a string item, `<si>` or `<is>`: its `<t>` runs in order, phonetic runs (`<rPh>`) left out. */
function stringItem(xml: string): string {
  let text = ''
  for (const match of xml.replace(PHONETIC, '').matchAll(RUN_TEXT)) text += xmlText(match[2] ?? '')
  return text
}

/** A cell address's column, zero-based, and row, one-based: `AA12` → 26 and 12. One past XFD or row 1,048,576 is refused. */
export function cellAddress(address: string): { readonly column: number; readonly row: number } {
  const [, letters = '', digits = ''] = /^([A-Z]{1,3})(\d+)$/.exec(address) ?? fail(`no column and row in the cell address "${address}"`)
  let column = 0
  for (const letter of letters) column = column * 26 + (letter.charCodeAt(0) - 64)
  if (column > MAX_COLUMNS) fail(`the cell address "${address}" is past Excel's last column`)
  const row = Number(digits)
  if (row < 1 || row > MAX_ROWS) fail(`the cell address "${address}" is not in rows 1 to ${MAX_ROWS}`)
  return { column: column - 1, row }
}

/** A range's corners, `B2:C5` or one cell `B2`: columns zero-based, rows one-based. */
function rangeOf(ref: string): { readonly left: number; readonly top: number; readonly right: number; readonly bottom: number } {
  const ends = ref.split(':')
  if (ends.length > 2) fail(`the formula range "${ref}" has more than two ends`)
  const [from = '', to = from] = ends
  const start = cellAddress(from.replaceAll('$', ''))
  const end = cellAddress(to.replaceAll('$', ''))
  if (end.column < start.column || end.row < start.row) fail(`the formula range "${ref}" runs backwards`)
  return { left: start.column, top: start.row, right: end.column, bottom: end.row }
}

/** What a cell is when it is not typed text, or `null` when it is: by its formula, the range of an array formula over it, or its type. */
function untypedWhy(type: string, text: string, value: string | undefined, formula: boolean): string | null {
  if (type === 'e') return `shows the error ${text}`
  if (formula) return 'is a formula'
  if (value === undefined) return null
  if (type === 'n') return 'is a number'
  if (type === 'b') return 'is TRUE or FALSE'
  if (type === 'd') return 'is a date'
  return null
}

/**
 * One worksheet's rows, each cell's text at its column, shared strings
 * resolved, and the cells that are not typed text. Rows and cells must come in
 * order, each once, a cell's address in its own row; `budget` counts the
 * cells made, gaps included, and is spent across a workbook's sheets.
 */
function sheetRows(xml: string, shared: readonly string[], budget: { cells: number }): { rows: string[][]; untyped: Untyped[] } {
  const rows: string[][] = []
  const untyped: Untyped[] = []
  /**
   * The ranges an array formula or a data table covers: a cell in one was
   * computed, though only the first holds the formula. A shared formula's
   * range is not one: each of its cells holds its own `<f>`, and a typed cell
   * may sit inside its rectangle.
   */
  const ranges: ReturnType<typeof rangeOf>[] = []
  const spend = (cells: number): void => {
    budget.cells -= cells
    if (budget.cells < 0) fail(`more than ${MAX_CELLS} cells, gaps included`)
  }
  let last = 0
  for (const rowMatch of xml.matchAll(ROW)) {
    const cellMatches = [...(rowMatch[2] ?? '').matchAll(CELL)]
    const stated = attributes(rowMatch[1] ?? '').get('r')
    const firstAddress = attributes(cellMatches[0]?.[1] ?? '').get('r')
    const number = stated !== undefined ? Number(stated) : firstAddress !== undefined ? cellAddress(firstAddress).row : last + 1
    if (!Number.isInteger(number) || number < 1 || number > MAX_ROWS) fail(`a row numbered ${stated ?? number}, not 1 to ${MAX_ROWS}`)
    if (number <= last) fail(`row ${number} comes after row ${last}: given twice, or out of order`)
    spend(number - last)
    while (rows.length < number - 1) rows.push([])
    last = number
    const cells: string[] = []
    for (const cellMatch of cellMatches) {
      const cell = attributes(cellMatch[1] ?? '')
      const address = cell.get('r')
      const placed = address === undefined ? { column: cells.length, row: number } : cellAddress(address)
      if (placed.row !== number) fail(`the cell ${address ?? ''} is in row ${number}`)
      if (placed.column < cells.length) fail(`the cell ${address ?? `${placed.column + 1} of row ${number}`} comes twice, or out of order`)
      spend(placed.column - cells.length + 1)
      const body = cellMatch[2] ?? ''
      const value = VALUE.exec(body)?.[2]
      const type = cell.get('t') ?? 'n'
      let text = ''
      if (type === 's') {
        const index = Number(value)
        if (!Number.isInteger(index) || index < 0 || index >= shared.length) fail(`a shared string ${String(value)} the workbook does not hold`)
        text = shared[index]!
      } else if (type === 'inlineStr') text = stringItem(INLINE.exec(body)?.[2] ?? '')
      else text = value === undefined ? '' : xmlText(value)
      const formula = FORMULA.exec(body)
      const shape = formula === null ? undefined : attributes(formula[1] ?? '')
      const ref = shape?.get('ref')
      if (ref !== undefined && (shape?.get('t') === 'array' || shape?.get('t') === 'dataTable')) ranges.push(rangeOf(ref))
      const covered = ranges.some(({ left, top, right, bottom }) => placed.column >= left && placed.column <= right && number >= top && number <= bottom)
      const why = untypedWhy(type, text, value, formula !== null || covered)
      if (why !== null) untyped.push({ row: number, column: placed.column, why })
      while (cells.length < placed.column) cells.push('')
      cells.push(text)
    }
    rows.push(cells)
  }
  // A range's cells left out of the XML are computed too: an uncached array
  // formula's answer is still no typed answer. Only rows the sheet has are
  // looked at; each cell added counts against the budget.
  const listed = new Set(untyped.map(({ row, column }) => `${row}:${column}`))
  for (const { left, top, right, bottom } of ranges) {
    for (let row = top; row <= Math.min(bottom, rows.length); row += 1) {
      for (let column = left; column <= right; column += 1) {
        if (listed.has(`${row}:${column}`)) continue
        spend(1)
        listed.add(`${row}:${column}`)
        untyped.push({ row, column, why: 'is a formula' })
      }
    }
  }
  untyped.sort((a, b) => a.row - b.row || a.column - b.column)
  return { rows, untyped }
}

/** The folder a part sits in: `xl` for `xl/workbook.xml`. */
const folderOf = (path: string): string => path.split('/').slice(0, -1).join('/')

/** A part's path from a relationship's target, relative to the folder of the part whose relationships name it. */
function partPath(folder: string, target: string): string {
  const parts = target.startsWith('/') ? [] : folder.split('/').filter(Boolean)
  for (const step of target.split('/')) {
    if (step === '..') parts.pop()
    else if (step !== '.' && step !== '') parts.push(step)
  }
  return parts.join('/')
}

/** A part's relationships, internal ones only: by id, the target's path, and by type's last word, the first such path. */
function relationships(xml: string, folder: string): { byId: Map<string, string>; byType: Map<string, string> } {
  const byId = new Map<string, string>()
  const byType = new Map<string, string>()
  for (const match of xml.matchAll(RELATIONSHIP)) {
    const relation = attributes(match[1] ?? '')
    const target = relation.get('Target')
    if (target === undefined || relation.get('TargetMode') === 'External') continue
    const path = partPath(folder, target)
    const id = relation.get('Id')
    if (id !== undefined) byId.set(id, path)
    const type = relation.get('Type')?.split('/').at(-1)
    if (type !== undefined && !byType.has(type)) byType.set(type, path)
  }
  return { byId, byType }
}

const UTF8 = new TextDecoder('utf-8', { fatal: true })

/** Every sheet of an `.xlsx`, in the workbook's order, by name. */
export function readWorkbook(bytes: Uint8Array): ReadSheet[] {
  const entries = unzip(bytes)
  const text = (name: string): string | undefined => {
    const data = entries.get(name)
    if (data === undefined) return undefined
    let xml: string
    try {
      xml = UTF8.decode(data)
    } catch {
      return fail(`${name} is not UTF-8`)
    }
    const encoding = /^\s*<\?xml\b[^>]*\bencoding\s*=\s*["']([^"']+)["']/.exec(xml)?.[1]
    if (encoding !== undefined && !/^utf-?8$/i.test(encoding)) fail(`${name} is in ${encoding}, not UTF-8`)
    return xml
  }
  const rels = (part: string): string | undefined => text(`${folderOf(part) === '' ? '' : `${folderOf(part)}/`}_rels/${part.split('/').at(-1)}.rels`)
  const packageRels = text('_rels/.rels')
  const bookPath = (packageRels === undefined ? undefined : relationships(packageRels, '').byType.get('officeDocument')) ?? 'xl/workbook.xml'
  const book = text(bookPath) ?? fail(`no ${bookPath}: not a spreadsheet`)
  const { byId, byType } = relationships(rels(bookPath) ?? fail(`no relationships for ${bookPath}`), folderOf(bookPath))
  const sharedPath = byType.get('sharedStrings')
  const sharedXml = (sharedPath === undefined ? undefined : text(sharedPath)) ?? ''
  const shared = [...sharedXml.matchAll(STRING)].map((match) => stringItem(match[2] ?? ''))
  const budget = { cells: MAX_CELLS }
  return [...book.matchAll(SHEET)].map((match) => {
    const sheet = attributes(match[1] ?? '')
    const name = sheet.get('name') ?? fail('a sheet without a name')
    const id = [...sheet.entries()].find(([key]) => key.endsWith(':id'))?.[1] ?? fail(`the sheet ${name} names no part`)
    const path = byId.get(id) ?? fail(`the sheet ${name}'s part ${id} is not in the workbook's relationships`)
    const xml = text(path) ?? fail(`the sheet ${name}'s part ${path} is not in the zip`)
    return { name, ...sheetRows(xml, shared, budget) }
  })
}
