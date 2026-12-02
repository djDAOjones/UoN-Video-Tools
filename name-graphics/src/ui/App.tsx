/**
 * The seed's page in Carbon React (VNG-15), the page shell VNG-1 wrote in
 * `index.html`, after the Finisher's (`finisher/` at 27f51dd): the skip link,
 * the header band, the title, the promise and the empty state, and the
 * footer band's version line. The starter's sample form, its model,
 * validation and local-storage adapter are not carried (VNG-14): nothing
 * typed is stored (the rules' Always). English only; VNG-4 adds zh-Hans and
 * ms-MY, VNG-5 the form.
 */

import { Heading, SkipToContent } from '@carbon/react'

import { brandLogo } from './brand'

/** What the page shows that is worked out at start-up. */
export interface AppProps {
  /** The version line's words, from the core's `versionLine`. */
  version: string
}

/**
 * The page, mounted once by `src/root.tsx`. Pure: no state, nothing read or
 * written outside the render.
 *
 * The header band is deliberately not sticky: a band that follows the scroll
 * can sit on top of the focused control (WCAG 2.4.11), so Carbon's UI shell
 * header, which is fixed, is not used. `on-brand` re-assigns the colour
 * roles, so everything inside a band is drawn, and contrast-tested, as light
 * on the band's ground. The active pack's logo is drawn in `#brand-header`
 * (VNG-2), with its text alternative; the neutral pack has none, and the band
 * is then empty.
 */
export function App({ version }: AppProps) {
  return (
    <>
      {/* Drawn over the header band when focused, so in the band's roles. */}
      <SkipToContent className="on-brand" href="#main">
        Skip to main content
      </SkipToContent>
      <header className="band band--header on-brand">
        <div className="band-inner" id="brand-header">
          {brandLogo && <img className="brand-logo" src={brandLogo.src} alt={brandLogo.alt} />}
        </div>
      </header>
      {/* Focusable by script and by the skip link alone (-1, never in the
          Tab order), so following the skip link puts focus in the content
          and the next Tab goes on from there in every browser (VNG-15). */}
      <main className="main" id="main" tabIndex={-1}>
        {/* The title belongs to the content, not the band, as in the Finisher.
            Outside any Carbon `Section`, so `Heading` is the page's h1; a
            later item's panel in a `Section` gets an h2 by itself. */}
        <Heading className="page-title">Video Name Graphics</Heading>
        {/* The promise, then the empty state said rather than left blank
            (UI-STANDARDS.md -> Empty and no-data states). Paragraphs spaced
            by their margins, not a Carbon Stack's gap (src/styles/app.css). */}
        <div className="lede">
          <p>
            Make a name graphic for your video: your name, and a second line if you want one, such as your role. Save
            it as a transparent video to lay over your footage in Clipchamp, or as a still picture.
          </p>
          <p>The graphic is made on your device, and nothing you type is uploaded.</p>
          <p>This preview cannot make a graphic yet.</p>
        </div>
      </main>
      <footer className="band band--footer on-brand">
        <div className="band-inner">
          <p className="version">{version}</p>
        </div>
      </footer>
    </>
  )
}
