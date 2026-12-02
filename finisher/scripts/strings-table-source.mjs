/**
 * A translated table's module, for `strings-table.mjs` (VH-105, VH-129): the
 * header, the imports and the table as an object literal, formatted with the
 * project's Prettier, each of the staff edition's own messages
 * (`STAFF_ONLY_KEYS`) written `STAFF_WORDS ? value : fallback`, as the
 * hand-kept English table has them, so a regenerated table still leaves them
 * out of the student edition's bundles. The fallback is the message's
 * placeholders alone, so a template stays a template in both editions.
 * `src/config/staff-words.test.ts` holds both checked-in tables to this
 * module's output, byte for byte, and to each edition. TypeScript imports it
 * through `strings-table-source.d.mts`.
 */

import { fileURLToPath } from 'node:url'

import { format, resolveConfig } from 'prettier'

/** Where a staff-only message sits while the rest is written as JSON: no message may hold a NUL. */
const MARK = '\u0000staff:'

/** A placeholder as `src/i18n/compile.ts` reads one: `{`, a letter, letters and digits, `}`. */
const PLACEHOLDER = /\{[A-Za-z][A-Za-z0-9]*\}/g

/**
 * A message's placeholders alone, space-separated, or `''` for one with none:
 * what a staff-only message is in the student edition. Braces the compiler
 * reads as text (`{0}`, `{_id}`) are not placeholders and are left out.
 *
 * @param {string} value
 * @returns {string}
 */
export function placeholdersOf(value) {
  return (value.match(PLACEHOLDER) ?? []).join(' ')
}

/**
 * Every string a table holds, at any depth.
 *
 * @param {unknown} node
 * @returns {string[]}
 */
function stringsIn(node) {
  if (typeof node === 'string') return [node]
  if (node !== null && typeof node === 'object') return Object.values(node).flatMap(stringsIn)
  return []
}

/**
 * `table` as an object literal's source, each key in `staffOnlyKeys` guarded.
 * A listed key the table lacks, or a message holding a NUL, stops the run.
 *
 * @param {object} table
 * @param {readonly string[]} staffOnlyKeys
 * @returns {string}
 */
export function guardedTableSource(table, staffOnlyKeys) {
  if (stringsIn(table).some((text) => text.includes('\u0000'))) {
    throw new Error('strings-table: a message holds a NUL')
  }
  /** @type {Record<string, unknown>} */
  const copy = JSON.parse(JSON.stringify(table))
  const values = staffOnlyKeys.map((key) => {
    const path = key.split('.')
    const name = path.at(-1) ?? ''
    /** @type {Record<string, unknown> | undefined} */
    const parent = path
      .slice(0, -1)
      .reduce(
        (/** @type {Record<string, unknown> | undefined} */ node, step) =>
          /** @type {Record<string, unknown> | undefined} */ (node?.[step]),
        copy,
      )
    const value = parent?.[name]
    if (parent === undefined || typeof value !== 'string') {
      throw new Error(`strings-table: no message ${key}`)
    }
    parent[name] = `${MARK}${key}`
    return value
  })
  return JSON.stringify(copy, null, 2).replace(/"\\u0000staff:([\w.]+)"/g, (_mark, key) => {
    const value = values[staffOnlyKeys.indexOf(key)] ?? ''
    return `STAFF_WORDS ? ${JSON.stringify(value)} : ${JSON.stringify(placeholdersOf(value))}`
  })
}

/** `zh-Hans` → `zhHans`, as `en-GB` is `enGB`. */
const exportName = (/** @type {string} */ tag) =>
  tag.replace(/-(.)/g, (_dash, /** @type {string} */ letter) => letter.toUpperCase())

/**
 * One translated table's whole module, as `strings-table.mjs` writes it to
 * `src/i18n/<tag>.ts`.
 *
 * @param {{ tag: string, heading: string, source: string, table: object, staffOnlyKeys: readonly string[] }} module
 * @returns {Promise<string>}
 */
export async function tableModule({ tag, heading, source, table, staffOnlyKeys }) {
  const path = fileURLToPath(new URL(`../src/i18n/${tag}.ts`, import.meta.url))
  const text = `/**
 * Every string the page can show (VH-105), from the "${heading}"
 * column of the filled translator's sheet:
 *
 *   ${source}
 *
 * Written by \`scripts/strings-table.mjs\`: change the sheet and regenerate,
 * never this file. Machine translation, with the agent's repairs listed in
 * the sheet's last column, until a native-speaking reviewer signs it off.
 */

import { STAFF_WORDS } from '../config/staff-words'
import type { Messages } from './index'

export const ${exportName(tag)}: Messages = ${guardedTableSource(table, staffOnlyKeys)}
`
  return format(text, { ...(await resolveConfig(path)), filepath: path })
}
