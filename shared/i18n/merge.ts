/**
 * A colleague's returned request merged into the register (UVT-4): each
 * answer taken only where the English it answers is still the English now
 * (its fingerprint current) and its placeholders are the English's, then
 * marked reviewed with the day; every other row reported, none dropped
 * silently. An answer is kept as written; one not typed as text, a
 * formula's result, an error, a number, a date or TRUE, is refused, a
 * formula's result being a machine's words and not a review, and so is one
 * for another language: a `.csv` names its language only in its rows. A
 * blank answer leaves its row as it was: asked again next time if it still
 * needs review, its review standing where another return has reviewed it
 * since; where its key now stands for other messages, a join made, undone or
 * moved while it was out, it is refused as joined otherwise, so nothing of
 * another message's is reported as its own. Comments are reported, never stored, the repository being public
 * (decisions, 2026-12-03, the owner's questions 3 and 4).
 *
 * The register must be refreshed from every tool's current English before a
 * merge, or an old workbook could agree with an old register after the
 * English has changed: `scripts/translations.mjs` does so. Pure; dev tooling,
 * run in Node; no page imports it.
 */

import { parseCsv } from './csv'
import { placeholdersOf } from './messages'
import type { Untyped } from './read-workbook'
import { isDay, isWellFormed, sourceId, statusOf, type Register, type Row, type Translation } from './register'

/** One answered row of a returned sheet, as read: where it was, what it answers, and what was written. */
export interface Answer {
  /** The sheet's row number, 1 the header, for the report. */
  readonly line: number
  readonly key: string
  /** The language the row was asked in. */
  readonly language: string
  /** The messages the row stood for when asked, each `<tool>:<key>`, one a line. */
  readonly messages: string
  readonly fingerprint: string
  /** The answer as written, kept so: a draft copied in unchanged stays unchanged. */
  readonly answer: string
  readonly comments: string
  /**
   * Where the key, language, messages, fingerprint or answer cell is not
   * typed text, which and what it is: a formula's result, such as
   * GOOGLETRANSLATE's, is a machine's words, not a review, an error is no
   * text, and a number, date or TRUE is not the text the colleague saw.
   * `null` where all were typed text. Where several were not, one of those
   * that say which row it is, so `cell` is "your translation" only where the
   * key, language, messages and fingerprint were all typed.
   */
  readonly computed: { readonly cell: string; readonly why: string } | null
}

/** Why a returned row was not taken. */
export type Refused =
  | 'not in the register'
  | 'given twice'
  | 'not typed text'
  | 'for another language'
  | 'changed while out for translation'
  | 'joined otherwise while out for translation'
  | 'placeholders differ'
  | 'not well-formed text'

/** What a merge did, for its report: every returned row is in exactly one list. */
export interface MergeReport {
  /** Rows whose answer is now the reviewed translation, where none of the English now was reviewed before. */
  readonly taken: readonly string[]
  /**
   * Rows whose answer is now the reviewed translation in place of another
   * reviewed one of the same English: two colleagues answering one row, or a
   * second thought. Taken, as the plan says, and reported with what it
   * replaced, so the owner sees the change.
   */
  readonly replaced: readonly { readonly id: string; readonly line: number; readonly before: string }[]
  /** Rows whose answer was already the reviewed translation, each with the line it was on, kept with its first review's day, `reviewed`: a return merged twice. */
  readonly already: readonly { readonly id: string; readonly line: number; readonly reviewed: string }[]
  /**
   * Rows left blank, each with the line it was on, its messages those its key
   * stands for now, as they were: asked again
   * next time, unless a review of the English now stands, made from another
   * return since this one was asked, whose day is `reviewed`. `changed` is
   * the English now where it changed while the row was out for translation,
   * else `null`.
   */
  readonly pending: readonly { readonly id: string; readonly line: number; readonly reviewed: string | null; readonly changed: string | null }[]
  /** Rows refused, each with why and the line it was on. */
  readonly refused: readonly { readonly id: string; readonly line: number; readonly why: Refused; readonly detail: string }[]
  /** Each comment, by row, printed and never stored. */
  readonly comments: readonly { readonly id: string; readonly line: number; readonly text: string }[]
}

