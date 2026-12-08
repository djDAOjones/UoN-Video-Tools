/**
 * Which page languages Name Graphics offers (VNG-4): the tag, the default and
 * each language's name are the shared ones (`shared/core/language/languages.ts`,
 * UVT-15), the same on every page; which of them this tool offers is its own,
 * as the Finisher keeps its own list.
 */

import type { LanguageTag } from '../../../shared/core/language/languages'

/**
 * The languages the switcher offers, in its order. Turning a language off is
 * removing it here; a browser that remembered it opens in English
 * (`readLanguagePreference`).
 */
export const LANGUAGES_OFFERED: readonly LanguageTag[] = ['en-GB', 'zh-Hans', 'ms-MY']

/**
 * The languages a computer translated, which the page marks so with the
 * Finisher's note (its decision of 2026-10-18) until a colleague checks them
 * (the parent's UVT-5). Never English, the source.
 */
export const MACHINE_TRANSLATED: readonly LanguageTag[] = ['zh-Hans', 'ms-MY']
