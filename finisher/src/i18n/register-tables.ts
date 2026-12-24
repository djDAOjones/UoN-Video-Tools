/**
 * The Chinese and Malay tables, read from the translation register every tool
 * shares (VH-247): the root's `scripts/translations.mjs` writes one table per
 * product and language into `shared/i18n/tables/`, never by hand, and this
 * thin loader turns the edition's own into the page's `Messages`.
 *
 * English stays the Finisher's own (`en-GB.ts`) and leads: each message is
 * the table's text where it has some whose placeholder names are English's,
 * and English's own otherwise, so an English edit never waits on the
 * register (the owner's answer (b), the parent's decisions of 2026-12-03).
 * A table's `reviewed` says whether every message it shows has been checked
 * by a colleague, and that alone lifts the page's machine-translation note.
 *
 * The edition's tables are chosen by `STAFF_WORDS`, so the student's bundles
 * carry only the student's tables, and `vite.config.ts` strips every staff
 * word from a student table before bundling.
 */

import type { LanguageTag } from '../../../shared/core/language/languages'
import { STAFF_ONLY_KEYS, STAFF_WORDS } from '../config/staff-words'
import { placeholdersOf } from '../../../shared/core/language/compile'
import type { Messages } from './index'
import staffMalay from '../../../shared/i18n/tables/finisher-staff.ms-MY.json'
import staffChinese from '../../../shared/i18n/tables/finisher-staff.zh-Hans.json'
import studentMalay from '../../../shared/i18n/tables/finisher-student.ms-MY.json'
import studentChinese from '../../../shared/i18n/tables/finisher-student.zh-Hans.json'

/** A generated table as the register writes it (`shared/i18n/tables.ts`): the parts the page reads. */
export interface RegisterTable {
  readonly reviewed: boolean
  readonly messages: Readonly<Record<string, { readonly text: string }>>
}

/** The languages the register translates the Finisher into. */
export type TranslatedTag = Exclude<LanguageTag, 'en-GB'>

/**
 * Each translated language's `meta`, set here, never translated: Chinese
 * joins facts and sentences with full-width marks and no gap; Malay as English.
 */
export const LANGUAGE_META: Readonly<Record<TranslatedTag, Messages['meta']>> = {
  'zh-Hans': {
    locale: 'zh-Hans',
    durationList: 'narrow',
    separators: { list: '，', series: '；', sentences: '' },
  },
  'ms-MY': {
    locale: 'ms-MY',
    durationList: 'narrow',
    separators: { list: ', ', series: '; ', sentences: ' ' },
  },
}

/** The edition's generated tables, by language. */
export const REGISTER_TABLES: Readonly<Record<TranslatedTag, RegisterTable>> = STAFF_WORDS
  ? { 'zh-Hans': staffChinese, 'ms-MY': staffMalay }
  : { 'zh-Hans': studentChinese, 'ms-MY': studentMalay }

/** A message's placeholder names, sorted and distinct, so order and repetition may differ but names may not. */
const namesOf = (text: string): string => [...placeholdersOf(text)].sort().join(' ')

/**
 * A language's `Messages` from its generated table: English's shape and
 * order, arrays and count groups kept, each message the table's text where it
 * has some, not blank, with English's placeholder names, and English's own
 * otherwise. A key the table has and English does not never enters. Where
 * `staffWords` is false, a staff edition's own message is always English's,
 * which the student edition has already folded away.
 */
export function fromRegister(
  english: Messages,
  table: RegisterTable,
  meta: Messages['meta'],
  staffWords: boolean = STAFF_WORDS,
): Messages {
  const leaf = (value: string, key: string): string => {
    if (!staffWords && STAFF_ONLY_KEYS.includes(key)) return value
    const text = Object.hasOwn(table.messages, key) ? table.messages[key]?.text : undefined
    return text !== undefined && text.trim() !== '' && namesOf(text) === namesOf(value)
      ? text
      : value
  }
  const walk = (node: unknown, prefix: string): unknown => {
    if (typeof node === 'string') return leaf(node, prefix)
    const entries = Object.entries(node as object).map(([key, value]): [string, unknown] => [
      key,
      walk(value, prefix ? `${prefix}.${key}` : key),
    ])
    return Array.isArray(node) ? entries.map(([, value]) => value) : Object.fromEntries(entries)
  }
  // English's `meta` is walked as any other node, then the language's own replaces it.
  return { ...(walk(english, '') as Messages), meta }
}

/**
 * The languages whose shown table a colleague has not yet wholly checked,
 * each marked so on the page with an email link for better wording: by rule,
 * from each table's `reviewed`, never by hand. English is never one.
 */
export function machineTranslatedIn(
  tables: Readonly<Partial<Record<TranslatedTag, Pick<RegisterTable, 'reviewed'>>>>,
): readonly LanguageTag[] {
  return (Object.keys(tables) as TranslatedTag[]).filter((tag) => tables[tag]?.reviewed === false)
}

/** The page's machine-translated languages, from the edition's tables. */
export const MACHINE_TRANSLATED: readonly LanguageTag[] = machineTranslatedIn(REGISTER_TABLES)
