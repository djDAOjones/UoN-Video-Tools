/**
 * The frame every page is drawn in: the skip link, the header band, the
 * content and the footer band. Its styles are `frame` in `styles/page.scss`,
 * over the theme in `styles/carbon-theme.scss`.
 *
 * From Name Graphics' `src/ui/App.tsx` at `bc59d30f` (UVT-25).
 */

import { SkipToContent } from '@carbon/react'
import type { ReactNode } from 'react'

/** The content's id, which the skip link leads to. */
const MAIN_ID = 'main'

/** What a page puts in its frame. */
export interface PageFrameProps {
  /** The skip link's words, in the page's language. */
  readonly skipLink: string
  /** The class that re-assigns the colour roles on the bands, the one the theme was given. */
  readonly bandClass: string
  /** The header band's contents, a logo of class `brand-logo` first where there is one. */
  readonly header: ReactNode
  /** The content, its first heading the page's name. */
  readonly children: ReactNode
  /** The footer band's contents. */
  readonly footer: ReactNode
}

/**
 * The frame, around one page's content.
 *
 * The header band is deliberately not sticky: a band that follows the scroll
 * can sit on top of the focused control (WCAG 2.4.12), so Carbon's UI shell
 * header, which is fixed, is not used.
 */
export function PageFrame({ skipLink, bandClass, header, children, footer }: PageFrameProps) {
  return (
    <>
      {/* Drawn over the header band when focused, so in the band's roles. */}
      <SkipToContent className={bandClass} href={`#${MAIN_ID}`}>
        {skipLink}
      </SkipToContent>
      <header className={`band band--header ${bandClass}`}>
        <div className="band-inner">{header}</div>
      </header>
      {/* Focusable by script and by the skip link alone (-1, never in the Tab
          order), so following the skip link puts focus in the content and the
          next Tab goes on from there in every browser. */}
      <main className="main" id={MAIN_ID} tabIndex={-1}>
        {children}
      </main>
      <footer className={`band band--footer ${bandClass}`}>
        <div className="band-inner">{footer}</div>
      </footer>
    </>
  )
}
