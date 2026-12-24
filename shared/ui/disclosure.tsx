/**
 * A panel of words kept closed until it is asked for: the browser's own
 * disclosure, its summary a heading, so it stays in the list of headings a
 * screen reader's user moves by, open or shut. Its styles are
 * `styles/parts/disclosure.scss`, which a page without React can take too.
 *
 * Not Carbon's accordion, whose title is no heading and stands where one is
 * not allowed. After the Finisher's System check and accessibility statement
 * (`finisher/index.html` at `ca50fd31`, its VH-88 and VH-130; UVT-41).
 */

import { Heading, Section } from '@carbon/react'
import { useEffect, useRef, type ReactNode } from 'react'

/** What a panel shows. */
export interface DisclosureProps {
  /** Its name, a heading at the level of the place it stands in: a `Section` round it takes it one down. */
  readonly title: string
  /** What it opens; a `Heading` among it is a level below the title. */
  readonly children: ReactNode
  /** Its id, by which the page's address opens it: `#accessibility-statement`. */
  readonly id?: string
}

/**
 * The panel, closed at first. From then on whether it is open is the
 * browser's to hold and never a property here, so new words, as on a change
 * of language, leave it as the reader set it.
 */
export function Disclosure({ title, children, id }: DisclosureProps) {
  const panel = useRef<HTMLDetailsElement>(null)
  const summary = useRef<HTMLElement>(null)
  useEffect(() => {
    if (id === undefined) return undefined
    const openIfAsked = () => {
      if (window.location.hash !== `#${id}` || panel.current === null) return
      panel.current.open = true
      // React draws the panel after the browser has looked for the address, so the reader is brought here: focus, for
      // the keys and a screen reader, and as much of the panel as the window holds.
      summary.current?.focus({ preventScroll: true })
      panel.current.scrollIntoView()
    }
    openIfAsked()
    // A link to the panel pressed again leaves the address as it was, which `popstate` tells and `hashchange` does not.
    window.addEventListener('hashchange', openIfAsked)
    window.addEventListener('popstate', openIfAsked)
    return () => {
      window.removeEventListener('hashchange', openIfAsked)
      window.removeEventListener('popstate', openIfAsked)
    }
  }, [id])
  return (
    <details ref={panel} className="disclosure" id={id}>
      <summary ref={summary}>
        <Heading>{title}</Heading>
      </summary>
      <Section as="div" className="disclosure-body">
        {children}
      </Section>
    </details>
  )
}
