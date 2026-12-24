/**
 * The languages the page is offered in (VH-105).
 *
 * English is the default and the fallback; Simplified Chinese is read at the
 * Ningbo and Malaysia campuses, Bahasa Malaysia at the second. Both
 * translations are machine translations, repaired by an agent: the owner
 * chose on 2026-10-18 to offer them live, marked on the page as machine
 * translation, and to have a native-speaking colleague at each campus check
 * the live page rather than sign off a sheet first (decisions, 2026-10-18).
 * Their words come from the translation register every tool shares, and a
 * language's machine-translation note goes when its table is wholly reviewed
 * (`src/i18n/register-tables.ts`, VH-247).
 *
 * The tag, the default and each language's name are the shared ones, the same
 * on every tool's page (`../shared/core/language/languages.ts`, VH-261); which
 * of them this page offers is its own.
 */

import type { LanguageTag } from '../../../shared/core/language/languages'

/**
 * The languages the switcher offers, in its order, in development and
 * production alike. Turning a language off is removing it here; a browser
 * that remembered it then opens in English (`readPageLanguagePreference` gives
 * nothing back, and `main.ts` takes the default).
 */
export const LANGUAGES_OFFERED: readonly LanguageTag[] = ['en-GB', 'zh-Hans', 'ms-MY']

/**
 * Where the video's text language is remembered (VH-132), in this browser
 * only, and only once someone picks one: until then it follows the page's,
 * which is remembered under the key the University's tools share,
 * `../shared/core/language-preference.ts` (VH-260).
 */
export const VIDEO_LANGUAGE_PREFERENCE_KEY = 'uon-video-helper:video-language'
