/**
 * A message cut around its placeholders, so a link or a date can stand where
 * each language's grammar puts it, and a translator still sees one sentence.
 *
 * `messageParts` whole from the Finisher's `src/ui/accessibility-statement.ts`
 * at `ca50fd31` (its VH-130; UVT-41). Its markers, U+E000 before a slot's
 * number and U+E001 after it, are in the code below as themselves, and most
 * editors draw nothing for them.
 */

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
