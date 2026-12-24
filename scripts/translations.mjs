#!/usr/bin/env node
// The translation register's commands (UVT-4), run from the root:
//
//   node scripts/translations.mjs refresh [--register <file>] [--joins <file>] [--today YYYY-MM-DD]
//   node scripts/translations.mjs request <tag> <out folder> [--register <file>] [--joins <file>] [--today YYYY-MM-DD]
//   node scripts/translations.mjs merge <tag> <returned .xlsx or .csv> [--register <file>] [--joins <file>] [--today YYYY-MM-DD]
//   node scripts/translations.mjs seed [--register <file>] [--joins <file>] [--today YYYY-MM-DD]
//   node scripts/translations.mjs draft <drafts .json> [--register <file>] [--joins <file>] [--today YYYY-MM-DD]
//   node scripts/translations.mjs check [--register <file>] [--joins <file>] [--today YYYY-MM-DD]
//
// Each reads the register, `shared/i18n/register.json` (or `--register`), and
// the joins of rows two tools share, `shared/i18n/joins.json` (or `--joins`),
// an absent joins file meaning none. The tools' rows are read from the tools
// themselves: the Finisher's from its translator's sheet, `sheetRows()`, each
// row saying whether it is drawn into the video, and its editions from
// `STAFF_ONLY_KEYS` (UVT-16); Name Graphics' from its own
// `src/i18n/sheet.ts`, `sheetRows()`, each row with its own `drawn`, every
// one shown in its one product (UVT-17). `--sources`, a JSON array of source
// rows, stands in for them, and `--drafts` for the seed's drafts, in tests.
//
// `refresh` rebuilds the register's English half from the rows and writes it,
// a new register where there is none. `request` does the same first, so a
// reviewed row whose English has since changed is asked for, then writes one
// language's change-only workbook, `translations-<tag>-<day>.xlsx`, into the
// folder, never over a file already there. `merge` refreshes too, so an
// answer is taken only against the English now, then merges a colleague's
// returned request: the language's sheet of an `.xlsx`, or a `.csv` saved from
// it. An answer is taken only where its row's messages and fingerprint are
// those it was asked for and its placeholders the English's, marked reviewed
// with the day; every other row is reported, and comments are printed, never
// stored. `seed` refreshes, then gives each of the Finisher's rows not yet
// translated a machine draft, its text and the English it was made from both
// read from the Finisher's frozen filled sheet, the evidence the register was
// seeded from on 2026-12-03 (decisions, 2026-12-03 and 2026-12-09), and each
// of Name Graphics' its draft in the frozen snapshot of VNG-4's tables
// (UVT-17). `draft` refreshes, then gives machine drafts, unreviewed, only to
// the rows a frozen drafts file names: a message a tool added after its seed,
// not yet translated (UVT-20); or one whose English has changed since a draft
// nobody reviewed, where the new draft was made from the English now (UVT-46).
// The file is kept beside the register in `seeds/`, as VNG-4's snapshot is, so
// a draft's evidence stays, and the colleagues' next request asks for them.
// Each refuses to drop every row of a tool that gives none, the sign of a
// broken source rather than a tool emptied. Every check comes before any
// write: a refusal writes nothing.
//
// Every write of the register also writes its tables, one per product and
// language, into `tables/` beside it (shared/i18n/tables.ts), and removes a
// table no longer given. The writes are all or none: the register and each
// changed table staged beside themselves, a request's workbook placed, the
// tables renamed into place, then the register; a failure removes what the
// run made and puts back each table it replaced, so the same command can be
// run again.
//
// `check`, in the root gate, writes nothing: it refuses an unsound register,
// or a table missing, different from the register's or not one of its, and
// reports, without failing, how far the register lags the tools' English now,
// so a tool's English edit never waits on the register (the owner's answer
// (b), decisions 2026-12-03).
//
// The register's code is shared/i18n's TypeScript, and the Finisher's words
// its own, loaded through Vite's module runner. Exit 0 done; 1 refused,
// nothing written; 2 a usage error.

