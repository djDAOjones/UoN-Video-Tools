/**
 * The register's first translations (UVT-4, step 5): a tool's shipped table
 * in one language taken in as machine drafts, each beside the English it was
 * made from, so the first request asks the colleagues to review the drafts
 * rather than translate from scratch (VH-247); and later, drafts for the
 * messages a tool adds after its seed, named one by one (UVT-20). A draft made from English that
 * has since changed enters out of date. A row already translated in the
 * language keeps its translation, so seeding twice changes nothing; a later
 * draft may take the place only of one nobody reviewed whose English has
 * since changed (UVT-46).
 *
 * Pure. Dev tooling, run in Node; no page imports it.
 */

import { fingerprint, isWellFormed, sourceId, statusOf, type Register, type Tool, type Translation } from './register'

/** One language's shipped drafts of one tool's messages, each by its key in the tool's English table. */
export interface Drafts {
  readonly tool: Tool
  readonly tag: string
  /** The draft of each message. */
  readonly texts: ReadonlyMap<string, string>
  /** The English each draft was made from. */
  readonly madeFrom: ReadonlyMap<string, string>
}

/** What a seed did, by row id. */
export interface SeedReport {
  /** Rows given a draft, one that takes an outdated draft's place included. */
  readonly seeded: readonly string[]
  /** Among those seeded, the rows whose draft was made from English that has since changed. */
  readonly outdated: readonly string[]
  /** Rows already translated in the language, left as they were. */
  readonly kept: readonly string[]
}

/**
 * The register with a tool's drafts in one language given to each of its rows
 * not yet translated in it. Throws, changing nothing, where a draft or its
 * English is missing for one of the tool's rows, a draft is blank or holds
 * half of a character, or a draft names a message the register has not: each
 * the sign of a source out of step with the tool's English table.
 */
export function seed(register: Register, drafts: Drafts): { readonly register: Register; readonly report: SeedReport } {
  return give(register, drafts, 'every')
}

/**
 * The register with drafts given only to the rows the drafts name, from a
 * frozen drafts file: machine drafts, so they enter unreviewed and the
 * colleagues' next request asks for them. A row takes one where it is not yet
 * translated in the language, as a message a tool added after its seed is
 * not (UVT-20); or where its English has changed since a draft no colleague
 * reviewed, and the new one was made from the English now (UVT-46). Any other
 * row is left as it is. Throws, changing nothing, where a draft names a
 * message the register has not, has no English it was made from or blank
 * English, is blank or holds half of a character.
 */
export function draft(register: Register, drafts: Drafts): { readonly register: Register; readonly report: SeedReport } {
  return give(register, drafts, 'named')
}

/** {@link seed} and {@link draft}: `every` asks a draft of each of the tool's rows, `named` only of those the drafts name. */
function give(
  register: Register,
  drafts: Drafts,
  rowsAsked: 'every' | 'named',
): { readonly register: Register; readonly report: SeedReport } {
  const { tool, tag, texts, madeFrom } = drafts
  const verb = rowsAsked === 'every' ? 'seed' : 'draft'
  if (!register.languages.includes(tag)) throw new Error(`${verb}: the register does not translate into ${tag}`)
  const keys = new Set(register.rows.flatMap((row) => row.uses.filter((use) => use.tool === tool).map((use) => use.key)))
  const stray = [...texts.keys()].filter((key) => !keys.has(key))
  if (stray.length > 0) throw new Error(`${verb}: ${tag} has a draft for ${sourceId({ tool, key: stray[0] ?? '' })}, which the register has no row for`)
  const seeded: string[] = []
  const outdated: string[] = []
  const kept: string[] = []
  const rows = register.rows.map((row) => {
    const use = row.uses.find((each) => each.tool === tool)
    if (!use) return row
    if (rowsAsked === 'named' && !texts.has(use.key)) return row
    const id = sourceId(use)
    const text = texts.get(use.key)
    const english = madeFrom.get(use.key)
    if (text === undefined) throw new Error(`${verb}: ${tag} has no draft for ${id}`)
    if (english === undefined) throw new Error(`${verb}: ${tag} has no English its draft of ${id} was made from`)
    if (rowsAsked === 'named' && english.trim() === '') throw new Error(`${verb}: the English ${tag}'s draft of ${id} was made from is blank`)
    if (text.trim() === '') throw new Error(`${verb}: ${tag}'s draft of ${id} is blank`)
    if (!isWellFormed(text)) throw new Error(`${verb}: ${tag}'s draft of ${id} holds half of a character`)
    const before = row.translations[tag]
    const redraft = rowsAsked === 'named' && before?.reviewed === null && before.status === 'outdated' && fingerprint(english) === row.fingerprint
    if (before && !redraft) {
      kept.push(row.id)
      return row
    }
    const made = { text, reviewed: null, fingerprint: fingerprint(english), english }
    const translation: Translation = { ...made, status: statusOf(made, row.fingerprint) }
    seeded.push(row.id)
    if (translation.status === 'outdated') outdated.push(row.id)
    return { ...row, translations: { ...row.translations, [tag]: translation } }
  })
  return { register: { ...register, rows }, report: { seeded, outdated, kept } }
}
