/**
 * The translation register (UVT-4): one record of every tool's words, one row
 * per message, each language's translation beside the English it was made
 * from, so a colleague is asked only for what is new, changed or unreviewed.
 *
 * A row's id is its tool and its key in that tool's English table,
 * `finisher:language.label`; two tools share a row only where an explicit
 * join names one message of each, their English the same (decisions,
 * 2026-12-03). The register is never kept by hand: {@link refresh} rebuilds
 * its English half from every tool's rows, and a merge writes its
 * translations. What reaches it from a file or a JavaScript caller is checked,
 * not trusted: {@link problems} reads the file's shape before its contents.
 *
 * Pure, but for the fingerprint's hash from `node:crypto`. Dev tooling, run in
 * Node; no page imports it.
 */

import { createHash } from 'node:crypto'

import { placeholdersOf } from './messages'

/** The register file's format; a change to it is a change here and a migration of the file. */
export const REGISTER_VERSION = 1

/**
 * What shows a tool's words: each edition of a tool is a product of its own,
 * since a word shown only in the staff edition is never asked of a student's
 * colleague for the student edition, and the other way round.
 */
export const PRODUCTS = ['finisher-staff', 'finisher-student', 'name-graphics'] as const

/** One of {@link PRODUCTS}. */
export type Product = (typeof PRODUCTS)[number]

/**
 * The languages translated into, by BCP 47 tag, a new register's: the
 * Finisher's (VH-105) and Name Graphics' to be (VNG-4). English is the
 * source, never one of them.
 */
export const LANGUAGES = ['zh-Hans', 'ms-MY'] as const

/** The tools whose English the register reads, each the folder its words come from. */
export const TOOLS = ['finisher', 'name-graphics'] as const

/** One of {@link TOOLS}. */
export type Tool = (typeof TOOLS)[number]

/** Each tool's products: a message names only its own tool's. */
export const TOOL_PRODUCTS: Readonly<Record<Tool, readonly Product[]>> = {
  finisher: ['finisher-staff', 'finisher-student'],
  'name-graphics': ['name-graphics'],
}

/**
 * A translation's state: a computer's draft, a colleague's reviewed wording,
 * or either one made from English that has since changed, kept as a starting
 * point.
 */
export type Status = 'machine' | 'reviewed' | 'outdated'

/** One message as a tool gives it to the register: its own key and English, where it shows and what a translator needs. */
export interface SourceRow {
  readonly tool: Tool
  /** The message's dotted key in the tool's English table: no space and no colon. */
  readonly key: string
  readonly english: string
  /** The products that show it; at least one, each the tool's own, none twice. */
  readonly products: readonly Product[]
  readonly where: string
  readonly note: string
  /** Whether the words are drawn into a video or a graphic, so a change re-renders it. */
  readonly drawn: boolean
}

/** One tool's use of a row: a source row without its English, which the row holds once. */
export type Use = Omit<SourceRow, 'english'>

/** One language's translation of a row, with the English it was made from. */
export interface Translation {
  readonly text: string
  readonly status: Status
  /** The day a colleague reviewed it, `YYYY-MM-DD`, or `null` for a draft never reviewed. */
  readonly reviewed: string | null
  /** The fingerprint of the English it was made from. */
  readonly fingerprint: string
  /** The English it was made from: what a request shows as the English before. */
  readonly english: string
}

/** One message: its English once, every use of it, and each language's translation. */
export interface Row {
  /** `<tool>:<key>`, or a join's own id for a row two tools share. */
  readonly id: string
  readonly uses: readonly Use[]
  readonly english: string
  /** {@link fingerprint} of the English. */
  readonly fingerprint: string
  /** The day the English last changed, `YYYY-MM-DD`. */
  readonly changed: string
  /** By language tag; a language with no entry has no translation yet. */
  readonly translations: Readonly<Record<string, Translation>>
}

