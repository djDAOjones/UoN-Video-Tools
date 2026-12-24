/**
 * Something over the page: the browser's own `<dialog>`, opened by its own
 * `showModal()`, which keeps focus inside, closes on Escape and gives focus
 * back by itself. Named by its heading, where focus begins, so it is read from
 * the top. Its styles are `styles/parts/dialog.scss`.
 *
 * Not Carbon's `Modal` or `ComposedModal`: both put "Focus sentinel" in the
 * page in English, whatever its language, and the second can take focus as the
 * page loads. From the Finisher's problem report, in its `index.html` and
 * `src/styles/app.css` at `ca50fd31` (UVT-42).
 */

import { Button, Heading, Section } from '@carbon/react'
import { useId, useLayoutEffect, useRef, type ReactNode, type RefObject, type SyntheticEvent } from 'react'

/** What the dialog shows, and who opened it. */
export interface DialogProps {
  readonly isOpen: boolean
  /** Its heading, by which it is named. */
  readonly title: string
  /** What it holds, in the page only while it is open: what is typed there is kept by the tool, above it. */
  readonly children: ReactNode
  /** The tool's own buttons, before the one that closes: the main one first. */
  readonly actions?: ReactNode
  readonly closeLabel: string
  /** The control that opened it, to have focus back. Where there are several, the tool points this at the one pressed. */
  readonly opener: RefObject<HTMLElement | null>
  /** Its button or Escape asks for it to be closed, or the browser has closed it: the tool then says it is not open. */
  readonly onClose: () => void
}

/**
 * The dialog, closed or open as the tool says. A press beside it does nothing,
 * so what is typed there is not let go by a slip.
 */
export function Dialog({ isOpen, title, children, actions, closeLabel, opener, onClose }: DialogProps) {
  const titleId = useId()
  const dialog = useRef<HTMLDialogElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)

  // The newest one, so a tool that passes a new object each time does not close the dialog and open it again.
  const newestOpener = useRef(opener)
  useLayoutEffect(() => {
    newestOpener.current = opener
  })

  useLayoutEffect(() => {
    const element = dialog.current
    if (!isOpen || element === null) return undefined
    // The browser gives focus back to what had it at this moment, and in Safari and Firefox on a Mac a button that is
    // pressed does not take it.
    newestOpener.current.current?.focus({ preventScroll: true })
    element.showModal()
    heading.current?.focus()
    // Closed before it leaves the page, too, since focus is given back only by closing.
    return () => element.close()
  }, [isOpen])

  /** Escape, heard before the browser closes it, so the tool's word and the dialog never differ. A file field's own cancel comes up here too. */
  const cancelled = (event: SyntheticEvent) => {
    if (event.target !== event.currentTarget) return
    event.preventDefault()
    onClose()
  }

  /** Closed by the browser without asking, as Chrome does on a second Escape: news only where the tool still has it open. */
  const closed = (event: SyntheticEvent) => {
    if (event.target === event.currentTarget && isOpen && dialog.current?.open !== true) onClose()
  }

  return (
    <Section as="dialog" ref={dialog} className="dialog" aria-labelledby={titleId} onCancel={cancelled} onClose={closed}>
      {isOpen && (
        <>
          <Heading ref={heading} id={titleId} className="dialog-title" tabIndex={-1}>
            {title}
          </Heading>
          {children}
          <div className="dialog-actions">
            {actions}
            <Button kind="tertiary" onClick={onClose}>
              {closeLabel}
            </Button>
          </div>
        </>
      )}
    </Section>
  )
}
