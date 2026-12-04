// The lobby's one script (UVT-11): the page language, chosen by its buttons,
// remembered under the one key every tool shares, as the Finisher remembers it,
// and said in a status seen and heard; and, on the staff lobby, the Copy
// address button and its status.
// The build inlines it as this function's own source called with the page's
// data (lobby/Lobby.tsx), so it stands alone: it reads only its argument and
// the browser's globals. Without it the page stays in English, the switch and
// the button stay hidden, and every link works. It registers no service worker
// (rules, Always) and sends nothing anywhere.
import type { LanguageTag } from './words'

/**
 * What the script is given: this page's words alone, so the student lobby's
 * script names nothing of the staff side (rules, Always).
 */
export interface LobbyScriptData {
  /** Where the chosen page language is remembered, the key every tool shares (shared/core/language-preference.ts). */
  readonly key: string
  /** The page's languages, in the switch's order, the page's own first. */
  readonly languages: readonly LanguageTag[]
  /**
   * Each language's words for this page, by the `data-text` key of the element
   * that shows them, with `title` for the document's title and the statuses
   * `switched`, `copied` and `copyFailed`.
   */
  readonly words: Readonly<Record<LanguageTag, Readonly<Record<string, string>>>>
  /** Each language's better-wording link, a `mailto:` with its subject, or null where a person wrote the words. */
  readonly feedback: Readonly<Record<LanguageTag, string | null>>
}

/**
 * Starts the page's behaviour: shows the switch and the copy button, puts the
 * page in the remembered language without announcing it, and listens.
 *
 * @param data the page's words, languages and links
 */
export function startLobby(data: LobbyScriptData): void {
  const languageStatus = document.getElementById('language-status')
  const note = document.getElementById('machine-note')
  const noteLink = document.getElementById('machine-note-link')
  const copy = document.getElementById('copy-address')
  const copyStatus = document.getElementById('copy-status')
  const address = document.getElementById('student-lobby-address')
  const buttons = [...document.querySelectorAll<HTMLButtonElement>('#language-switcher button[data-language]')]
  const isLanguage = (value: unknown): value is LanguageTag => data.languages.some((tag) => tag === value)
  let current: LanguageTag = data.languages[0] ?? 'en-GB'
  // Each copy's number: only the latest may say how it went, and a language
  // press forgets any still waiting, so a late answer never overwrites a newer one.
  let copyRequest = 0

  const show = (tag: LanguageTag, announce: boolean): void => {
    current = tag
    const words = data.words[tag]
    document.documentElement.lang = tag
    if (words.title !== undefined) document.title = words.title
    for (const element of document.querySelectorAll<HTMLElement>('[data-text]')) {
      const text = words[element.dataset.text ?? '']
      if (text !== undefined) element.textContent = text
    }
    const link = data.feedback[tag]
    if (note) note.hidden = link === null
    if (noteLink instanceof HTMLAnchorElement && link !== null) noteLink.href = link
    for (const button of buttons) {
      if (button.dataset.language === tag) button.setAttribute('aria-current', 'true')
      else button.removeAttribute('aria-current')
    }
    copyRequest += 1
    if (copyStatus) copyStatus.textContent = ''
    if (languageStatus) languageStatus.textContent = announce ? (words.switched ?? '') : ''
  }

  let remembered: string | null = null
  try {
    remembered = localStorage.getItem(data.key)
  } catch {
    // A private window or a blocked store: the page opens in its own language.
  }
  if (isLanguage(remembered) && remembered !== current) show(remembered, false)

  for (const button of buttons) {
    button.addEventListener('click', () => {
      const tag = button.dataset.language
      if (!isLanguage(tag)) return
      // Said again when the current language is pressed, so every press is answered.
      show(tag, true)
      try {
        localStorage.setItem(data.key, tag)
      } catch {
        // Private windows and full stores refuse; the choice lives on in this page.
      }
    })
  }
  document.getElementById('language-switcher')?.removeAttribute('hidden')

  if (copy && copyStatus && address) {
    const say = (request: number, key: 'copied' | 'copyFailed'): void => {
      if (request === copyRequest) copyStatus.textContent = data.words[current][key] ?? ''
    }
    copy.addEventListener('click', () => {
      copyRequest += 1
      const request = copyRequest
      // Emptied first, so the same words said again are announced again.
      copyStatus.textContent = ''
      const text = address.textContent?.trim() ?? ''
      if (!navigator.clipboard) {
        say(request, 'copyFailed')
        return
      }
      navigator.clipboard.writeText(text).then(
        () => say(request, 'copied'),
        () => say(request, 'copyFailed'),
      )
    })
    copy.removeAttribute('hidden')
  }
}