/** The whole register, as its file holds it. */
export interface Register {
  readonly version: typeof REGISTER_VERSION
  /** The languages translated into, by BCP 47 tag; English is the source, never one of them. */
  readonly languages: readonly string[]
  readonly rows: readonly Row[]
}

/**
 * The rows two tools share: a join's own id (`shared:<name>`) to the source
 * ids it joins, each `<tool>:<key>`, one per tool. Written by hand, after
 * checking that the English and its meaning are the same in each place.
 */
export type Joins = Readonly<Record<string, readonly string[]>>

/** What a refresh did, for its report. */
export interface RefreshReport {
  /** Rows that are new: no translation yet in any language. */
  readonly added: readonly string[]
  /**
   * Rows under a new id that take the place of rows the register held, a
   * join made or undone: their translations and day are carried over.
   */
  readonly carried: readonly string[]
  /** Rows whose English changed: each translation now out of date. */
  readonly changed: readonly string[]
  /** Rows no tool uses any more, dropped with their translations. */
  readonly dropped: readonly string[]
}

/** The English's fingerprint: the SHA-256 of its exact UTF-8, in hex. */
export function fingerprint(english: string): string {
  return createHash('sha256').update(english, 'utf8').digest('hex')
}

/** A source row's own id, before any join. */
export function sourceId(row: Pick<SourceRow, 'tool' | 'key'>): string {
  return `${row.tool}:${row.key}`
}

/** A day as the register writes it, `YYYY-MM-DD`, in UTC. */
export function day(date: Date): string {
  return date.toISOString().slice(0, 10)
}

/** Whether `text` is a day of the calendar written `YYYY-MM-DD`: `2026-02-31` is not. */
export function isDay(text: unknown): text is string {
  if (typeof text !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(text)) return false
  const date = new Date(`${text}T00:00:00Z`)
  return !Number.isNaN(date.getTime()) && day(date) === text
}

/** A key in a tool's table, or a join's name: no space and no colon, so an id reads one way. */
const NAME = /^[^\s:]+$/

/** A UTF-16 surrogate without its pair: text that cannot be written as UTF-8 without changing. */
const LONE_SURROGATE = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/

/** Whether `text` is well-formed UTF-16, so it survives a file and a workbook unchanged. */
export const isWellFormed = (text: string): boolean => !LONE_SURROGATE.test(text)

/** Whether `text` is a key or a join's name: no space, no colon, well formed. */
const isName = (text: string): boolean => NAME.test(text) && isWellFormed(text)

/** A language tag's first subtag: two or three letters, in either case, as the register's languages have. */
const TAG = /^[a-z]{2,3}(?:-|$)/i

const JOIN = 'shared:'

/** A plain object, as JSON gives: not a list, and not a `Map`, whose entries `Object.entries` would never read. */
const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> =>
  Object.prototype.toString.call(value) === '[object Object]'

const isList = (value: unknown): value is readonly unknown[] => Array.isArray(value)

const isTool = (value: unknown): value is Tool => (TOOLS as readonly unknown[]).includes(value)

const isJoinId = (id: string): boolean => id.startsWith(JOIN) && isName(id.slice(JOIN.length))

/** The fields each record the register writes holds, and no others. */
const FIELDS = {
  register: ['version', 'languages', 'rows'],
  row: ['id', 'uses', 'english', 'fingerprint', 'changed', 'translations'],
  use: ['tool', 'key', 'products', 'where', 'note', 'drawn'],
  source: ['tool', 'key', 'english', 'products', 'where', 'note', 'drawn'],
  translation: ['text', 'status', 'reviewed', 'fingerprint', 'english'],
} as const

/**
 * The fields of a record not among `fields`, said, or `null`: the register is
 * public, so a field added by hand, a reviewer's name, is found, never kept.
 */
function extraFields(value: Readonly<Record<string, unknown>>, fields: readonly string[]): string | null {
  const extra = Object.keys(value).filter((key) => !fields.includes(key))
  return extra.length === 0 ? null : `holds fields the register does not keep: ${extra.join(', ')}`
}

