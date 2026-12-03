#!/usr/bin/env node
// The translation register's commands (UVT-4), run from the root:
//
//   node scripts/translations.mjs refresh --sources <rows.json> [--register <file>] [--joins <file>] [--today YYYY-MM-DD]
//   node scripts/translations.mjs request <tag> <out folder> --sources <rows.json> [--register <file>] [--joins <file>] [--today YYYY-MM-DD]
//   node scripts/translations.mjs merge <tag> <returned .xlsx or .csv> --sources <rows.json> [--register <file>] [--joins <file>] [--today YYYY-MM-DD]
//
// Each reads the register, `shared/i18n/register.json` (or `--register`), and
// the joins of rows two tools share, `shared/i18n/joins.json` (or `--joins`),
// an absent joins file meaning none. The tools' rows come from `--sources`, a
// JSON array of the register's source rows, until each tool's own are read
// here (the plan's fifth step, decisions 2026-12-03).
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
// stored. Each refuses to drop every row of a tool that gives none, the sign
// of a broken source rather than a tool emptied. Every check comes before any write: a refusal writes nothing. The
// writes are all or none: the register staged beside itself, a request's
// workbook placed, then the register renamed into place; a failure removes
// what the run made, so the same command can be run again.
//
// The register's code is shared/i18n's TypeScript, loaded through Vite's
// module runner. Exit 0 done; 1 refused, nothing written; 2 a usage error.