/** The columns a returned sheet must have, found by heading. */
const NEEDED = ['key', 'language', 'messages', 'fingerprint', 'your translation'] as const

/** The separators a spreadsheet program commonly saves a `.csv` with: a comma, a semicolon where the decimal mark is a comma, a tab. */
const SEPARATORS = [',', ';', '\t'] as const

/**
 * A returned `.csv`'s rows, its separator the one that splits its first line
 * into every column a request has: the common ones first, then each other
 * character of that line, whatever the system's list separator and the
 * columns' order, only the first line parsed for each tried and the whole
 * file once; a comma where none does, so the merge names what is missing.
 * Only the true separator splits the first line into the request's headings.
 */
export function csvRows(text: string): string[][] {
  const firstLine = /^[^\r\n]*/.exec(text)?.[0] ?? ''
  const others = [...firstLine].filter((character) => character !== '"' && character !== '\uFEFF')
  for (const separator of new Set<string>([...SEPARATORS, ...others])) {
    const heading = (parseCsv(firstLine, separator)[0] ?? []).map((cell) => cell.trim())
    if (NEEDED.every((name) => heading.includes(name))) return parseCsv(text, separator)
  }
  return parseCsv(text)
}

/** Why a returned sheet cannot be read as a request. */
export class ReturnError extends Error {}

/**
 * The answers in a returned sheet's rows, headings first, each column found
 * by its heading so a colleague's spreadsheet may move one; `untyped` names
 * the cells that are not typed text (none in a `.csv`). Wholly blank rows are
 * skipped, having no key to report by; a row with no key is refused by the
 * merge.
 */
export function answersOf(rows: readonly (readonly string[])[], untyped: readonly Untyped[] = []): Answer[] {
  const [heading = [], ...body] = rows
  const index = (name: string): number => heading.findIndex((cell) => cell.trim() === name)
  const missing = NEEDED.filter((name) => index(name) < 0)
  if (missing.length > 0) throw new ReturnError(`the sheet has no column ${missing.map((name) => `"${name}"`).join(', ')}: is it a request?`)
  const [key, language, messages, print, answer] = NEEDED.map(index) as [number, number, number, number, number]
  const comments = index('comments')
  const answers: Answer[] = []
  const read = new Map<number, string>([
    [key, 'key'],
    [language, 'language'],
    [messages, 'messages'],
    [print, 'fingerprint'],
    [answer, 'your translation'],
  ])
  const untypedOn = new Map<number, Untyped[]>()
  for (const each of untyped) {
    if (!read.has(each.column)) continue
    const listed = untypedOn.get(each.row)
    if (listed) listed.push(each)
    else untypedOn.set(each.row, [each])
  }
  body.forEach((row, at) => {
    const line = at + 2
    const cells = untypedOn.get(line) ?? []
    const cell = cells.find((each) => each.column !== answer) ?? cells[0]
    const computed = cell === undefined ? null : { cell: read.get(cell.column) ?? '', why: cell.why }
    if (row.every((cell) => cell.trim() === '')) return
    answers.push({
      line,
      key: (row[key] ?? '').trim(),
      language: (row[language] ?? '').trim(),
      messages: (row[messages] ?? '').trim(),
      fingerprint: (row[print] ?? '').trim(),
      answer: row[answer] ?? '',
      comments: comments < 0 ? '' : (row[comments] ?? '').trim(),
      computed,
    })
  })
  return answers
}

/** A returned row's messages, one comparable line: sorted, by single spaces. */
const askedFor = (messages: string): string => messages.split(/\s+/).filter(Boolean).sort().join(' ')

/** The messages a row stands for now, in the form askedFor() gives. */
const standsFor = (row: Row): string => row.uses.map(sourceId).sort().join(' ')

/** Placeholder names, sorted and distinct: two texts agree when these do. */
const names = (text: string): string => placeholdersOf(text).sort().join(' ')

/**
 * The register with a language's returned answers merged, and what was done.
 * The register is the one refreshed from every tool's English now.
 */