/** A language tag's canonical BCP 47 form, or `null` for one that is not a tag. */
export function canonicalTag(tag: unknown): string | null {
  if (typeof tag !== 'string' || !TAG.test(tag)) return null
  try {
    return Intl.getCanonicalLocales(tag)[0] ?? null
  } catch {
    return null
  }
}

/** Placeholder names, sorted, as a list a report reads: `{count} {size}`, or `none`. */
function placeholderList(template: string): string {
  const names = placeholdersOf(template).sort()
  return names.length === 0 ? 'none' : names.map((name) => `{${name}}`).join(' ')
}

/**
 * What a use, or a source row with its English, gets wrong, or `null`: a
 * JavaScript caller and a hand edit are not typed.
 */
function useProblem(use: unknown, fields: readonly string[] = FIELDS.use): string | null {
  if (!isRecord(use)) return 'is not an object'
  const extra = extraFields(use, fields)
  if (extra) return extra
  if (!isTool(use.tool)) return `names the tool ${JSON.stringify(use.tool)}, not one of ${TOOLS.join(', ')}`
  if (typeof use.key !== 'string' || !isName(use.key)) return `has the key ${JSON.stringify(use.key)}, not one without spaces or colons, well formed`
  const own = TOOL_PRODUCTS[use.tool]
  if (!isList(use.products) || use.products.length === 0) return 'names no product'
  for (const product of use.products) {
    if (!(own as readonly unknown[]).includes(product)) return `names ${JSON.stringify(product)}, not one of ${use.tool}'s products, ${own.join(', ')}`
  }
  if (new Set(use.products).size !== use.products.length) return 'names a product twice'
  if (typeof use.where !== 'string' || typeof use.note !== 'string') return 'has a place or a note that is not text'
  if (!isWellFormed(use.where) || !isWellFormed(use.note)) return 'has a place or a note that is not well-formed UTF-16'
  if (typeof use.drawn !== 'boolean') return 'has a drawn mark that is not true or false'
  return null
}

/** What a source row's English gets wrong, or `null`: read only once its shape is known. */
function englishProblem(english: unknown): string | null {
  if (typeof english !== 'string') return 'has English that is not text'
  return isWellFormed(english) ? null : 'has English that is not well-formed UTF-16'
}

/** How a report names a source row: its id where it has one, else its place. */
function labelOf(source: unknown, index: number): string {
  if (isRecord(source) && typeof source.tool === 'string' && typeof source.key === 'string') return `${source.tool}:${source.key}`
  return `source row ${index + 1}`
}

/**
 * The join each joined source id belongs to; throws on a join that is
 * misnamed, not a list, joins fewer than two messages or two of one tool's,
 * or names an id in two joins.
 */
function joinOf(joins: unknown): Map<string, string> {
  if (!isRecord(joins)) throw new Error('register: the joins are not an object of each join to its messages')
  const of = new Map<string, string>()
  for (const [id, members] of Object.entries(joins)) {
    if (!isJoinId(id)) throw new Error(`register: the join "${id}" is not named shared:<name>, a name without spaces or colons`)
    if (!isList(members)) throw new Error(`register: the join ${id} is not a list of ids`)
    if (members.length < 2) throw new Error(`register: the join ${id} joins fewer than two messages`)
    const tools = new Set<string>()
    for (const member of members) {
      const at = typeof member === 'string' ? member.indexOf(':') : -1
      const tool = typeof member === 'string' ? member.slice(0, at) : ''
      if (typeof member !== 'string' || at < 0 || !isTool(tool) || !isName(member.slice(at + 1)))
        throw new Error(`register: the join ${id} names ${JSON.stringify(member)}, not <tool>:<key> of a tool the register reads`)
      if (tools.has(tool)) throw new Error(`register: the join ${id} joins two of ${tool}'s messages; a join is between tools`)
      tools.add(tool)
      const owner = of.get(member)
      if (owner) throw new Error(`register: ${member} is in two joins, ${owner} and ${id}`)
      of.set(member, id)
    }
  }
  return of
}

