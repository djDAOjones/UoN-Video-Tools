/**
 * The page's language as React reads it (VNG-4): the current-language store
 * (`src/i18n/index.ts`) through `useSyncExternalStore`, so every component
 * that calls this renders again, in one pass, when the language changes, and
 * never shows two languages at once.
 */

import { useSyncExternalStore } from 'react'

import type { LanguageTag } from '../../../shared/core/language/languages'
import { language, onLanguageChange } from '../i18n'

/** The language the page is shown in now; the caller renders again when it changes. */
export function useLanguage(): LanguageTag {
  return useSyncExternalStore(onLanguageChange, language, language)
}
