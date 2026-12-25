/**
 * Global error capture and the copy-diagnostics bundle.
 *
 * Per `AGENTS.md` -> "Self-explaining runtime": an uncaught throw is logged,
 * surfaced, and never swallowed. The bundle is dev-only and passes through
 * `redact()` — see `DEV-INFRASTRUCTURE.md` -> "Maintainer diagnostics".
 *
 * An error can quote what somebody typed, so what is kept and logged of one is
 * its kind, and where in the tool's own scripts it was thrown if the browser
 * says; the page alone is given its words, to show (UVT-42).
 */

import { errorKind, listedKind, scriptName } from './error-kind'
import { getLogRecords, log, type LogRecord } from './logger'
import { redact } from './redact'
import { APP_VERSION, BUILD_ID } from './version'

/** An uncaught error as it came, its words included: for the page to show, never to keep. */
export interface CapturedError {
  readonly ts: number
  readonly message: string
  readonly stack?: string
  readonly origin: 'error' | 'unhandledrejection'
  /** Which thread threw. Both feed one bundle. */
  readonly thread: 'main' | 'worker'
  /** What `errorKind` said of what was thrown, read before it was made into text. Unknown where a caller gives none. */
  readonly kind?: string
  /** Where the browser says it was thrown, from the event itself and nowhere else: never read from a stack, nor made by a caller. */
  readonly at?: { readonly file: string; readonly line: number; readonly column: number }
}

/** What is kept of an uncaught error, and logged: nothing that anybody could have typed. */
export interface RecordedError {
  readonly ts: number
  /** Its kind, from the closed list in `error-kind.ts`. */
  readonly message: string
  /** The script's file name, its line and column, where it is one the tool named with {@link nameOwnScripts}. */
  readonly place?: string
  readonly origin: 'error' | 'unhandledrejection'
  readonly thread: 'main' | 'worker'
}

export interface DiagnosticsBundle {
  readonly appVersion: string
  readonly buildId: string
  readonly capturedAt: string
  readonly environment: Record<string, unknown>
  readonly context: DiagnosticsContext
  readonly errors: readonly RecordedError[]
  readonly logs: readonly unknown[]
}

/**
 * What the app was doing when the bundle was taken.
 *
 * Without it a bundle is a stack trace and a user agent, and the first thing
 * anyone reading one asks is what file, what device verdict, and what the user
 * had chosen — the three questions the logs answer only by inference.
 *
 * `stage` is deliberately not a route: this app is one page whose sections
 * appear in turn, so what matters is how far the user has got.
 *
 * Callers pass **already-safe shapes** — never a `File`, never a filename. `redact()` is the second line of defence, not the first.
 */
export interface DiagnosticsContext {
  readonly stage?: DiagnosticsStage
  /** Redacted {@link SourceReport} shape: what the file is, never which file. */
  readonly source?: unknown
  /** Redacted pre-flight summary: what this device said it could do. */
  readonly capability?: unknown
  /** The choices the user made: preset, and the closing's mode, style and colour. */
  readonly job?: unknown
}

export type DiagnosticsStage =
  | 'idle'
  | 'inspecting'
  | 'inspected'
  | 'preflighting'
  | 'ready'
  | 'blocked'
  | 'processing'
  | 'finished'
  | 'saving'
  | 'failed'

let context: DiagnosticsContext = { stage: 'idle' }

/**
 * Merges into the recorded context. Absent keys are left alone, so a stage
 * change does not erase the source report it happened to.
 */
export function setDiagnosticsContext(patch: DiagnosticsContext): void {
  context = { ...context, ...patch }
}

/** Drops everything about the previous file. Called when a new one is chosen. */
export function resetDiagnosticsContext(stage: DiagnosticsStage): void {
  context = { stage }
}

const errors: RecordedError[] = []
const MAX_ERRORS = 50

/** Listeners notified when an uncaught error arrives, so the UI can surface it. */
type ErrorListener = (error: CapturedError) => void
const listeners = new Set<ErrorListener>()

export function onUncaughtError(listener: ErrorListener): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** The tool's own scripts: each one's whole address, and the file name a place is given by. */
const ownScripts = new Map<string, string>()

/**
 * Names the tool's own scripts, the worker's among them, by their whole
 * addresses. Only an error thrown in one of them is kept with its place; with
 * none named, no place is kept.
 */
export function nameOwnScripts(addresses: readonly string[]): void {
  ownScripts.clear()
  for (const address of addresses) {
    const file = scriptName(address)
    if (file !== undefined) ownScripts.set(address, file)
  }
}

/**
 * The place as it is kept, or none. From the browser's own report of the
 * event alone: a stack is text that opens with the error's words, and a line
 * of a message can look just like a line of one.
 */
function placeOf(at: CapturedError['at']): string | undefined {
  const file = at && ownScripts.get(at.file)
  const isPlace = at !== undefined && [at.line, at.column].every((n) => Number.isSafeInteger(n) && n > 0)
  return file !== undefined && isPlace ? `${file}:${at.line}:${at.column}` : undefined
}

/**
 * Keeps and logs an uncaught error by its kind and its place alone, in a
 * record made here, whoever calls; then hands the listeners the error as it
 * came, which the page may show.
 */
