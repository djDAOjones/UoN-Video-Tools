/**
 * What kind of error was thrown, and nothing it says (UVT-42). An error can
 * quote what somebody typed, in its message, its stack or a name the code that
 * threw it chose; so all that is kept of one, in the log, the diagnostics and
 * a problem report, is its name where that is on a closed list.
 */

/** What is said of anything not on the list: a thrown string, or an error with a name of its own. */
export const UNKNOWN_KIND = 'Unknown kind'

/** Every kind there is: the language's own errors, WebAssembly's, then the web's (WebIDL's `DOMException` names). */
const KINDS: ReadonlySet<unknown> = new Set([
  'Error',
  'AggregateError',
  'EvalError',
  'InternalError',
  'RangeError',
  'ReferenceError',
  'SuppressedError',
  'SyntaxError',
  'TypeError',
  'URIError',

  'CompileError',
  'LinkError',
  'RuntimeError',

  'AbortError',
  'ConstraintError',
  'DataCloneError',
  'DataError',
  'EncodingError',
  'HierarchyRequestError',
  'InUseAttributeError',
  'IndexSizeError',
  'InvalidAccessError',
  'InvalidCharacterError',
  'InvalidModificationError',
  'InvalidNodeTypeError',
  'InvalidStateError',
  'NamespaceError',
  'NetworkError',
  'NoModificationAllowedError',
  'NotAllowedError',
  'NotFoundError',
  'NotReadableError',
  'NotSupportedError',
  'OperationError',
  'OptOutError',
  'QuotaExceededError',
  'ReadOnlyError',
  'SecurityError',
  'TimeoutError',
  'TransactionInactiveError',
  'TypeMismatchError',
  'URLMismatchError',
  'UnknownError',
  'VersionError',
  'WrongDocumentError',
])

/**
 * A kind read already, by {@link errorKind}, that has since been through a
 * message or a record: itself where it is on the list. Never for what was
 * thrown, since a thrown word can be the same as a kind.
 */
export function listedKind(kind: unknown): string {
  return typeof kind === 'string' && KINDS.has(kind) ? kind : UNKNOWN_KIND
}

/** The file name a script's place is given by, from its whole address, or none. */
export function scriptName(address: string): string | undefined {
  return /([\w.-]+)(?:[?#].*)?$/.exec(address)?.[1]
}

/** The kind of what was thrown, read before anything makes it into text. */
export function errorKind(thrown: unknown): string {
  try {
    return thrown instanceof Error ? listedKind(thrown.name) : UNKNOWN_KIND
  } catch {
    // Its name is read by code of its own, which threw.
    return UNKNOWN_KIND
  }
}
