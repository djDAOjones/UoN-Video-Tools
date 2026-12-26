/**
 * The accessibility statement's pure half (VH-130): the fragment that opens
 * it. `src/ui/accessibility-statement.ts` draws it.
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