import { closeSync, constants, copyFileSync, existsSync, linkSync, lstatSync, mkdirSync, openSync, readdirSync, readFileSync, realpathSync, renameSync, rmdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { Buffer } from 'node:buffer'
import { randomBytes } from 'node:crypto'
import { basename, dirname, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { isDeepStrictEqual, TextDecoder } from 'node:util'
import { runnerImport } from 'vite'

/** The repository's root: the default register and joins are read under it, and shared/i18n loaded from it. */
export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const REGISTER = 'shared/i18n/register.json'
const JOINS = 'shared/i18n/joins.json'
const OPTIONS = ['sources', 'drafts', 'register', 'joins', 'today']
/** Each command's count of positional arguments. */
const COMMANDS = /** @type {const} */ ({ refresh: 0, request: 2, merge: 2, seed: 0, draft: 1, check: 0 })
const USAGE = `usage:
  node scripts/translations.mjs refresh [--register <file>] [--joins <file>] [--today YYYY-MM-DD]
  node scripts/translations.mjs request <tag> <out folder> [--register <file>] [--joins <file>] [--today YYYY-MM-DD]
  node scripts/translations.mjs merge <tag> <returned .xlsx or .csv> [--register <file>] [--joins <file>] [--today YYYY-MM-DD]
  node scripts/translations.mjs seed [--register <file>] [--joins <file>] [--today YYYY-MM-DD]
  node scripts/translations.mjs draft <drafts .json> [--register <file>] [--joins <file>] [--today YYYY-MM-DD]
  node scripts/translations.mjs check [--register <file>] [--joins <file>] [--today YYYY-MM-DD]
In tests, --sources <rows.json> stands in for the tools' rows and, for seed, --drafts <drafts.json> for the tools' drafts.`

/** The Finisher's folder, whose words are read through Vite's module runner. */
const FINISHER = join(ROOT, 'finisher')

/**
 * The Finisher's filled sheet, from its folder: the colleagues' sheet of
 * 2026-10-18 with the machine drafts its tables shipped, frozen evidence the
 * seed reads and never writes (decisions, 2026-12-09).
 */
export const FILLED_SHEET = 'reviews/2026-10-18/VH-105-strings-filled.csv'

/** The filled sheet's English column, the English each draft was made from. */
export const SHEET_ENGLISH = 'English'

/** The filled sheet's column of each language's drafts, by its tag. */
export const SHEET_LANGUAGES = new Map([
  ['zh-Hans', 'Chinese (Simplified)'],
  ['ms-MY', 'Bahasa Malaysia'],
])

/** The tools' folders, each its own ledger's: the register, its tables and a request are never written inside one. */
const TOOL_FOLDERS = ['finisher', 'name-graphics']

/**
 * Refuses a write inside a tool's folder: a UVT run writes only what the
 * root's ledger owns. The nearest part of the path that exists is followed
 * to where it really is, through any link, and each folder from there up is
 * compared with each tool's folder by the file system's identity, not by
 * spelling, so neither a link, to a tool or to a folder deep in one, nor a
 * name in another case carries a write in. A link to nothing on the path is
 * refused: where it would lead cannot be told.
 *
 * @param {string} path
 * @param {string} what what would be written there
 * @throws {Refusal}
 */
function outsideTools(path, what) {
  /** @type {{ name: string, dev: number, ino: number }[]} */
  const tools = []
  for (const name of TOOL_FOLDERS) {
    const found = statSync(join(ROOT, name), { throwIfNoEntry: false })
    if (found) tools.push({ name, dev: found.dev, ino: found.ino })
  }
  let at = resolve(path)
  while (dirname(at) !== at && !entryAt(at)) at = dirname(at)
  /** @type {string} */
  let real
  try {
    real = realpathSync(at)
  } catch (error) {
    throw new Refusal(`${what} would be written in ${path}, through ${at}, which leads nowhere: ${error instanceof Error ? error.message : String(error)}`)
  }
  for (let each = real; ; each = dirname(each)) {
    /** @type {import('node:fs').Stats | undefined} */
    let found
    try {
      found = statSync(each, { throwIfNoEntry: false })
    } catch {
      found = undefined
    }
    const tool = found && tools.find(({ dev, ino }) => dev === found.dev && ino === found.ino)
    if (tool) throw new Refusal(`${what} would be written in ${path}, inside ${tool.name}/, which its own ledger owns: write it outside the tools' folders`)
    if (dirname(each) === each) return
  }
}

/**
 * The nearest part of a path that exists, followed through any link, and the
 * names after it that do not exist yet.
 *
 * @param {string} path
 * @returns {{ real: string, tail: string[] }}
 */
function located(path) {
  const whole = resolve(path)
  let at = whole
  while (dirname(at) !== at && !entryAt(at)) at = dirname(at)
  /** @type {string} */
  let real
  try {
    real = realpathSync(at)
  } catch {
    real = at
  }
  return { real, tail: relative(at, whole).split(sep).filter(Boolean) }
}

/**
 * What the file system knows a path by, through any link, whatever its
 * spelling; `null` where nothing is there.
 *
 * @param {string} path
 * @returns {string | null}
 */
function identityOf(path) {
  try {
    const found = statSync(path, { throwIfNoEntry: false })
    return found ? `${found.dev}:${found.ino}` : null
  } catch {
    return null
  }
}

/**
 * A name as a file system that ignores case and composition may take it.
 *
 * @param {string} name
 */
const folded = (name) => name.normalize('NFC').toUpperCase().toLowerCase()

/**
 * Whether one path is another or lies inside it. Where the folder exists,
 * each folder from the path's nearest existing part up is compared with it
 * by the file system's identity, so no spelling or link the file system
 * takes for it passes; where it does not, the two must share their nearest
 * existing folder and the path's names after it begin with the folder's, in
 * any case.
 *
 * @param {string} path
 * @param {string} folder
 * @returns {boolean}
 */
function within(path, folder) {
  const inner = located(path)
  const outer = located(folder)
  const target = identityOf(outer.real)
  if (target === null) return false
  if (outer.tail.length === 0) {
    for (let each = inner.real; ; each = dirname(each)) {
      if (identityOf(each) === target) return true
      if (dirname(each) === each) return false
    }
  }
  return identityOf(inner.real) === target && outer.tail.every((name, index) => inner.tail[index] !== undefined && folded(inner.tail[index]) === folded(name))
}

/**
 * Whether anything, a link to nothing among them, has the path's name.
 *
 * @param {string} path
 * @returns {boolean}
 */
function entryAt(path) {
  try {
    return lstatSync(path, { throwIfNoEntry: false }) !== undefined
  } catch {
    return false
  }
}

/** A refusal: the command stops with exit 1, having written nothing. */
export class Refusal extends Error {}

/** A usage error: the command stops with exit 2, the usage printed. */
export class UsageError extends Error {}

/**
 * The command line read: the command, its positional arguments and each
 * `--name value` option.
 *
 * @param {readonly string[]} argv the arguments after the script's path
 * @returns {{ command: keyof typeof COMMANDS, positional: string[], options: Record<string, string> }}
 * @throws {UsageError} for a command, option or count of arguments it does not take
 */
export function parseArgs(argv) {
  const [command = '', ...rest] = argv
  /** @type {string[]} */
  const positional = []
  /** @type {Record<string, string>} */
  const options = {}
  for (let i = 0; i < rest.length; i += 1) {
    const arg = rest[i] ?? ''
    if (!arg.startsWith('--')) {
      positional.push(arg)
      continue
    }
    const name = arg.slice(2)
    if (!OPTIONS.includes(name)) throw new UsageError(`unknown option --${name}`)
    const value = rest[i + 1]
    if (value === undefined || value.startsWith('--')) throw new UsageError(`--${name} needs a value`)
    if (name in options) throw new UsageError(`--${name} is given twice`)
    options[name] = value
    i += 1
  }
  if (!Object.hasOwn(COMMANDS, command)) throw new UsageError(`no command "${command}"`)
  const name = /** @type {keyof typeof COMMANDS} */ (command)
  const wanted = COMMANDS[name]
  if (positional.length !== wanted) throw new UsageError(`${name} takes ${wanted} argument(s), not ${positional.length}`)
  if (options.drafts !== undefined && name !== 'seed') throw new UsageError('--drafts is for seed alone')
  return { command: name, positional, options }
}

/**
 * The register as its file holds it: two-space JSON and a final newline, so
 * a change diffs line by line.
 *
 * @param {unknown} register
 * @returns {string}
 */
export function registerText(register) {
  return `${JSON.stringify(register, null, 2)}\n`
}

/**
 * A module of shared/i18n, through Vite's module runner; each caller below names its type.
 *
 * @param {string} name the file under shared/i18n
 * @returns {Promise<unknown>}
 */
async function load(name) {
  const { module } = await runnerImport(`/shared/i18n/${name}`, { root: ROOT, configFile: false, logLevel: 'error' })
  return module
}

/** @returns {Promise<typeof import('../shared/i18n/register')>} */
const loadRegister = async () => /** @type {typeof import('../shared/i18n/register')} */ (await load('register.ts'))

/** @returns {Promise<typeof import('../shared/i18n/request')>} */
const loadRequest = async () => /** @type {typeof import('../shared/i18n/request')} */ (await load('request.ts'))

/** @returns {Promise<typeof import('../shared/i18n/merge')>} */
const loadMerge = async () => /** @type {typeof import('../shared/i18n/merge')} */ (await load('merge.ts'))

/** @returns {Promise<typeof import('../shared/i18n/read-workbook')>} */
const loadReader = async () => /** @type {typeof import('../shared/i18n/read-workbook')} */ (await load('read-workbook.ts'))

/** @returns {Promise<typeof import('../shared/i18n/csv')>} */
const loadCsv = async () => /** @type {typeof import('../shared/i18n/csv')} */ (await load('csv.ts'))

/** @returns {Promise<typeof import('../shared/i18n/seed')>} */
const loadSeed = async () => /** @type {typeof import('../shared/i18n/seed')} */ (await load('seed.ts'))

/** @returns {Promise<typeof import('../shared/i18n/tables')>} */
const loadTables = async () => /** @type {typeof import('../shared/i18n/tables')} */ (await load('tables.ts'))

/**
 * What the root reads of the Finisher's translator's sheet, `src/i18n/sheet.ts`.
 *
 * @typedef {object} FinisherSheet
 * @property {() => FinisherRow[]} sheetRows a row per English message, in the table's order
 */

/**
 * One of the Finisher's rows as its sheet gives it.
 *
 * @typedef {object} FinisherRow
 * @property {string} key
 * @property {string} where where it shows
 * @property {string} english
 * @property {string} notes the translator's note
 * @property {unknown} [drawn] whether it is drawn into the video: a boolean, or the row is out of step
 */

/**
 * A module of the Finisher's, through Vite's module runner with the Finisher as its root.
 *
 * @param {string} path from the Finisher's folder, `/src/...`
 * @returns {Promise<Record<string, unknown>>}
 */
async function finisherModule(path) {
  const { module } = await runnerImport(path, { root: FINISHER, configFile: false, logLevel: 'error' })
  return /** @type {Record<string, unknown>} */ (module)
}

/**
 * What the root reads of the Finisher, each part on asking; a test gives its own.
 *
 * @typedef {object} Finisher
 * @property {() => Promise<FinisherSheet>} sheet its translator's sheet, `src/i18n/sheet.ts`
 * @property {() => Promise<unknown>} staff its staff edition's own keys, `STAFF_ONLY_KEYS`
 * @property {(path: string) => string | null} filled the filled sheet's text, by its path from the Finisher's folder
 */

/** @type {Finisher} */
const THE_FINISHER = {
  sheet: async () => /** @type {FinisherSheet} */ (/** @type {unknown} */ (await finisherModule('/src/i18n/sheet.ts'))),
  staff: async () => (await finisherModule('/src/config/staff-words.ts')).STAFF_ONLY_KEYS,
  filled: (path) => textOf(join(FINISHER, path)),
}

/**
 * A read of the Finisher, any fault in it, loading or extracting, a Refusal,
 * so `check` reports it and a write refuses it.
 *
 * @template T
 * @param {string} what
 * @param {() => Promise<T>} read
 * @returns {Promise<T>}
 * @throws {Refusal}
 */
async function fromFinisher(what, read) {
  try {
    return await read()
  } catch (error) {
    if (error instanceof Refusal) throw error
    throw new Refusal(`the Finisher's ${what} cannot be read: ${error instanceof Error ? error.message : String(error)}`)
  }
}

/**
 * The Finisher's rows as the register takes them, from its sheet's rows and
 * its staff words: each message with where it shows, its note and whether it
 * is drawn into the video, as its row says, the staff edition's own words
 * shown in that edition alone. `notes` names where the Finisher is out of
 * step with the register: a staff word that names no message, or a row that
 * does not say whether it is drawn, taken as not drawn. A write refuses them;
 * `check` reports them, so a key the Finisher renames never waits on the root.
 *
 * @param {readonly FinisherRow[]} rows the sheet's rows
 * @param {readonly string[]} staff the staff edition's own keys
 * @returns {{ rows: import('../shared/i18n/register').SourceRow[], notes: string[] }}
 */
export function finisherRows(rows, staff) {
  const keys = new Set(rows.map(({ key }) => key))
  const unsaid = rows.filter(({ drawn }) => typeof drawn !== 'boolean')
  const notes = [
    ...staff.filter((key) => !keys.has(key)).map((key) => `the Finisher's staff word ${key} is no message of its English table`),
    ...(unsaid.length === 0 ? [] : [`${unsaid.length} of the Finisher's rows, ${unsaid[0]?.key} the first, do not say whether they are drawn into the video`]),
  ]
  /** @type {import('../shared/i18n/register').Product[]} */
  const staffOnly = ['finisher-staff']
  /** @type {import('../shared/i18n/register').Product[]} */
  const both = ['finisher-staff', 'finisher-student']
  return {
    rows: rows.map(({ key, where, english, notes: note, drawn }) => ({
      tool: /** @type {const} */ ('finisher'),
      key,
      english,
      products: staff.includes(key) ? staffOnly : both,
      where,
      note,
      drawn: drawn === true,
    })),
    notes,
  }
}

/**
 * The Finisher's rows read from the Finisher: its sheet's rows and its staff
 * words through {@link finisherRows}.
 *
 * @param {Finisher} [finisher] given only by a test
 * @returns {Promise<{ rows: import('../shared/i18n/register').SourceRow[], notes: string[] }>}
 * @throws {Refusal} where the Finisher cannot be read
 */
export async function finisherSources(finisher = THE_FINISHER) {
  return fromFinisher('rows', async () => {
    const sheet = await finisher.sheet()
    const staff = await finisher.staff()
    if (!Array.isArray(staff) || staff.some((key) => typeof key !== 'string')) throw new Refusal("the Finisher's STAFF_ONLY_KEYS is not a list of keys")
    return finisherRows(sheet.sheetRows(), staff)
  })
}

/** Name Graphics' folder, whose words are read through Vite's module runner (UVT-17). */
const NAME_GRAPHICS = join(ROOT, 'name-graphics')

/**
 * What the root reads of Name Graphics: its rows for the register, `src/i18n/sheet.ts`'s `sheetRows()`; a test gives its own.
 *
 * @typedef {object} NameGraphics
 * @property {() => Promise<unknown>} rows its rows, as `sheetRows()` gives them
 */

/** @type {NameGraphics} */
const THE_NAME_GRAPHICS = {
  rows: async () => {
    const { module } = await runnerImport('/src/i18n/sheet.ts', { root: NAME_GRAPHICS, configFile: false, logLevel: 'error' })
    const { sheetRows } = /** @type {{ sheetRows?: unknown }} */ (module)
    if (typeof sheetRows !== 'function') throw new Refusal("Name Graphics' src/i18n/sheet.ts has no sheetRows()")
    return sheetRows()
  },
}

/**
 * Name Graphics' rows as the register takes them: each message with where it
 * shows, its note and its own `drawn`, shown in Name Graphics' one product.
 * `notes` names a row the register cannot take as given, one that is not
 * `{ key, where, english, notes, drawn }` with `drawn` true or false: a write
 * refuses it, `check` reports it, as for the Finisher's lists.
 *
 * @param {unknown} rows `sheetRows()`'s rows
 * @returns {{ rows: import('../shared/i18n/register').SourceRow[], notes: string[] }}
 */
export function nameGraphicsRows(rows) {
  if (!Array.isArray(rows)) return { rows: [], notes: ["Name Graphics' sheetRows() is not a list of rows"] }
  /** @type {import('../shared/i18n/register').SourceRow[]} */
  const taken = []
  /** @type {string[]} */
  const notes = []
  for (const [index, row] of rows.entries()) {
    const fields = row !== null && typeof row === 'object' ? /** @type {Record<string, unknown>} */ (row) : {}
    const { key, where, english, notes: note, drawn } = fields
    const label = `Name Graphics' row ${typeof key === 'string' ? key : index + 1} in its src/i18n/sheet.ts`
    if (typeof key !== 'string' || typeof where !== 'string' || typeof english !== 'string' || typeof note !== 'string') {
      notes.push(`${label} is not { key, where, english, notes, drawn }`)
      continue
    }
    if (typeof drawn !== 'boolean') {
      notes.push(`${label} has no drawn mark, true or false`)
      continue
    }
    taken.push({ tool: /** @type {const} */ ('name-graphics'), key, english, products: ['name-graphics'], where, note, drawn })
  }
  return { rows: taken, notes }
}

/**
 * Name Graphics' rows read from Name Graphics through {@link nameGraphicsRows}.
 *
 * @param {NameGraphics} [nameGraphics] given only by a test
 * @returns {Promise<{ rows: import('../shared/i18n/register').SourceRow[], notes: string[] }>}
 * @throws {Refusal} where Name Graphics cannot be read
 */
export async function nameGraphicsSources(nameGraphics = THE_NAME_GRAPHICS) {
  try {
    return nameGraphicsRows(await nameGraphics.rows())
  } catch (error) {
    if (error instanceof Refusal) throw error
    throw new Refusal(`Name Graphics' rows cannot be read: ${error instanceof Error ? error.message : String(error)}`)
  }
}

/** Name Graphics' drafts as VNG-4 shipped them, frozen beside the register: its tables at `48e8867a`, each draft with the English it was made from (UVT-17). */
const NAME_GRAPHICS_DRAFTS = 'shared/i18n/seeds/name-graphics-vng-4.json'

/**
 * Name Graphics' drafts in each of the languages, from the frozen snapshot
 * of the tables VNG-4 shipped, so a seed has them after Name Graphics reads
 * the register's tables in their place (VNG-12). A snapshot missing, not the
 * seed's drafts, holding another tool's or none for a language, is refused.
 *
 * @param {readonly string[]} languages
 * @param {string} [path] the snapshot, given only by a test
 * @returns {import('../shared/i18n/seed').Drafts[]}
 * @throws {Refusal}
 */
export function nameGraphicsDrafts(languages, path = join(ROOT, NAME_GRAPHICS_DRAFTS)) {
  const text = textOf(path)
  if (text === null) throw new Refusal(`Name Graphics' drafts ${path} do not exist`)
  const all = draftsOf(parsed(text, path), path)
  const other = all.find((each) => each.tool !== 'name-graphics')
  if (other) throw new Refusal(`${path} holds ${other.tool}'s drafts, not Name Graphics' alone`)
  return languages.map((tag) => {
    const found = all.filter((each) => each.tag === tag)
    if (found.length !== 1) throw new Refusal(`${path} holds ${found.length === 0 ? 'no' : 'more than one set of'} drafts for ${tag}`)
    return /** @type {import('../shared/i18n/seed').Drafts} */ (found[0])
  })
}

/**
 * Every tool's rows now, the Finisher's then Name Graphics', and where any is out of step.
 *
 * @param {Finisher} [finisher] given only by a test
 * @param {NameGraphics} [nameGraphics] given only by a test
 * @returns {Promise<{ rows: import('../shared/i18n/register').SourceRow[], notes: string[] }>}
 * @throws {Refusal} where a tool cannot be read
 */
export async function toolSources(finisher = THE_FINISHER, nameGraphics = THE_NAME_GRAPHICS) {
  const fromFinisher = await finisherSources(finisher)
  const fromNameGraphics = await nameGraphicsSources(nameGraphics)
  return { rows: [...fromFinisher.rows, ...fromNameGraphics.rows], notes: [...fromFinisher.notes, ...fromNameGraphics.notes] }
}

/**
 * Every tool's drafts in each of the languages, the Finisher's then Name Graphics', in the order a seed takes them.
 *
 * @param {readonly string[]} languages
 * @param {Finisher} [finisher] given only by a test
 * @param {string} [snapshot] Name Graphics' drafts, given only by a test
 * @returns {Promise<import('../shared/i18n/seed').Drafts[]>}
 * @throws {Refusal}
 */
export async function toolDrafts(languages, finisher = THE_FINISHER, snapshot = join(ROOT, NAME_GRAPHICS_DRAFTS)) {
  return [...(await finisherDrafts(languages, finisher)), ...nameGraphicsDrafts(languages, snapshot)]
}

/**
 * One column of a sheet by its heading, each row's cell by its key; refused
 * where the sheet has no such column or holds a key twice.
 *
 * @param {readonly (readonly string[])[]} cells the sheet, its first row the headings
 * @param {string} heading
 * @returns {Map<string, string>}
 * @throws {Refusal}
 */
function sheetColumn(cells, heading) {
  const [headings = [], ...rows] = cells
  const keyAt = headings.indexOf('key')
  const at = headings.indexOf(heading)
  if (keyAt < 0 || at < 0) throw new Refusal(`the Finisher's filled sheet ${FILLED_SHEET} has no "key" or "${heading}" column`)
  /** @type {Map<string, string>} */
  const column = new Map()
  for (const row of rows) {
    const key = row[keyAt]
    if (!key) continue
    if (column.has(key)) throw new Refusal(`the Finisher's filled sheet ${FILLED_SHEET} holds ${key} twice`)
    column.set(key, row[at] ?? '')
  }
  return column
}

/**
 * The Finisher's machine drafts in each of the languages, and the English
 * each was made from, all read from its frozen filled sheet, which holds the
 * drafts its tables shipped (decisions, 2026-12-09). A language the sheet has
 * no column for is refused; `seed` refuses a draft missing, blank or naming
 * no row, so once the Finisher's keys move on from the sheet's it refuses:
 * it has seeded the register, and the colleagues' reviews carry it on.
 *
 * @param {readonly string[]} languages
 * @param {Finisher} [finisher] given only by a test
 * @returns {Promise<import('../shared/i18n/seed').Drafts[]>}
 * @throws {Refusal}
 */
export async function finisherDrafts(languages, finisher = THE_FINISHER) {
  return fromFinisher('drafts', async () => {
    const text = finisher.filled(FILLED_SHEET)
    if (text === null) throw new Refusal(`the Finisher's filled sheet ${FILLED_SHEET} does not exist`)
    const { parseCsv } = await loadCsv()
    const cells = parseCsv(text)
    const madeFrom = sheetColumn(cells, SHEET_ENGLISH)
    return languages.map((tag) => {
      const heading = SHEET_LANGUAGES.get(tag)
      if (heading === undefined) throw new Refusal(`the Finisher's filled sheet has no column for ${tag}`)
      return { tool: /** @type {const} */ ('finisher'), tag, texts: sheetColumn(cells, heading), madeFrom }
    })
  })
}

/** UTF-8 read strictly: a byte that is not UTF-8 is a fault, never a replacement character. */
const UTF8 = new TextDecoder('utf-8', { fatal: true })

/**
 * Why a path that could not be read is not simply absent, or `null` where
 * nothing is there and its folder is: a link to nothing, or a folder that is
 * not there, is never taken for no file.
 *
 * @param {string} path
 * @returns {string | null}
 */
function notAbsent(path) {
  try {
    if (lstatSync(path, { throwIfNoEntry: false })) return 'it is a link to nothing'
    return statSync(dirname(path)).isDirectory() ? null : `${dirname(path)} is not a folder`
  } catch (error) {
    return `${dirname(path)} cannot be reached: ${error instanceof Error ? error.message : String(error)}`
  }
}

/**
 * A file's text, or `null` where there is none; a file that is there but
 * cannot be read, a path through a file, a link to nothing, a folder not
 * there, or bytes that are not UTF-8, are refused, never taken for none or
 * changed.
 *
 * @param {string} path
 * @returns {string | null}
 */
function textOf(path) {
  /** @type {Buffer} */
  let bytes
  try {
    bytes = readFileSync(path)
  } catch (error) {
    if (/** @type {NodeJS.ErrnoException} */ (error).code === 'ENOENT') {
      const why = notAbsent(path)
      if (why === null) return null
      throw new Refusal(`${path} cannot be read: ${why}`)
    }
    throw new Refusal(`${path} cannot be read: ${error instanceof Error ? error.message : String(error)}`)
  }
  try {
    return UTF8.decode(bytes)
  } catch {
    throw new Refusal(`${path} is not UTF-8 text`)
  }
}

/**
 * The file a path names, a symbolic link followed, so the register is read
 * and replaced in the one place; a link to nothing is refused.
 *
 * @param {string} path
 * @returns {string}
 */
function fileOf(path) {
  if (!lstatSync(path, { throwIfNoEntry: false })?.isSymbolicLink()) return path
  try {
    return realpathSync(path)
  } catch (error) {
    throw new Refusal(`${path} is a link to nothing: ${error instanceof Error ? error.message : String(error)}`)
  }
}

/**
 * A clean-up whose own failure is not reported: a fault already on its way is.
 *
 * @param {() => void} step
 */
function quietly(step) {
  try {
    step()
  } catch {
    // Left behind: the first fault is the one to report.
  }
}

/**
 * JSON parsed, a fault refused, naming the file.
 *
 * @param {string} text
 * @param {string} path
 * @returns {unknown}
 */
function parsed(text, path) {
  try {
    return JSON.parse(text)
  } catch (error) {
    throw new Refusal(`${path} is not JSON: ${error instanceof Error ? error.message : String(error)}`)
  }
}

/**
 * The file operations a run's writes use; a test gives its own to make one fail.
 *
 * @typedef {object} Io
 * @property {(fd: number, data: string | Uint8Array) => void} write
 * @property {(from: string, to: string) => void} rename
 * @property {(path: string) => void} remove a file removed, an absent one no fault
 */

/** @type {Io} */
const FILES = { write: writeFileSync, rename: renameSync, remove: (path) => rmSync(path, { force: true }) }

/**
 * Data written to a new temporary file beside `path`, its name unique to the
 * run, created exclusively; a failure in the write or the close removes it.
 *
 * @param {string} path the file the temporary one stands in for
 * @param {string | Uint8Array} data
 * @param {Partial<Io>} [io] given only by a test
 * @returns {string} the temporary file's path
 */
export function stage(path, data, io = {}) {
  const { write, remove } = { ...FILES, ...io }
  const temporary = `${path}.${process.pid}-${randomBytes(4).toString('hex')}.tmp`
  const fd = openSync(temporary, 'wx')
  try {
    write(fd, data)
  } catch (error) {
    quietly(() => closeSync(fd))
    quietly(() => remove(temporary))
    throw error
  }
  try {
    closeSync(fd)
  } catch (error) {
    quietly(() => remove(temporary))
    throw error
  }
  return temporary
}

/**
 * A new file written whole, never over one already there, even one made a
 * moment ago: staged, then linked to its own name, which fails where the name
 * is taken; where links are not to be had, copied exclusively. Any failure
 * after it is placed, its staged copy not removed among them, takes it back.
 *
 * @param {string} path
 * @param {Uint8Array} bytes
 * @param {Partial<Io>} [io] given only by a test
 * @throws {Refusal} where the file exists
 */
export function writeNew(path, bytes, io = {}) {
  const { remove } = { ...FILES, ...io }
  const temporary = stage(path, bytes, io)
  let placed = false
  try {
    try {
      linkSync(temporary, path)
    } catch (error) {
      if (/** @type {NodeJS.ErrnoException} */ (error).code === 'EEXIST') throw error
      copyFileSync(temporary, path, constants.COPYFILE_EXCL)
    }
    placed = true
    remove(temporary)
  } catch (error) {
    if (placed) quietly(() => remove(path))
    quietly(() => remove(temporary))
    if (/** @type {NodeJS.ErrnoException} */ (error).code === 'EEXIST') throw new Refusal(`${path} exists already: move it, or ask into another folder`)
    throw error
  }
}

/**
 * The table files a register gives that are not as it gives them, byte for
 * byte: each one missing or different, by its path and text, and each other
 * file in the folder named as a table is, a spelling that differs only in
 * case among them. The folder may be absent: every table is then missing. A
 * table that is a link or not a file is refused, so a write never replaces a
 * link with a file, nor a rollback. So is a missing table whose name the file
 * system takes for an entry already there, as one that ignores case or
 * composition may, unless that entry is a stale table to be removed first.
 *
 * @param {string} folder
 * @param {readonly import('../shared/i18n/tables').TableFile[]} files
 * @param {(name: string) => boolean} isTable whether a file name is a table's, `isTableName`
 * @returns {{ differ: { path: string, text: string, missing: boolean }[], extra: string[] }} `extra` by name
 * @throws {Refusal} where the folder or a table cannot be read
 */
export function tablesAgainst(folder, files, isTable) {
  /** @type {string[]} */
  let names = []
  if (lstatSync(folder, { throwIfNoEntry: false })) {
    try {
      names = readdirSync(folder)
    } catch (error) {
      throw new Refusal(`${folder} cannot be read as a folder: ${error instanceof Error ? error.message : String(error)}`)
    }
  }
  const tables = names.filter(isTable)
  for (const name of tables) {
    const entry = lstatSync(join(folder, name))
    if (!entry.isFile()) throw new Refusal(`${join(folder, name)} is named as a table but is ${entry.isSymbolicLink() ? 'a link' : 'not a file'}: a table is a file of its own, written in place`)
  }
  const wanted = new Set(files.map(({ name }) => name))
  const extra = tables.filter((name) => !wanted.has(name)).sort()
  /** @type {{ path: string, text: string, missing: boolean }[]} */
  const differ = []
  for (const { name, text } of files) {
    const path = join(folder, name)
    if (!names.includes(name)) {
      const taken = lstatSync(path, { throwIfNoEntry: false })
      if (taken) {
        const same = (/** @type {string} */ other) => {
          const entry = lstatSync(join(folder, other))
          return entry.dev === taken.dev && entry.ino === taken.ino
        }
        // Only one name in the folder, a stale table's, may have the entry: the new table would take the place of any other.
        const by = names.filter(same)
        const [only] = by
        if (by.length !== 1 || only === undefined || !extra.includes(only))
          throw new Refusal(
            `${path} is missing, but the file system takes its name for ${by.length === 0 ? 'an entry already there' : by.map((each) => join(folder, each)).join(' and ')}, ${by.length > 1 ? 'an entry with more than one name' : 'which is no table of the register'}, not to be replaced: move it, then run refresh`,
          )
      }
      differ.push({ path, text, missing: true })
      continue
    }
    /** @type {Buffer} */
    let bytes
    try {
      bytes = readFileSync(path)
    } catch (error) {
      throw new Refusal(`${path} cannot be read: ${error instanceof Error ? error.message : String(error)}`)
    }
    if (!bytes.equals(Buffer.from(text, 'utf8'))) differ.push({ path, text, missing: false })
  }
  return { differ, extra }
}

/**
 * A file moved aside beside itself, under a hidden name no table has, so a
 * failure can rename it back whole, its mode and every byte as they were;
 * `null` where nothing has the name.
 *
 * @param {string} path
 * @param {Io['rename']} rename
 * @returns {string | null} where it was moved
 */
function aside(path, rename) {
  if (!entryAt(path)) return null
  const backup = join(dirname(path), `.${basename(path)}.${process.pid}-${randomBytes(4).toString('hex')}.before`)
  rename(path, backup)
  return backup
}

/**
 * A run's writes, all or none: the register's new text and each changed
 * table staged beside themselves, the workbook placed, the stale tables
 * moved aside, each table there before moved aside and the new one renamed
 * into its place, then the register renamed into place, and only then what
 * was moved aside removed. A failure removes what was staged, the workbook
 * this run placed, each table it put in place and each folder it made, where
 * nothing else is in it, and renames back what it moved aside, so the same command can be run again once the cause is
 * cleared; a table it cannot rename back is named in the fault, with where
 * it is kept.
 *
 * @param {{ registerPath: string, text: string | null, workbook?: { out: string, bytes: Uint8Array }, tables?: { write: readonly { path: string, text: string }[], remove: readonly string[] } }} writes `text` null where the register is unchanged
 * @param {Partial<Io>} [io] given only by a test
 * @returns {{ kept: string[] }} the tables moved aside that could not then be removed, left for a person to remove
 */
export function commit({ registerPath, text, workbook, tables = { write: [], remove: [] } }, io = {}) {
  const { rename, remove } = { ...FILES, ...io }
  if (workbook !== undefined && (typeof workbook.out !== 'string' || !(workbook.bytes instanceof Uint8Array)))
    throw new TypeError('commit: a workbook needs both its path and its bytes')
  /** @type {string | null} */
  let staged = null
  /** @type {{ path: string, temporary: string | null }[]} */
  const stagedTables = []
  /** @type {{ path: string, backup: string | null, placed: boolean }[]} */
  const moved = []
  /** @type {{ first: string, last: string }[]} */
  const made = []
  /** @param {string} path a file whose folder is made, with any above it, where missing */
  const folderFor = (path) => {
    const first = mkdirSync(dirname(path), { recursive: true })
    if (first !== undefined) made.push({ first, last: dirname(path) })
  }
  let placed = false
  try {
    if (text !== null) {
      folderFor(registerPath)
      staged = stage(registerPath, text, io)
    }
    for (const table of tables.write) {
      folderFor(table.path)
      stagedTables.push({ path: table.path, temporary: stage(table.path, table.text, io) })
    }
    if (workbook !== undefined) {
      try {
        folderFor(workbook.out)
      } catch (error) {
        throw new Refusal(`${dirname(workbook.out)} cannot be made a folder: ${error instanceof Error ? error.message : String(error)}`)
      }
      writeNew(workbook.out, workbook.bytes, io)
      placed = true
    }
    // The stale tables go first: on a file system that ignores case, a stale
    // spelling of a table is the table's own file, and the new one is then
    // renamed into its place, never removed after it.
    for (const path of tables.remove) {
      const entry = { path, backup: /** @type {string | null} */ (null), placed: false }
      moved.push(entry)
      entry.backup = aside(path, rename)
    }
    for (const table of stagedTables) {
      const entry = { path: table.path, backup: /** @type {string | null} */ (null), placed: false }
      moved.push(entry)
      entry.backup = aside(table.path, rename)
      rename(/** @type {string} */ (table.temporary), table.path)
      table.temporary = null
      entry.placed = true
    }
    if (staged !== null) rename(staged, registerPath)
  } catch (error) {
    /** @type {string[]} */
    const lost = []
    for (const { path, backup, placed: put } of moved.reverse()) {
      try {
        if (put) remove(path)
        if (backup !== null) rename(backup, path)
      } catch (undo) {
        lost.push(`${path}${backup === null ? '' : `, kept as ${backup}`} (${undo instanceof Error ? undo.message : String(undo)})`)
      }
    }
    for (const { temporary } of stagedTables) if (temporary !== null) quietly(() => remove(temporary))
    if (placed && workbook !== undefined) quietly(() => remove(workbook.out))
    if (staged !== null) quietly(() => remove(/** @type {string} */ (staged)))
    // Each folder the run made goes too, deepest first, where nothing else is in it.
    for (const { first, last } of made.reverse())
      for (let each = last; ; each = dirname(each)) {
        try {
          rmdirSync(each)
        } catch {
          break
        }
        if (each === first || dirname(each) === each) break
      }
    if (lost.length > 0 && error instanceof Error) error.message = `${error.message}; and these tables could not be put back: ${lost.join('; ')}`
    throw error
  }
  /** @type {string[]} */
  const kept = []
  for (const { backup } of moved) {
    if (backup === null) continue
    try {
      remove(backup)
    } catch {
      kept.push(backup)
    }
  }
  return { kept }
}

/**
 * A returned request's rows, read before anything is written: the sheet
 * named by the language in an `.xlsx`, with its cells that are not typed
 * text, or the whole of a `.csv`, which must be UTF-8 and keeps no cell's
 * type.
 *
 * @param {string} path
 * @param {string} tag
 * @returns {Promise<{ rows: string[][], untyped: readonly import('../shared/i18n/read-workbook').Untyped[] }>}
 * @throws {Refusal} for a file that is not there, not read, of another kind, or without the language's sheet
 */
async function returnedRows(path, tag) {
  const kind = /\.(xlsx|csv)$/i.exec(path)?.[1]?.toLowerCase()
  if (!kind) throw new Refusal(`${path} is neither an .xlsx nor a .csv: send back the request's workbook, or a .csv saved from its ${tag} sheet`)
  if (kind === 'csv') {
    const text = textOf(path)
    if (text === null) throw new Refusal(`${path} does not exist`)
    const { csvRows } = await loadMerge()
    return { rows: csvRows(text), untyped: [] }
  }
  /** @type {Buffer} */
  let bytes
  try {
    bytes = readFileSync(path)
  } catch (error) {
    throw new Refusal(`${path} cannot be read: ${error instanceof Error ? error.message : String(error)}`)
  }
  const { readWorkbook } = await loadReader()
  /** @type {import('../shared/i18n/read-workbook').ReadSheet[]} */
  let sheets
  try {
    sheets = readWorkbook(bytes)
  } catch (error) {
    throw new Refusal(`${path} cannot be read as a workbook: ${error instanceof Error ? error.message : String(error)}`)
  }
  const sheet = sheets.find((each) => each.name === tag)
  if (!sheet) throw new Refusal(`${path} has no sheet ${tag}, only ${sheets.map((each) => each.name).join(', ') || 'none'}: is it the ${tag} request?`)
  return { rows: sheet.rows.map((row) => [...row]), untyped: sheet.untyped }
}

/**
 * A merge: the returned answers taken into the refreshed register and the
 * result judged sound, nothing written; the register and the lines it
 * reports. Comments are printed here and never stored.
 *
 * @param {import('../shared/i18n/register').Register} refreshed the register refreshed from the tools' rows now
 * @param {{ file: string, tag: string, returned: Awaited<ReturnType<typeof returnedRows>>, today: string }} what
 * @returns {Promise<{ register: import('../shared/i18n/register').Register, summary: string, lines: string[] }>}
 * @throws {Refusal}
 */
async function merged(refreshed, { file, tag, returned, today }) {
  const { answersOf, merge } = await loadMerge()
  /** @type {ReturnType<typeof merge>} */
  let result
  try {
    result = merge(refreshed, tag, answersOf(returned.rows, returned.untyped), today)
  } catch (error) {
    throw new Refusal(`${file}: ${error instanceof Error ? error.message : String(error)}`)
  }
  const { taken, replaced, already, pending, refused, comments } = result.report
  return {
    register: result.register,
    summary: `merge: ${file}: ${tag}: ${taken.length} taken, ${replaced.length} replaced, ${already.length} already so, ${pending.length} left blank, ${refused.length} refused`,
    lines: [
      ...replaced.map(({ id, line, before: was }) => `  replaced, row ${line}, ${id}: it was ${JSON.stringify(was)}`),
      ...already.map(({ id, line, reviewed }) => `  already so, row ${line}, ${id}: its review of ${reviewed} kept`),
      ...pending.map(
        ({ id, line, reviewed, changed }) =>
          `  left blank, row ${line}, ${id}: ${reviewed === null ? 'asked again next time' : `its review of ${reviewed} stands`}${changed === null ? '' : `; changed while out for translation, the English now ${JSON.stringify(changed)}`}`,
      ),
      ...refused.map(({ id, line, why, detail }) => `  refused, row ${line}, ${id || '(no key)'}: ${why}: ${detail}`),
      ...comments.map(({ id, line, text: comment }) => `  comment, row ${line}, ${id || '(no key)'}: ${JSON.stringify(comment)}`),
    ],
  }
}

/**
 * The seed: each set of drafts given to the register's rows not yet
 * translated, nothing written; the register and the lines it reports.
 *
 * @param {import('../shared/i18n/register').Register} refreshed
 * @param {readonly import('../shared/i18n/seed').Drafts[]} drafts
 * @returns {Promise<{ register: import('../shared/i18n/register').Register, lines: string[] }>}
 * @throws {Refusal}
 */
async function seeded(refreshed, drafts) {
  const { seed } = await loadSeed()
  let register = refreshed
  /** @type {string[]} */
  const lines = []
  for (const each of drafts) {
    /** @type {ReturnType<typeof seed>} */
    let result
    try {
      result = seed(register, each)
    } catch (error) {
      throw new Refusal(error instanceof Error ? error.message : String(error))
    }
    register = result.register
    const { seeded: given, outdated, kept } = result.report
    lines.push(`seed: ${each.tool} ${each.tag}: ${given.length} drafts taken, ${outdated.length} of them made from English changed since; ${kept.length} rows already translated, kept`)
  }
  return { register, lines }
}

/**
 * The drafts a frozen drafts file names, given to the register's rows not yet
 * translated (UVT-20) or whose unreviewed draft is out of date (UVT-46), nothing written; the register and the lines it reports.
 *
 * @param {import('../shared/i18n/register').Register} refreshed
 * @param {readonly import('../shared/i18n/seed').Drafts[]} drafts
 * @returns {Promise<{ register: import('../shared/i18n/register').Register, lines: string[] }>}
 * @throws {Refusal}
 */
async function drafted(refreshed, drafts) {
  const { draft } = await loadSeed()
  let register = refreshed
  /** @type {string[]} */
  const lines = []
  for (const each of drafts) {
    /** @type {ReturnType<typeof draft>} */
    let result
    try {
      result = draft(register, each)
    } catch (error) {
      throw new Refusal(error instanceof Error ? error.message : String(error))
    }
    register = result.register
    const { seeded: given, outdated, kept } = result.report
    lines.push(`draft: ${each.tool} ${each.tag}: ${given.length} drafts taken, ${outdated.length} of them made from English changed since; ${kept.length} rows already translated, kept`)
  }
  return { register, lines }
}

/**
 * The seed's drafts from `--drafts`, or a frozen drafts file for `draft`: a
 * JSON array of `{ tool, tag, texts, madeFrom }`, the last two objects by key.
 * Where `strict`, as for `draft`, a value that is not text refuses the file
 * rather than being passed over, so a malformed file writes nothing (UVT-20).
 *
 * @param {unknown} value
 * @param {string} path
 * @param {boolean} [strict]
 * @returns {import('../shared/i18n/seed').Drafts[]}
 * @throws {Refusal}
 */
function draftsOf(value, path, strict = false) {
  const record = (/** @type {unknown} */ field) => field !== null && typeof field === 'object' && !Array.isArray(field)
  if (!Array.isArray(value)) throw new Refusal(`${path} is not a list of drafts`)
  return value.map((each, at) => {
    if (!record(each) || !record(each.texts) || !record(each.madeFrom) || typeof each.tool !== 'string' || typeof each.tag !== 'string')
      throw new Refusal(`${path}: drafts ${at} is not { tool, tag, texts, madeFrom }`)
    if (strict)
      for (const field of /** @type {const} */ (['texts', 'madeFrom'])) {
        const bad = Object.entries(each[field]).find((entry) => typeof entry[1] !== 'string')
        if (bad) throw new Refusal(`${path}: drafts ${at} has ${field}.${bad[0]} that is not text`)
      }
    const strings = (/** @type {object} */ map) => new Map(Object.entries(map).filter((entry) => typeof entry[1] === 'string'))
    return { tool: each.tool, tag: each.tag, texts: strings(each.texts), madeFrom: strings(each.madeFrom) }
  })
}

/**
 * One command run; returns the lines it reports.
 *
 * @param {readonly string[]} argv
 * @param {string} [cwd] the folder relative paths are read from
 * @param {{ finisher?: Finisher, nameGraphics?: NameGraphics, snapshot?: string }} [tools] the tools and Name Graphics' drafts, given only by a test
 * @returns {Promise<string[]>}
 * @throws {UsageError | Refusal}
 */
export async function run(argv, cwd = process.cwd(), tools = {}) {
  const { command, positional, options } = parseArgs(argv)
  const at = (/** @type {string} */ path) => resolve(cwd, path)
  const model = await loadRegister()

  const registerPath = fileOf(options.register ? at(options.register) : join(ROOT, REGISTER))
  const tablesFolder = join(dirname(registerPath), 'tables')
  if (within(registerPath, tablesFolder)) throw new Refusal(`${registerPath} is where its own tables go, the folder "tables" beside it: name the register otherwise`)
  if (command !== 'check') {
    outsideTools(registerPath, 'the register')
    outsideTools(tablesFolder, 'its tables')
  }
  const before = textOf(registerPath)
  if (before === null && command !== 'refresh' && command !== 'seed') throw new Refusal(`${registerPath} does not exist: run refresh or seed to make it`)
  const current = before === null ? model.emptyRegister(model.LANGUAGES) : parsed(before, registerPath)
  const unsound = model.problems(current)
  if (unsound.length > 0) throw new Refusal(`${registerPath} is unsound: ${unsound.slice(0, 3).join('; ')}`)
  const register = /** @type {import('../shared/i18n/register').Register} */ (current)
  const joinsPath = options.joins ? at(options.joins) : join(ROOT, JOINS)
  const joinsText = textOf(joinsPath)
  const joins = /** @type {import('../shared/i18n/register').Joins} */ (joinsText === null ? {} : parsed(joinsText, joinsPath))
  const today = options.today ?? model.day(new Date())

  /**
   * The tools' rows now, and where the root's lists are out of step with them.
   *
   * @returns {Promise<{ rows: import('../shared/i18n/register').SourceRow[], notes: string[] }>}
   */
  const sourcesNow = async () => {
    if (!options.sources) return toolSources(tools.finisher, tools.nameGraphics)
    const sourcesPath = at(options.sources)
    const sourcesText = textOf(sourcesPath)
    if (sourcesText === null) throw new Refusal(`${sourcesPath} does not exist`)
    return { rows: /** @type {import('../shared/i18n/register').SourceRow[]} */ (parsed(sourcesText, sourcesPath)), notes: [] }
  }
  /**
   * The register refreshed from the tools' rows; refused where a tool that had rows gives none.
   *
   * @param {readonly import('../shared/i18n/register').SourceRow[]} sources
   * @returns {ReturnType<typeof model.refresh>}
   */
  const refreshed = (sources) => {
    /** @type {ReturnType<typeof model.refresh>} */
    let after
    try {
      after = model.refresh(register, sources, joins, today)
    } catch (error) {
      throw new Refusal(error instanceof Error ? error.message : String(error))
    }
    const given = new Set(sources.map((source) => source.tool))
    const silent = [...new Set(register.rows.flatMap((row) => row.uses.map((use) => use.tool)))].filter((tool) => !given.has(tool))
    if (silent.length > 0) throw new Refusal(`${silent.join(', ')} gives no rows, so all of its rows would be dropped: is its source broken?`)
    return after
  }
  const { tablesOf, isTableName } = await loadTables()
  /**
   * Whether a register says what the one read says, whatever its layout or the order of its members.
   *
   * @param {import('../shared/i18n/register').Register} other
   */
  const sameAsRead = (other) => isDeepStrictEqual(JSON.parse(registerText(other)), register)

  if (command === 'check') {
    const { differ, extra } = tablesAgainst(tablesFolder, tablesOf(register), isTableName)
    if (differ.length > 0 || extra.length > 0) {
      const named = [
        ...differ.map(({ path, missing }) => `${path} ${missing ? 'is missing' : 'differs from the register'}`),
        ...extra.map((name) => `${join(tablesFolder, name)} is no table of the register`),
      ]
      throw new Refusal(`the tables are out of step with the register: ${named.slice(0, 5).join('; ')}${named.length > 5 ? `; and ${named.length - 5} more` : ''}: run refresh to write them`)
    }
    const head = `check: ${registerPath}: sound, ${register.rows.length} rows; ${tablesOf(register).length} tables, each as the register gives it`
    // The lag is reported, never a failure: a tool's English edit never waits on the register.
    // A source's notes are said whether or not the refresh then succeeds: a joined row the register cannot take is named where it is wrong.
    /** @type {string[]} */
    let noted = []
    try {
      const { rows, notes } = await sourcesNow()
      noted = notes.map((note) => `check: ${note}: every write refuses until it is mended`)
      const { register: next, report } = refreshed(rows)
      const { added, carried, changed, dropped } = report
      return [
        head,
        ...noted,
        !sameAsRead(next)
          ? `check: the register lags the tools' English: ${added.length} to add, ${carried.length} to carry, ${changed.length} changed, ${dropped.length} to drop; run refresh to take them in`
          : "check: the register is in step with the tools' English",
      ]
    } catch (error) {
      if (!(error instanceof Refusal)) throw error
      return [head, ...noted, `check: the register cannot be refreshed from the tools' English now, and every write refuses until it can: ${error.message}`]
    }
  }

  const { rows: sources, notes } = await sourcesNow()
  if (notes.length > 0) throw new Refusal(`${notes.join('; ')}: mend each at its source first: Name Graphics' rows in its src/i18n/sheet.ts; the Finisher's rows in its src/i18n/sheet.ts and its staff words in its src/config/staff-words.ts`)

  const [tag = '', second = ''] = positional
  if ((command === 'request' || command === 'merge') && !register.languages.includes(tag)) throw new Refusal(`the register does not translate into ${tag}`)
  const folder = at(second)
  const out = join(folder, `translations-${tag}-${today}.xlsx`)
  if (command === 'request') {
    outsideTools(out, 'the request')
    for (const [place, what] of /** @type {const} */ ([[tablesFolder, 'the register\'s tables'], [registerPath, 'the register']]))
      if (within(folder, place)) throw new Refusal(`${folder} is ${what} or inside it: ask into a folder of its own`)
    if (existsSync(folder) && !statSync(folder).isDirectory()) throw new Refusal(`${folder} is not a folder`)
    if (existsSync(out)) throw new Refusal(`${out} exists already: move it, or ask into another folder`)
  }
  const returned = command === 'merge' ? await returnedRows(at(second), tag) : { rows: [], untyped: [] }
  /** @type {import('../shared/i18n/seed').Drafts[]} */
  let drafts = []
  if (command === 'seed') {
    if (options.drafts) {
      const draftsPath = at(options.drafts)
      const draftsText = textOf(draftsPath)
      if (draftsText === null) throw new Refusal(`${draftsPath} does not exist`)
      drafts = draftsOf(parsed(draftsText, draftsPath), draftsPath)
    } else drafts = await toolDrafts(register.languages, tools.finisher, tools.snapshot)
  } else if (command === 'draft') {
    const draftsPath = at(tag)
    const draftsText = textOf(draftsPath)
    if (draftsText === null) throw new Refusal(`${draftsPath} does not exist`)
    drafts = draftsOf(parsed(draftsText, draftsPath), draftsPath, true)
    if (drafts.length === 0) throw new Refusal(`${draftsPath} holds no drafts`)
  }

  const after = refreshed(sources)
  const { added, carried, changed, dropped } = after.report

  let result = after.register
  /** @type {string | null} */
  let summary = null
  /** @type {string[]} */
  let details = []
  if (command === 'merge') {
    const done = await merged(after.register, { file: at(second), tag, returned, today })
    result = done.register
    summary = done.summary
    details = done.lines
  } else if (command === 'seed') {
    const done = await seeded(after.register, drafts)
    result = done.register
    details = done.lines
  } else if (command === 'draft') {
    const done = await drafted(after.register, drafts)
    result = done.register
    details = done.lines
  }
  const unsoundAfter = model.problems(result)
  if (unsoundAfter.length > 0) throw new Refusal(`the run would make the register unsound: ${unsoundAfter.slice(0, 3).join('; ')}`)
  const text = registerText(result)
  const moved = text !== before
  const refreshMoved = before === null || !sameAsRead(after.register)
  const { differ, extra } = tablesAgainst(tablesFolder, tablesOf(result), isTableName)
  const tables = { write: differ.map(({ path, text: table }) => ({ path, text: table })), remove: extra.map((name) => join(tablesFolder, name)) }
  const lines = [
    `refresh: ${registerPath}: ${after.register.rows.length} rows; ${added.length} added, ${carried.length} carried, ${changed.length} changed, ${dropped.length} dropped${refreshMoved ? '' : '; unchanged'}`,
    ...dropped.map((id) => `  dropped: ${id}`),
    ...(summary === null ? [] : [`${summary}; the register ${moved ? 'written' : 'unchanged'}`]),
    ...details,
    ...(tables.write.length + tables.remove.length > 0 ? [`tables: ${tablesFolder}: ${tables.write.length} written, ${tables.remove.length} removed`] : []),
  ]

  /** @param {{ kept: string[] }} done */
  const leftOver = ({ kept }) => kept.map((path) => `  kept: ${path}, a table this run moved aside, which could not then be removed: remove it by hand`)
  if (command !== 'request') return [...lines, ...leftOver(commit({ registerPath, text: moved ? text : null, tables }))]
  const { requestRows, requestWorkbook } = await loadRequest()
  const asked = requestRows(result, tag).length - 1
  /** @type {Uint8Array} */
  let bytes
  try {
    bytes = requestWorkbook(result, tag)
  } catch (error) {
    throw new Refusal(`the ${tag} request cannot be written: ${error instanceof Error ? error.message : String(error)}`)
  }
  const done = commit({ registerPath, text: moved ? text : null, workbook: { out, bytes }, tables })
  return [...lines, ...leftOver(done), `request: ${out}: ${asked} rows for ${tag}`]
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    for (const line of await run(process.argv.slice(2))) console.log(line)
  } catch (error) {
    if (error instanceof Refusal) {
      console.error(`translations: ${error.message}`)
      process.exitCode = 1
    } else if (error instanceof UsageError) {
      console.error(`translations: ${error.message}\n${USAGE}`)
      process.exitCode = 2
    } else throw error
  }
}
