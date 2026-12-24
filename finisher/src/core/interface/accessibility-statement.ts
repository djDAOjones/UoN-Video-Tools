/**
 * The accessibility statement's pure half (VH-130): the fragment that opens
 * it, and its messages cut around their links and dates.
 * `src/ui/accessibility-statement.ts` draws it.
 */

/** The statement's id in the page, which is also the fragment that opens it. */
export const STATEMENT_ID = 'accessibility-statement'

/**
 * Whether the URL's fragment asks for the statement, so a course page — a
 * Xerte link, say — can point straight at it and find it open.
 *
 * @param hash - `location.hash` as the browser gives it, `#` and all.
 */
export function fragmentOpensStatement(hash: string): boolean {
  return hash === `#${STATEMENT_ID}`
}

/** One piece of a message: words to write, or the slot a placeholder names. */
export type MessagePart<Name extends string> = { readonly text: string } | { readonly slot: Name }

/**
 * A message cut around its placeholders, in the order the language puts
 * them. Each placeholder is filled with a marker from Unicode's private use
 * area, which no translation contains, and the message is cut at the
 * markers; empty pieces between two slots are dropped.
 *
 * @param message - A compiled message whose placeholders are exactly `names`.
 */
export function messageParts<Name extends string>(
  message: (params: Readonly<Record<Name, string>>) => string,
  names: readonly Name[],
): MessagePart<Name>[] {
  const marks = Object.fromEntries(names.map((name, index) => [name, `${index}`]))
  return message(marks as Record<Name, string>)
    .split(/(\d+)/)
    .flatMap((piece, index): MessagePart<Name>[] => {
      if (index % 2 === 1) return [{ slot: names[Number(piece)]! }]
      return piece === '' ? [] : [{ text: piece }]
    })
}
