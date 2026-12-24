/**
 * Something worth knowing, said in the page: Carbon's inline notification as
 * a region named by its title, a rail in the kind's colour on its edge. The
 * title says what the thing is, so the colour is never the only sign of its
 * kind. Nothing is announced: a tool that shows one after a press says so in
 * its own `StatusLine`. Its styles are `notice` in `styles/page.scss`.
 *
 * From the note in Name Graphics' `src/ui/machine-note.tsx` at `bc59d30f`
 * (UVT-25), with the four kinds the Finisher and RE in Schools draw.
 */

import { useId, type ReactNode } from 'react'

/** What a notice is about: a fact, a thing done, a thing to check, a thing that failed. */
export type NoticeKind = 'info' | 'success' | 'warning' | 'error'

/** What a notice shows. */
export interface NoticeProps {
  readonly kind: NoticeKind
  /** One line that says the thing whole. */
  readonly title: string
  /** Paragraphs after the title: the detail, and what to do. */
  readonly children?: ReactNode
}

/** The notice. */
export function Notice({ kind, title, children }: NoticeProps) {
  const titleId = useId()
  return (
    <section className="notification" data-kind={kind} aria-labelledby={titleId}>
      <p className="notification-title" id={titleId}>
        {title}
      </p>
      {children}
    </section>
  )
}