export function merge(
  register: Register,
  tag: string,
  answers: readonly Answer[],
  today: string,
): { readonly register: Register; readonly report: MergeReport } {
  if (!register.languages.includes(tag)) throw new ReturnError(`the register does not translate into ${tag}`)
  const day: string = today
  if (!isDay(today)) throw new ReturnError(`"${day}" is not a day, YYYY-MM-DD`)
  const byId = new Map(register.rows.map((row) => [row.id, row]))
  const counts = new Map<string, number>()
  for (const { key } of answers) counts.set(key, (counts.get(key) ?? 0) + 1)
  const taken: string[] = []
  const already: { id: string; line: number; reviewed: string }[] = []
  const replaced: { id: string; line: number; before: string }[] = []
  const pending: { id: string; line: number; reviewed: string | null; changed: string | null }[] = []
  const refused: { id: string; line: number; why: Refused; detail: string }[] = []
  const comments: { id: string; line: number; text: string }[] = []
  const updates = new Map<string, Translation>()
  for (const { line, key, language, messages, fingerprint, answer, comments: comment, computed } of answers) {
    if (comment !== '') comments.push({ id: key, line, text: comment })
    if (computed !== null) {
      const known = computed.cell === 'your translation' && language === tag ? byId.get(key) : undefined
      const changed = known && askedFor(messages) === standsFor(known) && fingerprint !== known.fingerprint ? `; changed while out for translation, the English now "${known.english}"` : ''
      refused.push({ id: key, line, why: 'not typed text', detail: `the "${computed.cell}" cell ${computed.why}: type or paste the text itself, as values${changed}` })
      continue
    }
    if (language !== tag) {
      refused.push({ id: key, line, why: 'for another language', detail: `it was asked in ${language || 'no language'}, not ${tag}` })
      continue
    }
    const row: Row | undefined = byId.get(key)
    if (!row) {
      refused.push({ id: key, line, why: 'not in the register', detail: key === '' ? 'the key is blank' : `no row ${key}` })
      continue
    }
    if ((counts.get(key) ?? 0) > 1) {
      refused.push({ id: key, line, why: 'given twice', detail: 'neither answer is taken' })
      continue
    }
    const asked = askedFor(messages)
    const now = standsFor(row)
    if (asked !== now) {
      refused.push({ id: key, line, why: 'joined otherwise while out for translation', detail: `it was asked for ${asked || 'no message'}, and stands now for ${now}` })
      continue
    }
    if (answer.trim() === '') {
      const standing = row.translations[tag]
      const reviewed = standing && standing.reviewed !== null && statusOf(standing, row.fingerprint) === 'reviewed' ? standing.reviewed : null
      pending.push({ id: key, line, reviewed, changed: fingerprint === row.fingerprint ? null : row.english })
      continue
    }
    if (fingerprint !== row.fingerprint) {
      refused.push({ id: key, line, why: 'changed while out for translation', detail: `the English is now "${row.english}"` })
      continue
    }
    const text = answer
    if (!isWellFormed(text)) {
      refused.push({ id: key, line, why: 'not well-formed text', detail: 'the answer holds half of a character: retype it' })
      continue
    }
    if (names(text) !== names(row.english)) {
      const list = (template: string): string => names(template).split(' ').filter(Boolean).map((name) => `{${name}}`).join(' ') || 'none'
      refused.push({ id: key, line, why: 'placeholders differ', detail: `the answer has ${list(text)}, the English ${list(row.english)}` })
      continue
    }
    const current = row.translations[tag]
    if (current && current.text === text && current.fingerprint === row.fingerprint && current.reviewed !== null) {
      already.push({ id: key, line, reviewed: current.reviewed })
      continue
    }
    const translation = { text, reviewed: today, fingerprint: row.fingerprint, english: row.english }
    updates.set(key, { ...translation, status: statusOf(translation, row.fingerprint) })
    if (current && current.reviewed !== null && current.fingerprint === row.fingerprint) replaced.push({ id: key, line, before: current.text })
    else taken.push(key)
  }
  const rows = register.rows.map((row) => {
    const update = updates.get(row.id)
    return update ? { ...row, translations: { ...row.translations, [tag]: update } } : row
  })
  return { register: { ...register, rows }, report: { taken, replaced, already, pending, refused, comments } }
}
