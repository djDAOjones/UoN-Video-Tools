/**
 * The page language switcher (VNG-4), in the header band after the logo: the
 * lobbies' form (`lobby/Lobby.tsx`, the parent's UVT-11, step 5) in React. A
 * `Choice` of three languages, each named in its own and carrying its own
 * `lang`; and below them a visible `StatusLine`.
 *
 * Unlike the lobbies, the status speaks only when a press changes the
 * language: a press on the language already shown changes nothing, which its
 * `aria-current` already says, and a remembered choice restored before the
 * first render is no one's press (`src/i18n/remembered.ts`), so both leave it
 * empty. Focus stays on the button pressed, by key or by pointer.
 */

import { useState } from 'react'

import { LANGUAGE_NAMES, type LanguageTag } from '../../../shared/core/language/languages'
import { languageOptions } from '../../../shared/core/language/options'
import { LANGUAGES_OFFERED } from '../config/languages'
import { language, setLanguage, t } from '../i18n'
import { rememberLanguage } from '../i18n/remembered'
import { Choice } from './choice'
import { StatusLine } from './status-line'
import { useLanguage } from './use-language'

/**
 * The switcher, or nothing where only one language is offered
 * (`languageOptions`). The page's other words follow a press at once: the
 * language store tells every reader (`useLanguage`, `src/ui/document-text.ts`).
 */
export function LanguageSwitcher() {
  const shown = useLanguage()
  const [status, setStatus] = useState('')
  const options = languageOptions(LANGUAGES_OFFERED, shown)
  if (options.length === 0) return null

  /** A press: the language shown, remembered and said, or, where it is already shown, nothing said. */
  const choose = (tag: LanguageTag) => {
    if (tag === language()) {
      setStatus('')
      return
    }
    setLanguage(tag)
    rememberLanguage(__BRAND__.languageKey, tag)
    setStatus(t().language.switched({ name: LANGUAGE_NAMES[tag] }))
  }

  const words = t().language
  return (
    <Choice
      className="language-switcher"
      label={words.label}
      options={options.map(({ tag, name }) => ({ id: tag, name, lang: tag }))}
      chosen={shown}
      onChoose={choose}
    >
      <StatusLine className="language-status" says={status} />
    </Choice>
  )
}
