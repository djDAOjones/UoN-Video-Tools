/**
 * The page's language switcher, for the header band after the logo: a
 * `Choice` of the languages offered, each named in its own and carrying its
 * own `lang`, and below them a visible `StatusLine`. Its styles are
 * `language-switcher` in `styles/page.scss`, over `choice`.
 *
 * From Name Graphics' `src/ui/language-switcher.tsx` at `bc59d30f` (UVT-25),
 * its words, its languages and what a press does passed in.
 */

import { useState } from 'react'

import type { LanguageTag } from '../core/language/languages'
import { languageOptions } from '../core/language/options'
import { Choice } from './choice'
import { StatusLine } from './status-line'

/** What the switcher shows, in the language shown, and what it does with a press. */
export interface LanguageSwitcherProps {
  /** The group's name, such as "Page language". */
  readonly label: string
  /** The languages the page offers, in the order drawn. */
  readonly offered: readonly LanguageTag[]
  /** The language the page is shown in now. */
  readonly shown: LanguageTag
  /** What the status says once the page is shown in the language chosen, in that language. */
  readonly switched: string
  /** Called when another language is chosen: the tool shows the page in it, at once or when its words have come, and remembers it. */
  readonly onSwitch: (tag: LanguageTag) => void
}

/**
 * The switcher, or nothing where only one language is offered.
 *
 * The status speaks only when a press changes the language, and once the page
 * is shown in it, however long that takes and whatever is pressed meanwhile. A
 * press on the language already shown changes nothing, which its
 * `aria-current` already says, and a remembered choice restored before the
 * first render is no one's press, so both leave it empty. Focus stays on the
 * button pressed.
 */
export function LanguageSwitcher({ label, offered, shown, switched, onSwitch }: LanguageSwitcherProps) {
  /** The language shown when another was last chosen, until a press that changes nothing: the page has changed once it is another. */
  const [changedFrom, setChangedFrom] = useState<LanguageTag | null>(null)
  const hasChanged = changedFrom !== null && changedFrom !== shown
  const options = languageOptions(offered, shown)
  if (options.length === 0) return null
  return (
    <Choice
      className="language-switcher"
      label={label}
      options={options.map(({ tag, name }) => ({ id: tag, name, lang: tag }))}
      chosen={shown}
      onChoose={(tag) => {
        if (tag !== shown) {
          setChangedFrom(shown)
          onSwitch(tag)
        } else if (hasChanged) {
          setChangedFrom(null)
        }
      }}
    >
      <StatusLine className="language-status" says={hasChanged ? switched : ''} />
    </Choice>
  )
}
