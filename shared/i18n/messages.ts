/**
 * A tool's language table read as messages (UVT-4): each message's dotted
 * key and its text, and the placeholders a message uses. What the register
 * reads from every tool's English table.
 *
 * Moved from the Finisher at `df64e6a5`, each body unchanged:
 * {@link messagesOf} from `src/i18n/sheet.ts` (VH-105), {@link placeholdersOf}
 * and its pattern from `src/i18n/compile.ts`, whose grammar is the one every
 * tool's tables are held to (decisions, 2026-12-03). Pure; no page imports it.
 */

/** One message: its key and its English. */
export interface Message {
  readonly key: string
  readonly english: string
}

/** Every message in a table, in the table's order, `meta` left out: it is set per table, never translated. */
export function messagesOf(table: object, prefix = ''): Message[] {
  const messages: Message[] = []
  for (const [key, value] of Object.entries(table)) {
    if (prefix === '' && key === 'meta') continue
    const path = prefix ? `${prefix}.${key}` : key
    if (typeof value === 'string') messages.push({ key: path, english: value })
    else if (value !== null && typeof value === 'object')
      messages.push(...messagesOf(value as object, path))
  }
  return messages
}

/** A placeholder: `{` then a name of letters and digits, then `}`. */
const PLACEHOLDER = /\{([A-Za-z][A-Za-z0-9]*)\}/g

/** The names a template's placeholders use, in order of first appearance. */
export function placeholdersOf(template: string): string[] {
  const names: string[] = []
  for (const match of template.matchAll(PLACEHOLDER)) {
    if (!names.includes(match[1]!)) names.push(match[1]!)
  }
  return names
}
