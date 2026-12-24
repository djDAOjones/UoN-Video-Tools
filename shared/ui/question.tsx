/**
 * The question asked before something the reader made is let go: keep it, the
 * safe answer first, or discard it (WCAG 3.3.6). In the page, not over it,
 * where the press that raised it was. Its styles are `question` in
 * `styles/page.scss`, and its buttons `buttons` in `styles/carbon-theme.scss`.
 *
 * From `Question` in RE in Schools' `src/ui/App.tsx` at `894ffb77` (UVT-25),
 * its words passed in and the focus its page moved now its own.
 */

import { Button } from '@carbon/react'
import { useEffect, useId, useRef, type ReactNode } from 'react'

/** What the question says, and its two answers. */
export interface QuestionProps {
  readonly title: string
  /** Why it is asked, and what would be lost: one paragraph's words. */
  readonly children: ReactNode
  readonly keepLabel: string
  readonly discardLabel: string
  readonly onKeep: () => void
  readonly onDiscard: () => void
}

/**
 * The question. Focus goes to its safe answer when it appears; a tool that
 * asks another in its place gives each a `key`, so the new one takes focus
 * too. Once answered, the tool takes it away and puts focus back where the
 * question was raised, since only it knows where that is.
 */
export function Question({ title, children, keepLabel, discardLabel, onKeep, onDiscard }: QuestionProps) {
  const id = useId()
  const keep = useRef<HTMLButtonElement>(null)
  useEffect(() => keep.current?.focus(), [])
  return (
    <div className="question" role="group" aria-labelledby={`${id}-title`} aria-describedby={`${id}-why`}>
      <p id={`${id}-title`} className="question-title">
        {title}
      </p>
      <p id={`${id}-why`}>{children}</p>
      <div className="question-actions">
        <Button ref={keep} kind="primary" onClick={onKeep}>
          {keepLabel}
        </Button>
        <Button kind="tertiary" onClick={onDiscard}>
          {discardLabel}
        </Button>
      </div>
    </div>
  )
}
