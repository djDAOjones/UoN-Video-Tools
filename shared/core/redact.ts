/**
 * Redaction for the diagnostics bundle.
 *
 * This app's sensitive asset is not a token — it is **the user's media and
 * its filename**. `DEV-INFRASTRUCTURE.md` -> "Maintainer diagnostics" sets
 * the rule: dimensions, duration, frame rate and codec strings are useful and
 * allowed; the filename, any path, and any media bytes are not.
 *
 * Over-redaction is the safe failure direction. A bundle that is missing a
 * field is an inconvenience; a bundle carrying a lecture title is a leak.
 */

import { UNKNOWN_KIND, errorKind, listedKind } from './error-kind'

/** Exact key names that always carry identifying content. */
const DENIED_KEYS = new Set([
  'file',
  'filename',
  'filepath',
  'path',
  'url',
  'src',
  'href',
  'name',
  'title',
  'label',
  'artist',
  'album',
  'comment',
  'description',
  'lyrics',
  // The user's own transcript. Not path-like, not name-like, and every word of
  // it is the lecture — so it is denied by name rather than left to a heuristic.
  'subtitlevtt',
  'vtt',
  'cues',
])

/**
 * Key suffixes that make a key identifying regardless of prefix, so
 * `trackName` and `sourceFilename` are caught alongside `name` and
 * `filename`. Catches `codecName` too — that is accepted over-redaction;
 * the codec is reported under the `codec` key instead.
 */
const DENIED_SUFFIXES = ['filename', 'filepath', 'path', 'url', 'name', 'title', 'label']

/** A string that looks like a filesystem path or a media file. */
const PATH_LIKE = /[/\\][^/\\]+|\.(mp4|mov|mkv|webm|m4v|avi|wav|mp3|m4a|aac|flac|vtt|srt)$/i

const MAX_DEPTH = 6
const MAX_ARRAY = 50
const MAX_STRING = 500

export const REDACTED = '[redacted]'

/** Fields whose value is what was thrown, so an object in one is an error whatever its shape. */
const ERROR_FIELDS = new Set(['cause', 'err', 'error', 'exception', 'reason', 'removal'])

/**
 * An error as it may be kept, or none where `value` is not one. An error can
 * quote what was typed, in its message, its stack or a name of its own, so its
 * kind alone is given (UVT-42). A plain object shaped like one, as something
 * thrown can be, has no kind to trust, unless this has been here before it.
 *
 * @param isThrown - Whether it stands where what was thrown is given, so that
 *   a message alone makes it one.
 */
export function safeError(value: object, isThrown: boolean): { readonly name: string; readonly message: string } | undefined {
  try {
    if (value instanceof Error) return { name: errorKind(value), message: REDACTED }
    if (!('message' in value) || !('name' in value || 'stack' in value || isThrown)) return undefined
    const isSafe = value.message === REDACTED && 'name' in value && !('stack' in value)
    return { name: isSafe ? listedKind(value.name) : UNKNOWN_KIND, message: REDACTED }
  } catch {
    // It is read by code of its own, which threw.
    return { name: UNKNOWN_KIND, message: REDACTED }
  }
}

/** What is said of media bytes in place of them, or none where `value` holds none. */
export function binaryMarker(value: unknown): string | undefined {
  if (value instanceof ArrayBuffer || ArrayBuffer.isView(value)) return `[binary: ${value.byteLength} bytes]`
  if (typeof Blob !== 'undefined' && value instanceof Blob) return `[binary: ${value.size} bytes]`
  return undefined
}

function keyIsDenied(key: string): boolean {
  const lower = key.toLowerCase()
  if (DENIED_KEYS.has(lower)) return true
  return DENIED_SUFFIXES.some((suffix) => lower.endsWith(suffix))
}

/**
 * Returns a copy of `value` safe to place in a diagnostics bundle.
 *
 * @param value - Any JSON-ish value. Binary and unknown object types are
 *   replaced with a shape marker rather than serialised.
 * @param depth - Internal recursion counter; callers pass nothing.
 * @param field - Internal too: the name of the field it was in.
 */
export function redact(value: unknown, depth = 0, field = ''): unknown {
  if (value === null || value === undefined) return value
  if (depth > MAX_DEPTH) return '[depth limit]'

  const binary = binaryMarker(value)
  if (binary !== undefined) return binary

  if (typeof value === 'string') {
    if (PATH_LIKE.test(value)) return REDACTED
    return value.length > MAX_STRING ? `${value.slice(0, MAX_STRING)}…[truncated]` : value
  }

  if (typeof value === 'number' || typeof value === 'boolean') return value
  if (typeof value === 'bigint') return value.toString()
  if (typeof value === 'function' || typeof value === 'symbol') return `[${typeof value}]`

  if (Array.isArray(value)) {
    const capped = value.slice(0, MAX_ARRAY).map((item) => redact(item, depth + 1))
    if (value.length > MAX_ARRAY) capped.push(`[+${value.length - MAX_ARRAY} more]`)
    return capped
  }

  if (typeof value === 'object') {
    const error = safeError(value, ERROR_FIELDS.has(field))
    if (error) return error
    const out: Record<string, unknown> = {}
    for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
      out[key] = keyIsDenied(key) ? REDACTED : redact(item, depth + 1, key)
    }
    return out
  }

  return '[unserialisable]'
}
