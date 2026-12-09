/**
 * The document's own words in the language shown (VNG-4): `<html lang>`, the
 * title and the description, which React does not render. Set once after the
 * remembered language is restored, before the first render, and again on every
 * change, so they follow a press at once with the page's words.
 * `index.html` stays English, the page's words before the script runs.
 */

import { language, t } from '../i18n'

/** Puts the current language on the document: its `lang`, its title and its description. */
export function showDocumentText(): void {
  const words = t().app
  document.documentElement.lang = language()
  document.title = words.title
  document.querySelector('meta[name="description"]')?.setAttribute('content', words.description)
}
