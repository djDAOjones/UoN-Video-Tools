/**
 * The page languages every tool may offer, and each language's name in
 * itself (VH-105; UVT-15). The Finisher's declarations from
 * `src/config/languages.ts` at `f334d3f7`, unchanged; which languages a tool
 * offers, and which of its tables a computer translated, stay the tool's own.
 *
 * English is the default and the fallback; Simplified Chinese is read at the
 * Ningbo and Malaysia campuses, Bahasa Malaysia at the second.
 */

/** BCP 47 tags, as `document.documentElement.lang` and `Intl` take them. */
export type LanguageTag = 'en-GB' | 'zh-Hans' | 'ms-MY'

/** The language the page starts in when nothing is remembered. No negotiation from the browser's own language: a remembered choice is the user's, a guessed one is not. */
export const DEFAULT_LANGUAGE: LanguageTag = 'en-GB'

/**
 * Each language's name in its own language and script — the one label a
 * reader who does not read the page's current language can still find.
 * Signed off 2026-10-01; the exact Chinese and Malay forms are the
 * reviewers' to confirm. The Chinese is 中文, not 简体中文, on the owner's
 * word (VH-227): one Chinese is offered, and naming its script suggested a
 * Traditional one beside it. The tag stays `zh-Hans`.
 */
export const LANGUAGE_NAMES: Readonly<Record<LanguageTag, string>> = {
  'en-GB': 'English',
  'zh-Hans': '中文',
  'ms-MY': 'Bahasa Malaysia',
}
