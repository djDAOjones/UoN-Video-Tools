/**
 * A change-only request to the colleagues (UVT-4): one workbook per language,
 * holding only that language's new, draft and out-of-date rows, so a
 * colleague is never asked again for what they have reviewed. The sheet is
 * protected: the key, the language and the fingerprint the merge matches on,
 * and every column but the answer and the comments, are locked.
 *
 * The register must be refreshed from every tool's current English before a
 * request is made, or a reviewed row whose English has since changed would be
 * left out (decisions, 2026-12-03): `scripts/translations.mjs` does so. Dev
 * tooling, run in Node; no page imports it.
 */

import type { Buffer } from 'node:buffer'

import { needs, sourceId, type Need, type Product, type Register, type Row, type Tool } from './register'
import { workbook } from './workbook'

/** Each language's name as the workbook gives it, in English: the Finisher's sheet's headings (VH-105). */
export const LANGUAGE_HEADINGS: Readonly<Record<string, string>> = {
  'zh-Hans': 'Chinese (Simplified)',
  'ms-MY': 'Bahasa Malaysia',
}

/**
 * The request sheet's columns, in order: the key first; last, out of the way,
 * the language asked for, on every row so a `.csv` saved from the sheet still
 * names it, the messages the row stands for, each `<tool>:<key>`, and the
 * fingerprint of its English, 64 hex digits, which the merge checks against
 * the register so an answer is taken only for the words and the language it
 * was asked for. The merge finds
 * each column by its heading, never by its place, so a colleague's
 * spreadsheet may move one.
 */
export const REQUEST_HEADINGS = [
  'key',
  'why it is asked',
  'used in',
  'where it shows',
  'notes',
  'English now',
  'English before',
  'current translation',
  'your translation',
  'comments',
  'language',
  'messages',
  'fingerprint',
] as const

/** The columns a colleague writes in; every other cell is locked. */
const OPEN = ['your translation', 'comments'] as const

/** Each column's width, in characters, in {@link REQUEST_HEADINGS}' order. */
const WIDTHS = [30, 26, 26, 40, 50, 50, 40, 50, 50, 40, 12, 36, 66] as const

const NEEDS: Readonly<Record<Need, string>> = {
  new: 'New: no translation yet',
  machine: 'A computer’s draft: please check it',
  outdated: 'The English changed: please check the translation against it',
}

const PRODUCTS: Readonly<Record<Product, string>> = {
  'finisher-staff': 'Video Finisher, staff edition',
  'finisher-student': 'Video Finisher, student edition',
  'name-graphics': 'Name Graphics',
}

const TOOLS: Readonly<Record<Tool, string>> = {
  finisher: 'Video Finisher',
  'name-graphics': 'Name Graphics',
}

/** The words drawn into a video or a graphic, said in the notes. */
const DRAWN = 'Drawn into the finished video or graphic itself: a change here changes what is made.'

/** A value per use: alone for one use, each line named by its tool for several. */
function perUse(row: Row, value: (use: Row['uses'][number]) => string): string {
  if (row.uses.length === 1) return value(row.uses[0]!)
  return row.uses.map((use) => `${TOOLS[use.tool]}: ${value(use)}`).join('\n')
}

/** The request's rows for `tag`, headings first, one row per register row it needs, in the register's order. */
export function requestRows(register: Register, tag: string): string[][] {
  const rows = needs(register, tag).map(({ row, need }) => {
    const translation = row.translations[tag]
    const products = [...new Set(row.uses.flatMap((use) => use.products))]
    return [
      row.id,
      NEEDS[need],
      products.map((product) => PRODUCTS[product]).join('; '),
      perUse(row, (use) => use.where),
      perUse(row, (use) => [use.note, use.drawn ? DRAWN : ''].filter(Boolean).join(' ')),
      row.english,
      need === 'outdated' && translation && translation.english !== row.english ? translation.english : '',
      translation?.text ?? '',
      '',
      '',
      tag,
      row.uses.map(sourceId).join('\n'),
      row.fingerprint,
    ]
  })
  return [[...REQUEST_HEADINGS], ...rows]
}

/** The instructions sheet's lines, for `heading`'s colleague: the Finisher's sheet's, for a change-only request. */
export function instructions(heading: string, count: number): string[] {
  return [
    `How to fill this request: ${heading}`,
    '',
    `There are ${count} rows, each a piece of text from the University's video tools that needs your eye: new, drafted by a computer, or changed in English since it was translated. Rows you have already reviewed are not here, unless their English has changed since.`,
    '"why it is asked" says which. "used in", "where it shows" and "notes" say where the text appears and what to watch for. They do not need translating.',
    '"English before" shows the English the current translation was made from, when the English has changed since.',
    'Write your translation in "your translation". If the current translation is already right, copy it into "your translation" unchanged: that marks it reviewed. A row left blank stays as it is, and is asked again next time if it still needs your eye.',
    'Type or paste your translation as text. A cell worked out by a formula, such as GOOGLETRANSLATE or one that copies another cell, is not taken: paste it as values instead. A number, a date or TRUE is not taken either: type it as text.',
    'Keep every {placeholder} exactly as written, braces and all, for example {count} or {size}. The tool puts a number or a name there. You may move a placeholder within the sentence to suit your language.',
    'Use "comments" for anything you want to tell us. Comments are read, never stored with the translations.',
    'Do not change the key, the first column, or the language, the messages and the fingerprint, the last three: they are how each answer finds its place. Every column but "your translation" and "comments" is locked.',
    '',
    'Sending it back',
    'Save the workbook as it is, .xlsx, and send it back. If you would rather send a .csv, first check that every answer in "your translation" is typed text: no formula, number, date, TRUE or error, since a .csv keeps only what each cell shows and its answer would be taken as yours; then select the sheet with your translations and save as "CSV UTF-8": a .csv keeps only the sheet in front.',
  ]
}

/** The request for `tag` as an `.xlsx` workbook: the rows on a sheet named by the tag, then the instructions. */
export function requestWorkbook(register: Register, tag: string): Buffer {
  const rows = requestRows(register, tag)
  const heading = LANGUAGE_HEADINGS[tag] ?? tag
  const open = OPEN.map((name) => REQUEST_HEADINGS.indexOf(name))
  return workbook([
    { name: tag, rows, widths: WIDTHS, header: true, open },
    {
      name: 'Instructions',
      rows: instructions(heading, rows.length - 1).map((line) => [line]),
      widths: [120],
      header: false,
    },
  ])
}
