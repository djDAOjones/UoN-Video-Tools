/**
 * The video's text language on the page (VH-132): the pick remembered in this
 * browser, with the page's guarded read and write, and its words drawn marked
 * as their own language. The rule is `src/core/interface/video-language.ts`'s.
 * A refusing store is tested in Node; the DOM is checked in the browser.
 */

import type { LanguageTag } from '../../../shared/core/language/languages'
import {
  readLanguagePreference,
  writeLanguagePreference,
} from '../../../shared/core/language/preference'
import { VIDEO_LANGUAGE_PREFERENCE_KEY } from '../config/languages'
import type { TextPart } from '../core/interface/video-language'

/** The remembered pick, or `null` when none is remembered, it is no longer offered, or the store cannot be read. */
export function readVideoLanguagePreference(
  storage: Pick<Storage, 'getItem'> | null,
  offered: readonly LanguageTag[],
): LanguageTag | null {
  return readLanguagePreference(storage, offered, VIDEO_LANGUAGE_PREFERENCE_KEY)
}

/** Remembers a pick; a store that refuses is ignored and the tab keeps it. */
export function writeVideoLanguagePreference(
  storage: Pick<Storage, 'setItem'> | null,
  tag: LanguageTag,
): void {
  writeLanguagePreference(storage, tag, VIDEO_LANGUAGE_PREFERENCE_KEY)
}

/** Writes `parts` into `element` in place of what it held: a run in its own language as a `lang` span. */
export function paintParts(element: HTMLElement, parts: readonly TextPart[]): void {
  element.replaceChildren(
    ...parts.map(({ text, lang }) => {
      if (lang === null) return text
      const span = document.createElement('span')
      span.lang = lang
      span.textContent = text
      return span
    }),
  )
}
