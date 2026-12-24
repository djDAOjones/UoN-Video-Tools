/**
 * The seed's page in Carbon React (VNG-15), the page shell VNG-1 wrote in
 * `index.html`, after the Finisher's (`finisher/` at 27f51dd): the skip link,
 * the header band, the title and the promise, and the footer band's version line. The starter's sample form, its model,
 * validation and local-storage adapter are not carried (VNG-14): nothing
 * typed is stored (the rules' Always). Its words are the current language's
 * table (VNG-4, `src/i18n/`). The form is `graphic-form.tsx`'s (VNG-5).
 */

import { Heading, SkipToContent } from '@carbon/react'

import { t } from '../i18n'
import { brandLogo } from './brand'
import { GraphicForm } from './graphic-form'
import { LanguageSwitcher } from './language-switcher'
import { MachineNote } from './machine-note'
import { useLanguage } from './use-language'

/** What the page shows that is worked out at start-up. */
export interface AppProps {
  /** The version line's words, from the core's `versionLine`. */
  version: string
  /** True on the development server, where the version line says "development" in English whatever the page's language. */
  development: boolean
}

/**
 * The page, mounted once by `src/root.tsx`, in the current language: it
 * renders again when the language changes (`useLanguage`), and reads nothing
 * else outside its props.
 *
 * The header band is deliberately not sticky: a band that follows the scroll
 * can sit on top of the focused control (WCAG 2.4.11), so Carbon's UI shell
 * header, which is fixed, is not used. `on-brand` re-assigns the colour
 * roles, so everything inside a band is drawn, and contrast-tested, as light
 * on the band's ground. The active pack's logo is drawn in `#brand-header`
 * (VNG-2), with its text alternative; the neutral pack has none. The page
 * language switcher follows it in the band (VNG-4), and the machine-translation
 * note opens the content on a translated page.
 */
export function App({ version, development }: AppProps) {
  useLanguage()
  const words = t()
  return (
    <>
      {/* Drawn over the header band when focused, so in the band's roles. */}
      <SkipToContent className="on-brand" href="#main">
        {words.app.skipLink}
      </SkipToContent>
      <header className="band band--header on-brand">
        <div className="band-inner" id="brand-header">
          {brandLogo && (
            <svg
              className="brand-logo"
              viewBox={brandLogo.viewBox}
              role="img"
              aria-label={brandLogo.alt}
              lang="en-GB"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path fill="currentColor" fillRule="evenodd" d={brandLogo.path} />
            </svg>
          )}
          <LanguageSwitcher />
        </div>
      </header>
      {/* Focusable by script and by the skip link alone (-1, never in the
          Tab order), so following the skip link puts focus in the content
          and the next Tab goes on from there in every browser (VNG-15). */}
      <main className="main" id="main" tabIndex={-1}>
        <MachineNote />
        {/* The title belongs to the content, not the band, as in the Finisher.
            Outside any Carbon `Section`, so `Heading` is the page's h1; each
            step, a `Section`, gets an h2 by itself. */}
        <Heading className="page-title">{words.app.title}</Heading>
        {/* The promise: paragraphs spaced by their margins, not a Carbon
            Stack's gap (src/styles/app.css). */}
        <div className="lede">
          <p>{words.lede.promise}</p>
          <p>{words.lede.privacy}</p>
        </div>
        <GraphicForm />
      </main>
      <footer className="band band--footer on-brand">
        <div className="band-inner">
          {/* The core's words: a build id, and in development the English word
              "development", marked so on a translated page (VNG-4). */}
          <p className="version" lang={development ? 'en-GB' : undefined}>
            {version}
          </p>
        </div>
      </footer>
    </>
  )
}
