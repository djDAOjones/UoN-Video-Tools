/**
 * The tables the tools read their translations from (UVT-4; the owner's
 * answer (b) to the plan's question 2, decisions 2026-12-03): one per product
 * and language, written from the register, never by hand, into `tables/`
 * beside it. Each message is under its key in its tool's English table, with
 * its text and status; a message with no translation is left out, so the
 * tool shows its English. A tool's thin loader (VH-247, VNG-12) also shows
 * the English where a translation's placeholder names differ from it, so a
 * tool's English edit never waits on the register.
 *
 * `reviewed` says whether every message the product shows is reviewed in the
 * language, so the tool shows its machine-translation note until it is.
 *
 * Pure. Dev tooling, run in Node; the tools read the JSON it writes.
 */

import { canonicalTag, PRODUCTS, type Product, type Register, type Status } from './register'

/** The folder beside the register that holds the tables. */
export const TABLES_FOLDER = 'tables'

/** What each table says of itself first. */
export const TABLE_ABOUT = 'Written from register.json by scripts/translations.mjs at the root: never edit it by hand.'

/** One product's table in one language, as its file holds it. */
export interface Table {
  readonly about: typeof TABLE_ABOUT
  readonly product: Product
  readonly language: string
  /** Whether every message the product shows has a reviewed translation in the language. */
  readonly reviewed: boolean
  /** Each translated message, by its key in its tool's English table, in the register's order. */
  readonly messages: Readonly<Record<string, { readonly text: string; readonly status: Status }>>
}

/** A table's file: its name in the tables folder and its text. */
export interface TableFile {
  readonly name: string
  readonly text: string
}

/** A table file's name: `<product>.<tag>.json`. */
export const tableName = (product: Product, tag: string): string => `${product}.${tag}.json`

/**
 * Whether a file name is a table's, in any case: a product the register
 * knows, then a language tag as the register reads one, then `.json`. Only a
 * file so named is checked against the register or removed as stale; any
 * other file in the folder, `.DS_Store` among them, is left alone.
 */
export function isTableName(name: string): boolean {
  const match = /^([a-z-]+)\.(.+)\.json$/i.exec(name)
  if (!match) return false
  const [, product = '', tag = ''] = match
  return PRODUCTS.some((each) => each === product.toLowerCase()) && canonicalTag(tag) !== null
}

/**
 * Every table the register gives, in product then language order: one for
 * each product at least one row is shown in, in each of the register's
 * languages, as two-space JSON with a final newline, so a change diffs line by
 * line.
 */
export function tablesOf(register: Register): TableFile[] {
  const files: TableFile[] = []
  for (const product of PRODUCTS) {
    const shown = register.rows.flatMap((row) => row.uses.filter((use) => use.products.includes(product)).map((use) => ({ row, key: use.key })))
    if (shown.length === 0) continue
    for (const tag of register.languages) {
      // Built from entries, so every key is the message's own, `__proto__` included.
      const messages = Object.fromEntries(
        shown.flatMap(({ row, key }) => {
          const translation = row.translations[tag]
          return translation ? [[key, { text: translation.text, status: translation.status }] as const] : []
        }),
      )
      const reviewed = shown.every(({ row }) => row.translations[tag]?.status === 'reviewed')
      const table: Table = { about: TABLE_ABOUT, product, language: tag, reviewed, messages }
      files.push({ name: tableName(product, tag), text: `${JSON.stringify(table, null, 2)}\n` })
    }
  }
  return files
}
