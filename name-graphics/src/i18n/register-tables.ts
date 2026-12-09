/**
 * The page's Chinese and Malay, read from the translation register every tool
 * shares (VNG-12): the root's `scripts/translations.mjs` writes one table per
 * language, `shared/i18n/tables/name-graphics.<tag>.json`, from the register
 * (the parent's UVT-4, UVT-17), never by hand; this thin loader turns each
 * into a table of English's shape, after the Finisher's (its VH-247).
 *
 * English stays this tool's own (`en-GB.ts`) and leads: each message is the
 * register table's text where it has some, not blank, whose placeholder names
 * are English's, and English's own otherwise, so an English edit shows in
 * English rather than wait on the register (the parent's answer (b),
 * 2026-12-03). `meta` is the language's own, never translated. Whether a
 * language is a computer's is its table's `reviewed`: the note shows until a
 * colleague has reviewed every message (the parent's UVT-5).
 */

import { placeholdersOf } from '../../../shared/core/language/compile'
import type { LanguageTag } from '../../../shared/core/language/languages'
import msMY from '../../../shared/i18n/tables/name-graphics.ms-MY.json'
import zhHans from '../../../shared/i18n/tables/name-graphics.zh-Hans.json'
import { enGB } from './en-GB'
import type { Messages } from './index'

/** A generated table as the register writes it (`shared/i18n/tables.ts`): the parts the page reads. */
export interface RegisterTable {
  readonly reviewed: boolean
  readonly messages: Readonly<Record<string, { readonly text: string }>>
}

/** The languages the register translates Name Graphics into. */
export type TranslatedTag = Exclude<LanguageTag, 'en-GB'>

/** Each translated language's generated table. */
export const REGISTER_TABLES: Readonly<Record<TranslatedTag, RegisterTable>> = {
  'zh-Hans': zhHans,
  'ms-MY': msMY,
}

/** A message's placeholder names, sorted and distinct, so order and repetition may differ but names may not. */
const namesOf = (text: string): string => [...new Set(placeholdersOf(text))].sort().join(' ')

/**
 * Whether the register's text may stand for an English message: present, not
 * blank, naming English's placeholders, in any order and as often as it likes.
 *
 * @param text - The register's text, or undefined where it has none.
 * @param english - English's message.
 * @returns True where the page shows the register's text.
 */
export function fits(text: string | undefined, english: string): text is string {
  return text !== undefined && text.trim() !== '' && namesOf(text) === namesOf(english)
}

/**
 * Whether `node` has `english`'s shape: the same keys in the same order, an
 * array where English has one, each leaf a string where English's is, so a
 * walk of English's table is the page's `Messages` without an unchecked cast.
 *
 * @param node - What the walk built.
 * @param english - English's node at the same place.
 * @returns True where the shapes match all the way down.
 */
export function sameShape(node: unknown, english: unknown): boolean {
  if (typeof english === 'string') return typeof node === 'string'
  if (english === null || typeof english !== 'object') return node === english
  if (node === null || typeof node !== 'object') return false
  if (Array.isArray(node) !== Array.isArray(english)) return false
  const theirs: [string, unknown][] = Object.entries(node)
  const ours: [string, unknown][] = Object.entries(english)
  return (
    theirs.length === ours.length &&
    ours.every(
      ([key, child], index) => theirs[index]?.[0] === key && sameShape(theirs[index]?.[1], child),
    )
  )
}

/** Whether `node` is a table of English's shape. */
const isMessages = (node: unknown): node is Messages => sameShape(node, enGB)

/**
 * English's node with each message the register's where it fits, by its
 * dotted key, English's otherwise: objects and arrays kept as English has
 * them, so a key the register has and English does not never enters.
 *
 * @param english - English's node.
 * @param table - The language's generated table.
 * @param key - The node's dotted key, empty at the top.
 * @returns The node in the language.
 */
export function translated(english: unknown, table: RegisterTable, key = ''): unknown {
  if (typeof english === 'string') {
    const text = Object.hasOwn(table.messages, key) ? table.messages[key]?.text : undefined
    return fits(text, english) ? text : english
  }
  if (english === null || typeof english !== 'object') return english
  const child = (name: string): string => (key ? `${key}.${name}` : name)
  if (Array.isArray(english))
    return english.map((item: unknown, index) => translated(item, table, child(String(index))))
  return Object.fromEntries(
    Object.entries(english).map(([name, item]: [string, unknown]) => [
      name,
      translated(item, table, child(name)),
    ]),
  )
}

/**
 * A language's table from its generated one: English's keys in English's
 * order, each message the register's text where it fits, English's own
 * otherwise; `meta.locale` the language's tag.
 *
 * @param tag - The language the table is in.
 * @param table - Its generated table.
 * @returns The language's table, of English's shape.
 */
export function fromRegister(tag: TranslatedTag, table: RegisterTable): Messages {
  // English's `meta` is walked as any other node, then the language's own replaces it.
  const walked = translated(enGB, table)
  const built: unknown = typeof walked === 'object' ? { ...walked, meta: { locale: tag } } : walked
  if (!isMessages(built)) throw new Error(`The ${tag} table lost English's shape`)
  return built
}

/**
 * Whether the page in a language is a computer's, so shows the
 * machine-translation note: never English; otherwise until its table is
 * wholly reviewed, by rule, never by hand.
 *
 * @param tag - The language shown.
 * @param tables - The generated tables, by language; the page's own by default.
 * @returns True where the note shows.
 */
export function isMachineTranslated(
  tag: LanguageTag,
  tables: Readonly<Record<TranslatedTag, Pick<RegisterTable, 'reviewed'>>> = REGISTER_TABLES,
): boolean {
  return tag !== 'en-GB' && !tables[tag].reviewed
}
