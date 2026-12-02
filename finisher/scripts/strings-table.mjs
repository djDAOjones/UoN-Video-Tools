#!/usr/bin/env node
/**
 * Writes the zh-Hans and ms-MY tables for VH-105 from a filled translator's
 * sheet: one `src/i18n/<tag>.ts` per language column, English's keys in
 * English's order, each with its own `meta`.
 *
 *   node scripts/strings-table.mjs [filled sheet .csv]
 *
 * With no argument it reads `FILLED_SHEET` from `src/i18n/sheet.ts`, the
 * sheet `tables.test.ts` holds the tables to. A sheet with a blank or
 * missing row writes nothing; a broken placeholder is left for the tests to
 * name. Formatted with the project's Prettier, so a regenerated table diffs
 * only where its words changed.
 *
 * The staff edition's own messages (`STAFF_ONLY_KEYS`, VH-129) are written
 * guarded, so a regenerated table still leaves them out of the student
 * edition's bundles (`strings-table-source.mjs`).
 */

import { readFileSync, writeFileSync } from 'node:fs'
import { runnerImport } from 'vite'

import { tableModule } from './strings-table-source.mjs'

const { module: sheet } = await runnerImport('/src/i18n/sheet.ts', { logLevel: 'error' })
const {
  module: { STAFF_ONLY_KEYS },
} = await runnerImport('/src/config/staff-words.ts', { logLevel: 'error' })
const source = process.argv[2] ?? sheet.FILLED_SHEET
const cells = sheet.parseCsv(readFileSync(source, 'utf8'))

const tables = sheet.SHEET_LANGUAGES.map(({ tag, heading, meta }) => {
  const { table, missing } = sheet.tableFrom(sheet.translationsFrom(cells, heading), meta)
  if (missing.length > 0) {
    console.error(`${heading}: ${missing.length} rows blank or missing, first ${missing[0]}`)
    process.exitCode = 1
  }
  return { tag, heading, table }
})
if (process.exitCode) process.exit()

// Every module first, so a table the emitter refuses leaves no other one rewritten.
const modules = await Promise.all(
  tables.map(async ({ tag, heading, table }) => ({
    path: `src/i18n/${tag}.ts`,
    text: await tableModule({ tag, heading, source, table, staffOnlyKeys: STAFF_ONLY_KEYS }),
    count: sheet.messagesOf(table).length,
  })),
)
for (const { path, text, count } of modules) {
  writeFileSync(path, text)
  console.log(`${path}: ${count} messages`)
}
