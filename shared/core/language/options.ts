/**
 * A language switcher's segments (VH-105; UVT-15): the Finisher's
 * `languageOptions` from `src/ui/language-switcher.ts` at `f334d3f7`, its
 * body unchanged. How a tool draws them is its own: the Finisher as radios
 * today, the lobbies and Name Graphics as buttons (the parent's decision of
 * 2026-12-04, UVT-11's step 5).
 */

import { LANGUAGE_NAMES, type LanguageTag } from './languages'

/** One segment of the switcher. */
export interface LanguageOption {
  /** The language, and the `lang` its label carries. */
  readonly tag: LanguageTag
  /** Its name in its own language and script. */
  readonly name: string
  readonly checked: boolean
}

/**
 * The switcher's segments, in the order offered, with the language shown
 * checked. None when only one language is offered: a switcher with one
 * choice is a control that cannot change anything.
 *
 * @param offered - The languages the page offers, in the switcher's order.
 * @param shown - The language the page is shown in now.
 */
export function languageOptions(
  offered: readonly LanguageTag[],
  shown: LanguageTag,
): LanguageOption[] {
  if (offered.length < 2) return []
  return offered.map((tag) => ({ tag, name: LANGUAGE_NAMES[tag], checked: tag === shown }))
}
