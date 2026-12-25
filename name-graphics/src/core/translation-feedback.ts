/**
 * The link on the machine-translation note (VNG-4): an email to the address
 * the brand pack gives (`translationFeedback` in `../shared/brand/<id>/pack.json`),
 * after the Finisher's `translationFeedbackMailto`
 * (`finisher/src/ui/language-switcher.ts`). Pure, and on the core layer: the
 * page passes in the address, its English title and the language's name.
 */

/**
 * The `mailto:` link for better wording in one language: the pack's address
 * and a subject naming the page, in English so the one mailbox can sort it,
 * and the language in its own name, as the Finisher writes it
 * (`<name> translation: <language>`). Nothing typed on the page goes in it
 * (the rules' Always), and no body is prefilled: what to say is the reader's.
 *
 * @param address - The pack's one plain address, held to that shape by `../shared/brand/packs.mjs`; a `%` in it, which
 *   that shape allows, is written `%25`, so the address the mail program reads is the pack's (Codex's close check).
 * @param title - The page's title in English, whatever language is shown.
 * @param languageName - The language's name in its own language and script.
 * @returns The link, its subject percent-encoded.
 */
export function translationFeedbackMailto(
  address: string,
  title: string,
  languageName: string,
): string {
  return `mailto:${address.replaceAll('%', '%25')}?subject=${encodeURIComponent(`${title} translation: ${languageName}`)}`
}