/** The status a translation has against its row's English now. */
export function statusOf(translation: Pick<Translation, 'fingerprint' | 'reviewed'>, rowFingerprint: string): Status {
  if (translation.fingerprint !== rowFingerprint) return 'outdated'
  return translation.reviewed === null ? 'machine' : 'reviewed'
}

/** Translations with each status set against `print`, their text kept. */
function restatus(translations: Readonly<Record<string, Translation>>, print: string): Record<string, Translation> {
  return Object.fromEntries(
    Object.entries(translations).map(([tag, translation]) => [tag, { ...translation, status: statusOf(translation, print) }]),
  )
}

/**
 * The translations of the rows a new row takes the place of, one per
 * language: the one there is, or, where several agree in words and in the
 * English they were made from, the latest reviewed. Throws where two differ,
 * since choosing would discard a colleague's wording.
 */
function carriedTranslations(id: string, former: readonly Row[]): Record<string, Translation> {
  const out: Record<string, Translation> = {}
  for (const row of former) {
    for (const [tag, translation] of Object.entries(row.translations)) {
      const held = out[tag]
      if (!held) out[tag] = translation
      else if (held.text !== translation.text || held.english !== translation.english)
        throw new Error(
          `register: ${id} takes the place of ${former.map((each) => each.id).join(' and ')}, whose ${tag} translations differ; settle them in the register before the join changes`,
        )
      else if ((translation.reviewed ?? '') > (held.reviewed ?? '')) out[tag] = translation
    }
  }
  return out
}

/**
 * The register rebuilt from every tool's rows: one row per message, in the
 * order the sources give them (each tool's, in its table's order), a joined
 * row where its first member falls. A row whose English is unchanged keeps
 * its date and translations; a changed one takes a new fingerprint and
 * `today`, and every translation turns out of date, its text kept. A row
 * under a new id, where a join is made or undone, carries the translations
 * and day of the rows it takes the place of. A new message has no
 * translation; a row no source gives is dropped. A rerun on the same sources
 * changes nothing.
 *
 * Throws, writing nothing, on a register {@link problems} finds unsound, a day
 * that is not one, or a source the register cannot hold: a row of the wrong
 * shape, a key given twice, a product not the tool's own, a join misnamed or
 * not between tools, naming a message no source gives or joining English
 * that differs, or a join made over translations that differ.
 */
