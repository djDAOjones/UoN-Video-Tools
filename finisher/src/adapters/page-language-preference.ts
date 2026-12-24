/**
 * Where the page's chosen language is remembered (VH-105): this browser, this
 * origin, and nowhere else. The guarded read and write are the shared ones
 * (`../shared/core/language/preference.ts`, VH-261), which take their key from
 * the caller; this file joins them to the page's, the one the University's
 * tools share, so a test can hold which key the page uses. The video's text
 * language (VH-132) is joined to its own key in `ui/video-language.ts`.
 */

import { LANGUAGE_PREFERENCE_KEY } from '../../../shared/core/language-preference'
import type { LanguageTag } from '../../../shared/core/language/languages'
import {
  readLanguagePreference,
  writeLanguagePreference,
} from '../../../shared/core/language/preference'

/** The page's remembered language, or `null` when none is remembered, it is no longer offered, or the store cannot be read. */
export function readPageLanguagePreference(
  storage: Pick<Storage, 'getItem'> | null,
  offered: readonly LanguageTag[],
): LanguageTag | null {
  return readLanguagePreference(storage, offered, LANGUAGE_PREFERENCE_KEY)
}

/** Remembers the page's language; a store that refuses is ignored and the tab keeps it. */
export function writePageLanguagePreference(
  storage: Pick<Storage, 'setItem'> | null,
  tag: LanguageTag,
): void {
  writeLanguagePreference(storage, tag, LANGUAGE_PREFERENCE_KEY)
}
