/**
 * The project's single structured logger.
 *
 * `AGENTS.md` -> "Self-explaining runtime" bans scattered `console.log`:
 * notable runtime behaviour goes through here, which writes to the console
 * *and* to a bounded in-memory buffer that the diagnostics bundle drains.
 *
 * Deliberately free of DOM and Web API dependencies so the identical module
 * runs on the main thread and inside the job worker.
 */

import { binaryMarker, safeError } from './redact'

/** Ordered by severity. `debug` is dropped from the console in production. */
export type LogLevel = 'debug' | 'info' | 'warn' | 'error'

/** Where a record came from. Matches the module tree, e.g. `pipeline`, `audio`. */
export type LogScope = string

/**
 * Structured payload attached to a record. Anything placed here may end up in
 * a copied diagnostics bundle, so it passes through `redact()` first — see
 * `diagnostics.ts`. Never put media bytes or a filename in here directly.
 */
export type LogData = Record<string, unknown>

export interface LogRecord {
  /** Milliseconds since the epoch, from `Date.now()`. */
  readonly ts: number
  readonly level: LogLevel
  readonly scope: LogScope
  readonly message: string
  readonly data?: LogData
}

/**
 * Ring-buffer capacity. A one-hour encode emits progress steadily, so this is
 * a hard cap rather than a target: old records are dropped, memory is not.
 */
export const LOG_BUFFER_CAPACITY = 500

const LEVEL_RANK: Record<LogLevel, number> = { debug: 0, info: 1, warn: 2, error: 3 }

const buffer: LogRecord[] = []
let minimumLevel: LogLevel = 'debug'

/** Console method per level. `debug` maps to `log` for legible dev output. */
const CONSOLE_METHOD: Record<LogLevel, 'log' | 'info' | 'warn' | 'error'> = {
  debug: 'log',
  info: 'info',
  warn: 'warn',
  error: 'error',
}

/** How deep a payload is copied, as `redact()` goes. */
const MAX_DEPTH = 6

/**
 * A copy of `value` in plain lists and objects, each error in it, however
 * deep, given by its kind alone, since an error can quote what somebody typed
 * (UVT-42). Always a copy, of what it shows and nothing else it carries, so
 * there is no way round for an error; and never a throw, since a log line must
 * not stop what it tells of.
 *
 * @param depth - Where it is: 0 is the data itself, whose `message` is a word of
 *   the caller's own; anything within it that has one is an error.
 * @param seen - What has been copied already, and its copy.
 */
function plainCopy(value: unknown, depth = 0, seen = new Map<object, unknown>()): unknown {
  if (typeof value === 'function') return '[function]'
  if (typeof value !== 'object' || value === null) return value
  if (seen.has(value)) return seen.get(value)
  const safe = binaryMarker(value) ?? safeError(value, depth > 0)
  if (safe !== undefined) return safe
  // How many, and no more: `redact()` could not tell a file's name among a map's keys.
  if (value instanceof Map || value instanceof Set) return `[${value.size} held]`
  if (depth > MAX_DEPTH) return '[depth limit]'
  seen.set(value, '[circular]')
  const copy = (item: unknown) => plainCopy(item, depth + 1, seen)
  let copied: unknown
  try {
    copied = Array.isArray(value) ? Array.from(value, copy) : Object.fromEntries(Object.entries(value).map(([name, item]) => [name, copy(item)]))
  } catch {
    // Something in it is read by code of its own, which threw.
    copied = '[unreadable]'
  }
  seen.set(value, copied)
  return copied
}

function record(level: LogLevel, scope: LogScope, message: string, given?: LogData): void {
  if (LEVEL_RANK[level] < LEVEL_RANK[minimumLevel]) return
  const data = plainCopy(given) as LogData | undefined

  const entry: LogRecord =
    data === undefined
      ? { ts: Date.now(), level, scope, message }
      : { ts: Date.now(), level, scope, message, data }

  buffer.push(entry)
  if (buffer.length > LOG_BUFFER_CAPACITY) buffer.shift()

  const prefix = `[${scope}]`
  if (data === undefined) {
    console[CONSOLE_METHOD[level]](prefix, message)
  } else {
    console[CONSOLE_METHOD[level]](prefix, message, data)
  }
}

export const log = {
  debug: (scope: LogScope, message: string, data?: LogData) =>
    record('debug', scope, message, data),
  info: (scope: LogScope, message: string, data?: LogData) => record('info', scope, message, data),
  warn: (scope: LogScope, message: string, data?: LogData) => record('warn', scope, message, data),
  error: (scope: LogScope, message: string, data?: LogData) =>
    record('error', scope, message, data),
}

/** A copy of the buffered records, oldest first. */
export function getLogRecords(): readonly LogRecord[] {
  return [...buffer]
}

/**
 * Adopt records emitted inside the worker so one bundle covers both threads.
 *
 * The worker answers `drainLogs` with a copy of its whole buffer, so asking
 * twice hands over the same records twice. A record already held is skipped,
 * or a second feedback report would show every worker line doubled (VH-93).
 * "Already held" is the same moment, level, scope and message: two genuinely
 * distinct records identical in all four would collapse, which costs a
 * diagnostic log nothing. An error in a record is given by its kind alone, as
 * in this thread's own.
 */
export function adoptLogRecords(records: readonly LogRecord[]): void {
  const key = (entry: LogRecord) => `${entry.ts}\u0000${entry.level}\u0000${entry.scope}\u0000${entry.message}`
  const held = new Set(buffer.map(key))
  for (const entry of records) {
    if (held.has(key(entry))) continue
    held.add(key(entry))
    buffer.push(entry.data === undefined ? entry : { ...entry, data: plainCopy(entry.data) as LogData })
    if (buffer.length > LOG_BUFFER_CAPACITY) buffer.shift()
  }
  buffer.sort((a, b) => a.ts - b.ts)
}

export function clearLogRecords(): void {
  buffer.length = 0
}

/** Raise the floor in production so `debug` never reaches a user's console. */
export function setMinimumLogLevel(level: LogLevel): void {
  minimumLevel = level
}