export function refresh(
  register: Register,
  sources: readonly SourceRow[],
  joins: Joins,
  today: string,
): { readonly register: Register; readonly report: RefreshReport } {
  const asked: unknown = today
  if (!isDay(asked)) throw new Error(`register: ${JSON.stringify(asked)} is not a day, YYYY-MM-DD`)
  const unsound = problems(register)
  if (unsound.length > 0)
    throw new Error(`register: the register is unsound: ${unsound.slice(0, 3).join('; ')}${unsound.length > 3 ? `; and ${unsound.length - 3} more` : ''}`)
  const given: unknown = sources
  if (!isList(given)) throw new Error('register: the sources are not a list of rows')
  const of = joinOf(joins)
  const groups = new Map<string, SourceRow[]>()
  const seen = new Set<string>()
  for (const [index, source] of sources.entries()) {
    const problem = useProblem(source, FIELDS.source) ?? englishProblem(source.english)
    if (problem) throw new Error(`register: ${labelOf(source, index)} ${problem}`)
    const own = sourceId(source)
    if (seen.has(own)) throw new Error(`register: ${own} is given twice`)
    seen.add(own)
    const id = of.get(own) ?? own
    const group = groups.get(id)
    if (group) group.push(source)
    else groups.set(id, [source])
  }
  for (const [member, id] of of) {
    if (!seen.has(member)) throw new Error(`register: the join ${id} names ${member}, which no tool gives`)
  }

  const byUse = new Map<string, Row>()
  for (const row of register.rows) for (const use of row.uses) byUse.set(sourceId(use), row)
  const added: string[] = []
  const carried: string[] = []
  const changed: string[] = []
  const kept = new Set<string>()
  const rows: Row[] = []
  for (const [id, group] of groups) {
    const english = group[0]!.english
    const differs = group.find((source) => source.english !== english)
    if (differs)
      throw new Error(
        `register: the join ${id} holds two Englishes: ${sourceId(group[0]!)} and ${sourceId(differs)}; split the join or align the words`,
      )
    const uses = group.map(({ tool, key, products, where, note, drawn }) => ({ tool, key, products: [...products], where, note, drawn }))
    const print = fingerprint(english)
    // A row's predecessors are found by its messages, never by its id: a join's id given to other messages is a new row.
    const former = [...new Set(group.map((source) => byUse.get(sourceId(source))).filter((row) => row !== undefined))]
    if (former.length === 0) {
      added.push(id)
      rows.push({ id, uses, english, fingerprint: print, changed: today, translations: {} })
      continue
    }
    for (const row of former) kept.add(row.id)
    if (former.length > 1 || former[0]!.id !== id) carried.push(id)
    const same = former.every((row) => row.fingerprint === print)
    if (!same) changed.push(id)
    const latest = former.map((row) => row.changed).reduce((a, b) => (b > a ? b : a))
    const translations = former.length === 1 ? former[0]!.translations : carriedTranslations(id, former)
    rows.push({ id, uses, english, fingerprint: print, changed: same ? latest : today, translations: restatus(translations, print) })
  }
  const dropped = register.rows.filter((row) => !kept.has(row.id)).map((row) => row.id)
  return {
    register: { version: REGISTER_VERSION, languages: [...register.languages], rows },
    report: { added, carried, changed, dropped },
  }
}

/** An empty register for these languages. */
export function emptyRegister(languages: readonly string[]): Register {
  return { version: REGISTER_VERSION, languages: [...languages], rows: [] }
}

/**
 * Every way a register read from its file is not one {@link refresh} and a
 * merge could have written, one line each; none means it is sound. Read, not
 * trusted: the file is in the repository and a hand edit is possible, so its
 * shape is checked before anything in it is used.
 */