import { closeSync, constants, copyFileSync, existsSync, linkSync, lstatSync, mkdirSync, openSync, readFileSync, realpathSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { randomBytes } from 'node:crypto'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { TextDecoder } from 'node:util'
import { runnerImport } from 'vite'

/** The repository's root: the default register and joins are read under it, and shared/i18n loaded from it. */
export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const REGISTER = 'shared/i18n/register.json'
const JOINS = 'shared/i18n/joins.json'
const OPTIONS = ['sources', 'register', 'joins', 'today']
/** Each command's count of positional arguments. */
const COMMANDS = /** @type {const} */ ({ refresh: 0, request: 2, merge: 2 })
const USAGE = `usage:
  node scripts/translations.mjs refresh --sources <rows.json> [--register <file>] [--joins <file>] [--today YYYY-MM-DD]
  node scripts/translations.mjs request <tag> <out folder> --sources <rows.json> [--register <file>] [--joins <file>] [--today YYYY-MM-DD]
  node scripts/translations.mjs merge <tag> <returned .xlsx or .csv> --sources <rows.json> [--register <file>] [--joins <file>] [--today YYYY-MM-DD]`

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
  if (command !== 'refresh' && command !== 'request' && command !== 'merge') throw new UsageError(`no command "${command}"`)
  const wanted = COMMANDS[command]
  if (positional.length !== wanted) throw new UsageError(`${command} takes ${wanted} argument(s), not ${positional.length}`)
  if (!options.sources) throw new UsageError(`${command} needs --sources until each tool's rows are read here`)
  return { command, positional, options }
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
 * A run's writes, all or none: the register's new text staged beside it, the
 * workbook placed, then the register renamed into place. A failure removes the
 * staged register and the workbook this run placed, and nothing else, so the
 * same command can be run again once the cause is cleared.
 *
 * @param {{ registerPath: string, text: string | null, workbook?: { out: string, bytes: Uint8Array } }} writes `text` null where the register is unchanged
 * @param {Partial<Io>} [io] given only by a test
 */
export function commit({ registerPath, text, workbook }, io = {}) {
  const { rename, remove } = { ...FILES, ...io }
  if (workbook !== undefined && (typeof workbook.out !== 'string' || !(workbook.bytes instanceof Uint8Array)))
    throw new TypeError('commit: a workbook needs both its path and its bytes')
  /** @type {string | null} */
  let staged = null
  let placed = false
  try {
    if (text !== null) {
      mkdirSync(dirname(registerPath), { recursive: true })
      staged = stage(registerPath, text, io)
    }
    if (workbook !== undefined) {
      writeNew(workbook.out, workbook.bytes, io)
      placed = true
    }
    if (staged !== null) rename(staged, registerPath)
  } catch (error) {
    if (placed && workbook !== undefined) quietly(() => remove(workbook.out))
    if (staged !== null) quietly(() => remove(/** @type {string} */ (staged)))
    throw error
  }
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
 * A merge: the returned answers taken into the refreshed register, the
 * result judged sound, then written once with the refresh; the lines it
 * reports. Comments are printed here and never stored.
 *
 * @param {import('../shared/i18n/register').Register} refreshed the register refreshed from the tools' rows now
 * @param {string | null} before the register file's text before the run
 * @param {{ registerPath: string, file: string, tag: string, returned: Awaited<ReturnType<typeof returnedRows>>, today: string }} what
 * @returns {Promise<string[]>}
 * @throws {Refusal}
 */
async function merged(refreshed, before, { registerPath, file, tag, returned, today }) {
  const { answersOf, merge } = await loadMerge()
  const { problems } = await loadRegister()
  /** @type {ReturnType<typeof merge>} */
  let result
  try {
    result = merge(refreshed, tag, answersOf(returned.rows, returned.untyped), today)
  } catch (error) {
    throw new Refusal(`${file}: ${error instanceof Error ? error.message : String(error)}`)
  }
  const unsound = problems(result.register)
  if (unsound.length > 0) throw new Refusal(`${file} would make the register unsound: ${unsound.slice(0, 3).join('; ')}`)
  const text = registerText(result.register)
  const moved = text !== before
  commit({ registerPath, text: moved ? text : null })
  const { taken, replaced, already, pending, refused, comments } = result.report
  return [
    `merge: ${file}: ${tag}: ${taken.length} taken, ${replaced.length} replaced, ${already.length} already so, ${pending.length} left blank, ${refused.length} refused; the register ${moved ? 'written' : 'unchanged'}`,
    ...replaced.map(({ id, line, before: was }) => `  replaced, row ${line}, ${id}: it was ${JSON.stringify(was)}`),
    ...already.map(({ id, line, reviewed }) => `  already so, row ${line}, ${id}: its review of ${reviewed} kept`),
    ...pending.map(
      ({ id, line, reviewed, changed }) =>
        `  left blank, row ${line}, ${id}: ${reviewed === null ? 'asked again next time' : `its review of ${reviewed} stands`}${changed === null ? '' : `; changed while out for translation, the English now ${JSON.stringify(changed)}`}`,
    ),
    ...refused.map(({ id, line, why, detail }) => `  refused, row ${line}, ${id || '(no key)'}: ${why}: ${detail}`),
    ...comments.map(({ id, line, text: comment }) => `  comment, row ${line}, ${id || '(no key)'}: ${JSON.stringify(comment)}`),
  ]
}

/**
 * One command run; returns the lines it reports.
 *
 * @param {readonly string[]} argv
 * @param {string} [cwd] the folder relative paths are read from
 * @returns {Promise<string[]>}
 * @throws {UsageError | Refusal}
 */
export async function run(argv, cwd = process.cwd()) {
  const { command, positional, options } = parseArgs(argv)
  const at = (/** @type {string} */ path) => resolve(cwd, path)
  const model = await loadRegister()

  const registerPath = fileOf(options.register ? at(options.register) : join(ROOT, REGISTER))
  const before = textOf(registerPath)
  if (before === null && command !== 'refresh') throw new Refusal(`${registerPath} does not exist: run refresh to make it`)
  const current = before === null ? model.emptyRegister(model.LANGUAGES) : parsed(before, registerPath)
  const unsound = model.problems(current)
  if (unsound.length > 0) throw new Refusal(`${registerPath} is unsound: ${unsound.slice(0, 3).join('; ')}`)
  const register = /** @type {import('../shared/i18n/register').Register} */ (current)
  const sourcesPath = at(options.sources)
  const sourcesText = textOf(sourcesPath)
  if (sourcesText === null) throw new Refusal(`${sourcesPath} does not exist`)
  const sources = /** @type {import('../shared/i18n/register').SourceRow[]} */ (parsed(sourcesText, sourcesPath))
  const joinsPath = options.joins ? at(options.joins) : join(ROOT, JOINS)
  const joinsText = textOf(joinsPath)
  const joins = /** @type {import('../shared/i18n/register').Joins} */ (joinsText === null ? {} : parsed(joinsText, joinsPath))
  const today = options.today ?? model.day(new Date())

  const [tag = '', second = ''] = positional
  if (command !== 'refresh' && !register.languages.includes(tag)) throw new Refusal(`the register does not translate into ${tag}`)
  const folder = at(second)
  const out = join(folder, `translations-${tag}-${today}.xlsx`)
  if (command === 'request') {
    if (existsSync(folder) && !statSync(folder).isDirectory()) throw new Refusal(`${folder} is not a folder`)
    if (existsSync(out)) throw new Refusal(`${out} exists already: move it, or ask into another folder`)
  }
  const returned = command === 'merge' ? await returnedRows(at(second), tag) : { rows: [], untyped: [] }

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

  const { added, carried, changed, dropped } = after.report
  const text = registerText(after.register)
  const moved = text !== before
  const lines = [
    `refresh: ${registerPath}: ${after.register.rows.length} rows; ${added.length} added, ${carried.length} carried, ${changed.length} changed, ${dropped.length} dropped${moved ? '' : '; unchanged'}`,
    ...dropped.map((id) => `  dropped: ${id}`),
  ]
  if (command === 'refresh') {
    commit({ registerPath, text: moved ? text : null })
    return lines
  }
  if (command === 'merge') return [...lines, ...(await merged(after.register, before, { registerPath, file: at(second), tag, returned, today }))]
  const { requestRows, requestWorkbook } = await loadRequest()
  const asked = requestRows(after.register, tag).length - 1
  /** @type {Uint8Array} */
  let bytes
  try {
    bytes = requestWorkbook(after.register, tag)
  } catch (error) {
    throw new Refusal(`the ${tag} request cannot be written: ${error instanceof Error ? error.message : String(error)}`)
  }
  try {
    mkdirSync(dirname(out), { recursive: true })
  } catch (error) {
    throw new Refusal(`${dirname(out)} cannot be made a folder: ${error instanceof Error ? error.message : String(error)}`)
  }
  commit({ registerPath, text: moved ? text : null, workbook: { out, bytes } })
  return [...lines, `request: ${out}: ${asked} rows for ${tag}`]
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
