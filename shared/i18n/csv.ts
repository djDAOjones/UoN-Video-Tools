/**
 * The translator's sheet as CSV (UVT-4): UTF-8 with a byte-order mark and
 * CRLF line ends going out, RFC 4180 quoting either way. What the register's
 * requests and merges read and write beside their workbooks.
 *
 * Moved from the Finisher's `src/i18n/sheet.ts` at `df64e6a5` (VH-105), each
 * body unchanged: that file also holds the Finisher's own words, which
 * `shared/` may not import, so the routines move without it (decisions,
 * 2026-12-03). Dev tooling, run in Node; no page imports it.
 */

/** A cell for CSV: quoted when it holds a comma, a quote or a line break. */
function csvCell(text: string): string {
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

/**
 * The sheet as CSV — UTF-8 with a byte-order mark, so Excel opens Chinese
 * correctly, and CRLF line ends, as RFC 4180 has them.
 */
export function toCsv(rows: readonly (readonly string[])[]): string {
  return `\uFEFF${rows.map((row) => row.map(csvCell).join(',')).join('\r\n')}\r\n`
}

/**
 * CSV back into rows of cells: RFC 4180 quoting, either line end, a leading
 * byte-order mark ignored. What Google Sheets, Excel and Numbers write; Excel
 * separates with the system's list separator, a semicolon where the decimal
 * mark is a comma, so `separator` may name another (UVT-4).
 */
export function parseCsv(text: string, separator = ','): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false
  const source = text.startsWith('\uFEFF') ? text.slice(1) : text
  for (let index = 0; index < source.length; index++) {
    const char = source[index]!
    if (quoted) {
      if (char === '"' && source[index + 1] === '"') {
        cell += '"'
        index++
      } else if (char === '"') quoted = false
      else cell += char
    } else if (char === '"') quoted = true
    else if (char === separator) {
      row.push(cell)
      cell = ''
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && source[index + 1] === '\n') index++
      row.push(cell)
      rows.push(row)
      row = []
      cell = ''
    } else cell += char
  }
  if (cell !== '' || row.length > 0) {
    row.push(cell)
    rows.push(row)
  }
  return rows
}
