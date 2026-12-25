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

/** Whether the page's address asks for `id`, looked for as the browser looks: its end as written, then decoded. */
function isAskedFor(id: string): boolean {
  const asked = window.location.hash.slice(1)
  if (asked === id) return true
  if (document.getElementById(asked) !== null) return false
  try {
    return decodeURIComponent(asked) === id
  } catch {
    return false // A stray "%", which decodes to nothing.
  }
}

/** Whether `link`, by its own target or the page's, opens in this window and not in another tab or frame. */
function opensHere(link: HTMLAnchorElement): boolean {
  const target = link.target || document.querySelector<HTMLBaseElement>('base[target]')?.target || '_self'
  const name = target.toLowerCase()
  if (name === '_top') return window.top === window
  if (name === '_parent') return window.parent === window
  return name === '_self' || target === window.name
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
      if (!isAskedFor(id) || panel.current === null) return
      panel.current.open = true
      // React draws the panel after the browser has looked for the address, so the reader is brought here: focus, for
      // the keys and a screen reader, and as much of the panel as the window holds.
      summary.current?.focus({ preventScroll: true })
      panel.current.scrollIntoView()
    }
    // A link to the panel pressed again, once it was closed, leaves the address as it was, and not every browser tells
    // of that: Firefox does not. Caught before anything on the page can keep the press to itself, and acted on two
    // frames later, unless something refused it: by then the browser has followed the link, which takes focus off the
    // page, in Firefox after a moment. A press that opens another tab or saves a file is not for here.
    const onClick = (event: MouseEvent) => {
      const link = event.target instanceof Element ? event.target.closest('a') : null
      if (link?.href !== window.location.href || !opensHere(link) || link.hasAttribute('download')) return
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => {
          if (!event.defaultPrevented) openIfAsked()
        })
      })
    }
    openIfAsked()
    window.addEventListener('hashchange', openIfAsked)
    document.addEventListener('click', onClick, true)
    return () => {
      window.removeEventListener('hashchange', openIfAsked)
      document.removeEventListener('click', onClick, true)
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
