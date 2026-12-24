/**
 * The switch below step 1, above the other five, in words, and remembered
 * (VH-131, VH-216): in the student edition, Coursework submission or Other
 * video; the staff edition has no switch (VH-129).
 *
 * Remembered in this browser, as the language is
 * (`adapters/page-language-preference.ts`), and
 * with the same guarded read and write, because a private window or a full
 * store refuses and the page works without it. Pure, so the storage failing
 * is tested in Node; the DOM is checked in the browser.
 */

import {
  VIDEO_KIND_PREFERENCE_KEY,
  VIDEO_KINDS_BY_EDITION,
  type VideoKind,
} from '../../config/video-kind'
import { EDITION, type Edition } from '../../config/edition'
import type { LanguageTag } from '../../../../shared/core/language/languages'
import { closingWords, language, t } from '../../i18n'
import type { ReadableStore, WritableStore } from './store'

/**
 * The remembered side, or `null` when nothing valid is remembered or the store
 * cannot be read. Only the student edition remembers one (VH-129): the staff
 * page has one side and never reads the store, which the two editions share
 * on one origin, so a student's side never reaches it. A side that is not the
 * edition's own (a legacy Staff video) reads as nothing remembered.
 */
export function readVideoKindPreference(
  storage: ReadableStore | null,
  edition: Edition = EDITION,
): VideoKind | null {
  if (edition === 'staff') return null
  try {
    const stored = storage?.getItem(VIDEO_KIND_PREFERENCE_KEY)
    return VIDEO_KINDS_BY_EDITION[edition].find((kind) => kind === stored) ?? null
  } catch {
    return null
  }
}

/**
 * Remembers the side, in the student edition only (VH-129); a store that
 * refuses is ignored and the tab keeps the choice.
 */
export function writeVideoKindPreference(
  storage: WritableStore | null,
  kind: VideoKind,
  edition: Edition = EDITION,
): void {
  if (edition === 'staff' || !VIDEO_KINDS_BY_EDITION[edition].includes(kind)) return
  try {
    storage?.setItem(VIDEO_KIND_PREFERENCE_KEY, kind)
  } catch {
    // Private windows and full stores refuse; the choice lives on in this tab.
  }
}

/**
 * The line under the switch: what the side chosen means for the closing,
 * quoting the words the card would carry, in the video's text language
 * (VH-132), the page's unless another is given. Read on demand, never
 * announced: it is the switch's own result.
 */
export function videoKindResultText(
  kind: VideoKind,
  wordsLanguage: LanguageTag = language(),
): string {
  return t().videoKind.result[kind]({ words: closingWords(wordsLanguage) })
}
