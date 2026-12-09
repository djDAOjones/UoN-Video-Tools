/**
 * The note on a page a computer translated (VNG-4): the Finisher's (its
 * decision of 2026-10-18, live and marked as machine translation), in the
 * lobbies' inline notification in its info form, at the top of the content.
 * Shown while the language's register table is unreviewed
 * (`isMachineTranslated`, VNG-12), never in English; its link only where the
 * brand pack has an address for better wording (`translationFeedback`), so
 * the neutral build's note has none.
 */

import { LANGUAGE_NAMES } from '../../../shared/core/language/languages'
import { translationFeedbackMailto } from '../core/translation-feedback'
import { t } from '../i18n'
import { enGB } from '../i18n/en-GB'
import { isMachineTranslated } from '../i18n/register-tables'
import { useLanguage } from './use-language'

/** The note, in the language shown, or nothing where a person wrote the words. */
export function MachineNote() {
  const shown = useLanguage()
  if (!isMachineTranslated(shown)) return null
  const words = t().language.machine
  const address = __BRAND__.translationFeedback
  return (
    <section className="notification" aria-labelledby="machine-note-title">
      <p className="notification-title" id="machine-note-title">
        {words.title}
      </p>
      <p>{words.text}</p>
      {address !== null && (
        <p>
          {/* The subject in English, the page's title and the language's own name, so the mailbox can sort it. */}
          <a href={translationFeedbackMailto(address, enGB.app.title, LANGUAGE_NAMES[shown])}>
            {words.link({ address })}
          </a>
        </p>
      )}
    </section>
  )
}