export function problems(register: unknown): string[] {
  if (!isRecord(register)) return ['the register is not an object']
  const found: string[] = []
  const extra = extraFields(register, FIELDS.register)
  if (extra) found.push(`the register ${extra}`)
  if (register.version !== REGISTER_VERSION) found.push(`the version is ${JSON.stringify(register.version)}, not ${REGISTER_VERSION}`)
  const languages = isList(register.languages) ? register.languages : []
  if (!isList(register.languages)) found.push('the languages are not a list')
  const canonical = new Set<string>()
  for (const tag of languages) {
    const form = canonicalTag(tag)
    if (form === null) {
      found.push(`the language ${JSON.stringify(tag)} is not a BCP 47 tag`)
      continue
    }
    if (form !== tag) found.push(`the language ${JSON.stringify(tag)} is not written as BCP 47 writes it, ${form}`)
    if (new Intl.Locale(form).language === 'en') found.push(`the language ${form} is listed, but English is the source, never a translation`)
    if (canonical.has(form)) found.push(`the language ${form} is listed twice`)
    canonical.add(form)
  }
  if (!isList(register.rows)) return [...found, 'the rows are not a list']
  const ids = new Set<string>()
  const usedBy = new Map<string, string>()
  for (const [index, row] of register.rows.entries()) {
    if (!isRecord(row) || typeof row.id !== 'string') {
      found.push(`row ${index + 1} is not a row with an id`)
      continue
    }
    const { id } = row
    const extraInRow = extraFields(row, FIELDS.row)
    if (extraInRow) found.push(`${id} ${extraInRow}`)
    if (ids.has(id)) found.push(`${id} is a row twice`)
    ids.add(id)
    if (!isList(row.uses) || row.uses.length === 0) found.push(`${id} has no use`)
    else {
      const tools = new Set<string>()
      for (const use of row.uses) {
        const problem = useProblem(use)
        if (problem) {
          found.push(`${id}: a use ${problem}`)
          continue
        }
        const { tool, key } = use as Use
        const own = sourceId({ tool, key })
        if (row.uses.length === 1 && id !== own) found.push(`${id} has one use, ${own}, but another id`)
        if (row.uses.length > 1 && isJoinId(id) && tools.has(tool)) found.push(`${id} joins two of ${tool}'s messages`)
        tools.add(tool)
        const other = usedBy.get(own)
        if (other === undefined) usedBy.set(own, id)
        else if (other !== id) found.push(`${own} is used by two rows, ${other} and ${id}`)
      }
      if (row.uses.length > 1 && !isJoinId(id)) found.push(`${id} has ${row.uses.length} uses but is not a join, shared:<name>`)
    }
    if (typeof row.english !== 'string' || row.fingerprint !== fingerprint(row.english)) found.push(`${id}: the fingerprint is not its English’s`)
    else if (!isWellFormed(row.english)) found.push(`${id}: the English is not well-formed UTF-16`)
    if (!isDay(row.changed)) found.push(`${id}: the day its English changed is not a day, YYYY-MM-DD`)
    if (!isRecord(row.translations)) {
      found.push(`${id}: the translations are not an object by language`)
      continue
    }
    for (const [tag, translation] of Object.entries(row.translations)) {
      const at = `${id} ${tag}`
      if (!languages.includes(tag)) found.push(`${id}: a translation into ${tag}, which the register does not list`)
      if (!isRecord(translation)) {
        found.push(`${at}: the translation is not an object`)
        continue
      }
      const extraInTranslation = extraFields(translation, FIELDS.translation)
      if (extraInTranslation) found.push(`${at}: the translation ${extraInTranslation}`)
      if (typeof translation.text !== 'string' || translation.text.trim() === '') found.push(`${at}: the translation is blank`)
      else if (!isWellFormed(translation.text) || (typeof translation.english === 'string' && !isWellFormed(translation.english)))
        found.push(`${at}: the translation or the English it was made from is not well-formed UTF-16`)
      else if (typeof translation.english === 'string' && placeholderList(translation.text) !== placeholderList(translation.english))
        found.push(
          `${at}: the translation's placeholders, ${placeholderList(translation.text)}, are not those of the English it was made from, ${placeholderList(translation.english)}`,
        )
      if (typeof translation.english !== 'string' || translation.fingerprint !== fingerprint(translation.english))
        found.push(`${at}: the fingerprint is not that of the English it was made from`)
      if (translation.reviewed !== null && !isDay(translation.reviewed)) found.push(`${at}: the review day is not a day, YYYY-MM-DD`)
      if (typeof row.fingerprint === 'string' && typeof translation.fingerprint === 'string') {
        const reviewed = typeof translation.reviewed === 'string' ? translation.reviewed : null
        const status = statusOf({ fingerprint: translation.fingerprint, reviewed }, row.fingerprint)
        if (translation.status !== status) found.push(`${at}: the status is ${JSON.stringify(translation.status)}, not ${status}`)
      }
    }
  }
  return found
}

/** Why a row is in a request: no translation yet, a computer's draft never reviewed, or a translation of English that has since changed. */
export type Need = 'new' | 'machine' | 'outdated'

/** The rows a request for `tag` takes, in the register's order, each with why. */
export function needs(register: Register, tag: string): { readonly row: Row; readonly need: Need }[] {
  if (!register.languages.includes(tag)) throw new Error(`register: ${tag} is not one of its languages`)
  const wanted: { row: Row; need: Need }[] = []
  for (const row of register.rows) {
    const translation = row.translations[tag]
    if (!translation) wanted.push({ row, need: 'new' })
    else if (translation.status !== 'reviewed') wanted.push({ row, need: translation.status })
  }
  return wanted
}
