/**
 * The page's current language (VNG-4), after the Finisher's `src/i18n/index.ts`
 * (VH-105): one table at a time, compiled once per language by the shared
 * compiler, read at the moment a message is needed. `t()` is the whole API for
 * what the page says; `setLanguage` and `onLanguageChange` are the
 * switcher's, and React reads the language through `useLanguage`
 * (`src/ui/use-language.ts`), so the page renders again when it changes.
 *
 * Chinese and Malay come from the translation register every tool shares
 * (VNG-12), through `register-tables.ts`: each message the register's, or
 * English's where the register has none to give yet. The page has no video
 * with a language of its own.
 */

import { compile, type Compiled, type Shape } from '../../../shared/core/language/compile'
import { DEFAULT_LANGUAGE, type LanguageTag } from '../../../shared/core/language/languages'
import { enGB } from './en-GB'
import { fromRegister, REGISTER_TABLES } from './register-tables'

/** The shape every table must have: English's keys, each message a string with English's placeholders. */
export type Messages = Shape<typeof enGB>

/**
 * What the page calls: English's keys, a message with placeholders as a
 * function of them; `meta.locale` the shown table's tag, not English's literal.
 */
export type PageText = Omit<Compiled<typeof enGB>, 'meta'> & {
  readonly meta: { readonly locale: LanguageTag }
}

/** Every table, by tag. Having a table is not being offered: `LANGUAGES_OFFERED` (`src/config/languages.ts`) turns a language on. */
export const LANGUAGE_TABLES: Readonly<Record<LanguageTag, Messages>> = {
  'en-GB': enGB,
  'zh-Hans': fromRegister('zh-Hans', REGISTER_TABLES['zh-Hans']),
  'ms-MY': fromRegister('ms-MY', REGISTER_TABLES['ms-MY']),
}

const compiled = new Map<LanguageTag, PageText>()

/** A table's API, built once per language. */
function textFor(tag: LanguageTag): PageText {
  let text = compiled.get(tag)
  if (!text) {
    text = compile<typeof enGB>(LANGUAGE_TABLES[tag])
    compiled.set(tag, text)
  }
  return text
}

let current: LanguageTag = DEFAULT_LANGUAGE
const listeners = new Set<(tag: LanguageTag) => void>()

/** The messages for the page's current language. */
export function t(): PageText {
  return textFor(current)
}

/** The language the page is shown in, for `lang` attributes and for naming it. */
export function language(): LanguageTag {
  return current
}

/**
 * Switches the language and tells every listener, which is how the page
 * renders its words again. Switching to the current language does nothing,
 * so no listener hears a change that did not happen.
 *
 * @param tag - The language to show the page in.
 */
export function setLanguage(tag: LanguageTag): void {
  if (tag === current) return
  current = tag
  for (const listener of listeners) listener(tag)
}

/**
 * Registers a listener for a language change.
 *
 * @param listener - Called with the new language after each change.
 * @returns The way to stop listening.
 */
export function onLanguageChange(listener: (tag: LanguageTag) => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}
