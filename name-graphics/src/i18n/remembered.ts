/**
 * The language a reader chose last time, in this browser only (VNG-4): read
 * once, before the page's first render, so it opens in that language with
 * nothing said, since restoring it is no one's press. The key is the brand
 * pack's (`languageKey` in `../shared/brand/<id>/pack.json`), passed in by
 * `src/root.tsx`: a branded pack's may be the key its organisation's other
 * pages share, so a choice made there carries here; the neutral pack's names
 * no organisation. No language is guessed from the browser.
 */

import {
  readLanguagePreference,
  writeLanguagePreference,
} from '../../../shared/core/language/preference'
import type { LanguageTag } from '../../../shared/core/language/languages'
import { LANGUAGES_OFFERED } from '../config/languages'
import { setLanguage } from './index'

/**
 * The browser's local store, or null where there is none or reaching it
 * throws, as it does in some blocked or sandboxed contexts: the page then
 * opens in English and remembers nothing.
 *
 * @returns The store, or null.
 */
export function browserStorage(): Storage | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage
  } catch {
    return null
  }
}

/**
 * Shows the page in the language remembered under the pack's key, where it
 * is one this tool offers; otherwise leaves it in English. Never throws.
 *
 * @param key - The pack's key, `__BRAND__.languageKey` (`src/root.tsx`).
 * @param storage - The store to read; the browser's by default.
 */
export function restoreLanguage(key: string, storage: Pick<Storage, 'getItem'> | null = browserStorage()): void {
  const tag = readLanguagePreference(storage, LANGUAGES_OFFERED, key)
  if (tag !== null) setLanguage(tag)
}

/**
 * Remembers the language a reader chose on the switcher, under the pack's
 * key, so the page opens in it next time. A store that refuses, or none, is
 * ignored: the choice then lasts as long as the page. Never throws.
 *
 * @param key - The pack's key, `__BRAND__.languageKey`.
 * @param tag - The language chosen.
 * @param storage - The store to write; the browser's by default.
 */
export function rememberLanguage(
  key: string,
  tag: LanguageTag,
  storage: Pick<Storage, 'setItem'> | null = browserStorage(),
): void {
  writeLanguagePreference(storage, tag, key)
}