export function recordUncaught(error: CapturedError): void {
  const origin = error.origin === 'unhandledrejection' ? 'unhandledrejection' : 'error'
  // The browser gives a rejection no place, so one that comes with it is somebody else's.
  const place = origin === 'error' ? placeOf(error.at) : undefined
  const kept = { message: listedKind(error.kind), ...(place !== undefined && { place }) }
  const thread = error.thread === 'worker' ? 'worker' : 'main'
  errors.push({ ts: Number(error.ts), ...kept, origin, thread })
  if (errors.length > MAX_ERRORS) errors.shift()
  log.error('diagnostics', `uncaught ${origin} (${thread})`, kept)
  for (const listener of listeners) listener(error)
}

export function getCapturedErrors(): readonly RecordedError[] {
  return [...errors]
}

/**
 * What was thrown, in words for the page to show. Making words of it can run
 * code of its own, or fail, as for an object with no prototype: whatever is
 * thrown by that, the error itself is still captured.
 */
function wordsOf(thrown: unknown): Pick<CapturedError, 'message' | 'stack'> {
  const read = (what: () => unknown) => {
    try {
      const words = what()
      return typeof words === 'string' ? words : undefined
    } catch {
      return undefined
    }
  }
  const isError = read(() => (thrown instanceof Error ? 'yes' : undefined)) !== undefined
  const message = read(() => (isError ? (thrown as Error).message : String(thrown))) ?? 'Unknown error'
  const stack = isError ? read(() => (thrown as Error).stack) : undefined
  return { message, ...(stack && { stack }) }
}

/**
 * Installs `error` and `unhandledrejection` hooks on the current global.
 * Safe to call in a worker: it only touches `addEventListener`.
 *
 * @param thread - Labels which side captured the error in the bundle.
 * @param forward - Optional sink so a worker can push errors to the main
 *   thread instead of holding them where nobody will read them.
 */
export function installGlobalErrorCapture(
  thread: 'main' | 'worker',
  forward?: (error: CapturedError) => void,
): void {
  const emit = (error: CapturedError): void => {
    if (forward) forward(error)
    else recordUncaught(error)
  }

  globalThis.addEventListener('error', (event) => {
    // In a worker, claiming the event stops it propagating to the parent's
    // `worker.onerror` *and* to the parent window's own `error` hook. Without
    // this one throw is captured three times: once here with a stack, and
    // twice more on the main thread without one. On the main thread we do NOT
    // claim it — that would also suppress the browser's own console report,
    // which is worth keeping.
    if (forward) event.preventDefault()

    // The kind first: reading the words can run code of the error's own.
    const kind = errorKind(event.error)
    emit({
      ts: Date.now(),
      ...wordsOf(event.error),
      message: event.message || 'Unknown error',
      origin: 'error',
      thread,
      kind,
      // Only the browser's own event says where: a script can make one that says anything.
      ...(event.isTrusted && { at: { file: event.filename, line: event.lineno, column: event.colno } }),
    })
  })

  globalThis.addEventListener('unhandledrejection', (event) => {
    const reason: unknown = event.reason
    const kind = errorKind(reason)
    emit({
      ts: Date.now(),
      ...wordsOf(reason),
      origin: 'unhandledrejection',
      thread,
      // The browser says of a rejection neither which script nor where.
      kind,
    })
  })

  log.debug('diagnostics', `global error capture installed (${thread})`)
}

/** Non-identifying environment facts. Deliberately excludes anything about the user's media. */
function environment(): Record<string, unknown> {
  const nav = typeof navigator === 'undefined' ? undefined : navigator
  return {
    userAgent: nav?.userAgent ?? 'unknown',
    hardwareConcurrency: nav?.hardwareConcurrency ?? null,
    language: nav?.language ?? null,
    hasWebCodecs: typeof globalThis.VideoEncoder !== 'undefined',
    hasOpfs: typeof navigator !== 'undefined' && 'storage' in navigator,
    hasFileSystemAccess: typeof globalThis.showSaveFilePicker === 'function',
  }
}

/** Builds the redacted bundle. Every field passes through `redact()`. */
export function buildDiagnosticsBundle(): DiagnosticsBundle {
  const logs: readonly LogRecord[] = getLogRecords()
  return {
    appVersion: APP_VERSION,
    buildId: BUILD_ID,
    capturedAt: new Date().toISOString(),
    environment: redact(environment()) as Record<string, unknown>,
    context: redact(context) as DiagnosticsContext,
    errors: redact(errors) as readonly RecordedError[],
    logs: redact(logs) as readonly unknown[],
  }
}

/** What this file asks of `navigator` to copy: a worker's has no clipboard, nor a page's served without https. */
interface ClipboardOwner {
  readonly userAgent: string
  readonly clipboard?: { writeText(text: string): Promise<void> }
}

/**
 * Copies the redacted bundle to the clipboard.
 *
 * @returns Whether the copy succeeded, so the caller can announce the outcome
 *   programmatically rather than by colour alone (`UI-STANDARDS.md`).
 */
export async function copyDiagnostics(): Promise<boolean> {
  try {
    const { clipboard }: ClipboardOwner = navigator
    if (!clipboard) throw new Error('no clipboard here')
    await clipboard.writeText(JSON.stringify(buildDiagnosticsBundle(), null, 2))
    log.info('diagnostics', 'copied redacted diagnostics bundle')
    return true
  } catch (cause) {
    log.warn('diagnostics', 'could not copy diagnostics bundle', {
      reason: errorKind(cause),
    })
    return false
  }
}
