/**
 * The video's text language (VH-132): the language of the words the app
 * draws into the video — Internal use only on the closing, and the title
 * cards' labels and date (VH-127, VH-128) — never of what a person types.
 *
 * It shows the page's language until someone picks one; a pick is kept when
 * the page's language changes, and remembered in this browser (decisions,
 * 2026-10-19) by `src/ui/video-language.ts`, which also draws the words
 * marked here. Pure, so the rule is tested in Node.
 */

import type { LanguageTag } from '../../../../shared/core/language/languages'

/** The video's text language: the pick, or the page's until there is one. */
export function videoLanguageFor(picked: LanguageTag | null, page: LanguageTag): LanguageTag {
  return picked ?? page
}

/** A run of text: the page's language, or a language of its own. */
export interface TextPart {
  readonly text: string
  /** The run's own language, or `null` for the page's. */
  readonly lang: LanguageTag | null
}

/**
 * `text` split so that the video's words quoted in it carry their own
 * language when it is not the page's (WCAG 3.1.2, Language of Parts), and a
 * screen reader says them in that language's voice. The last match only:
 * each sentence quotes the words once, and the result's summary, which also
 * names the file, names it first in every language. Words in the page's own
 * language, or not quoted, leave the text whole.
 */
export function quotedWordsParts(
  text: string,
  words: string,
  wordsLanguage: LanguageTag,
  page: LanguageTag,
): TextPart[] {
  const at = wordsLanguage === page || words === '' ? -1 : text.lastIndexOf(words)
  if (at < 0) return [{ text, lang: null }]
  const parts: TextPart[] = [
    { text: text.slice(0, at), lang: null },
    { text: words, lang: wordsLanguage },
    { text: text.slice(at + words.length), lang: null },
  ]
  return parts.filter((part) => part.text !== '')
}

/**
 * {@link quotedWordsParts} for several runs in the video's language: the
 * closing's words, and the language's own name, which the record and the
 * line under the progress bar give (VH-140). Each run is marked at its last
 * match in what is still unmarked, so a file name holding either is left
 * alone, as before.
 */
export function wordsLanguageParts(
  text: string,
  runs: readonly string[],
  wordsLanguage: LanguageTag,
  page: LanguageTag,
): TextPart[] {
  let parts: TextPart[] = [{ text, lang: null }]
  for (const run of runs) {
    const at = parts.findLastIndex((part) => part.lang === null && run !== '' && part.text.includes(run))
    if (at < 0) continue
    parts = [
      ...parts.slice(0, at),
      ...quotedWordsParts(parts[at]!.text, run, wordsLanguage, page),
      ...parts.slice(at + 1),
    ]
  }
  return parts
}
