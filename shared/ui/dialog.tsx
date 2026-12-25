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
import { useId, useLayoutEffect, useRef, type FocusEvent, type ReactNode, type RefObject, type SyntheticEvent } from 'react'
import { flushSync } from 'react-dom'

/** Marks a control whose focus outline is drawn inside it, for `styles/parts/dialog.scss`. */
const OUTLINE_INSIDE = 'data-outline-inside'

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
  // Whether a press is under way in it, which gives focus between its two halves.
  const isPressing = useRef(false)

  // The newest ones, so a tool that passes new objects each time does not close the dialog and open it again.
  const newest = useRef({ opener, onClose })
  useLayoutEffect(() => {
    newest.current = { opener, onClose }
  })

  useLayoutEffect(() => {
    const element = dialog.current
    if (!isOpen || element === null) return undefined
    // The browser gives focus back to what had it at this moment, and in Safari and Firefox on a Mac a button that is
    // pressed does not take it.
    newest.current.opener.current?.focus({ preventScroll: true })
    // Closed without asking, as by a `<form method="dialog">` in it or, in Chrome, a second Escape: heard by its `open`
    // going, and drawn at once, so it is done before anybody can press again. The browser's own `close` comes later, when
    // the opener may have been pressed already, for a dialog the tool still had open.
    const closing = new MutationObserver(() => {
      if (!element.open) flushSync(() => newest.current.onClose())
    })
    closing.observe(element, { attributeFilter: ['open'] })
    // Marked for `showModal()` to begin on it: with focus on the first field first, Firefox scrolls down to that field
    // later, and in a short window leaves the heading out of view. Not by React's `autoFocus`, which draws no attribute.
    heading.current?.setAttribute('autofocus', '')
    element.showModal()
    heading.current?.focus()
    // Closed before it leaves the page, too, since focus is given back only by closing; by the tool's word, so no news to it.
    return () => {
      closing.disconnect()
      element.close()
      // A press cut short by the closing ends outside it, unheard.
      isPressing.current = false
    }
  }, [isOpen])

  /** Escape, heard before the browser closes it, so the tool's word and the dialog never differ. A file field's own cancel comes up here too. */
  const cancelled = (event: SyntheticEvent) => {
    if (event.target !== event.currentTarget) return
    event.preventDefault()
    onClose()
  }

  /**
   * Brings all of a control into view as it takes focus by key: in a short window Safari shows a field's words and
   * leaves its edges cut (2.4.12). Never under a press, which would then miss what it was aimed at. Moved by what is
   * cut and by its own scroll margin, or as much of that as fits: the browser's `scrollIntoView` counts the whole
   * margin, and so cuts a control nearly as tall as the dialog. A taller one is left to the browser. Where the dialog
   * has no room for the focus outline above and below a control, by key or by press, the control is marked for its
   * styles to draw it inside (2.4.13).
   */
  const focused = ({ target, currentTarget }: FocusEvent<HTMLDialogElement>) => {
    const control = target.getBoundingClientRect()
    const spare = (currentTarget.clientHeight - control.height) / 2
    // By the outline's own tokens, not as it is drawn now: a button that is pressed shows none until a key is, and no
    // focus comes with that.
    const tokens = getComputedStyle(target)
    const length = (...names: string[]) => names.map((name) => parseFloat(tokens.getPropertyValue(name))).find((px) => !Number.isNaN(px)) ?? 0
    target.toggleAttribute(OUTLINE_INSIDE, spare < length('--focus-outline-width', '--focus-width') + length('--focus-offset'))
    if (isPressing.current || !target.matches(':focus-visible')) return
    const top = currentTarget.getBoundingClientRect().top + currentTarget.clientTop
    const bottom = top + currentTarget.clientHeight
    if (spare < 0) return
    const room = Math.min(spare, parseFloat(getComputedStyle(target).scrollMarginBlockStart) || 0)
    if (control.top - room < top) currentTarget.scrollTop += control.top - room - top
    else if (control.bottom + room > bottom) currentTarget.scrollTop += control.bottom + room - bottom
  }

  return (
    <Section
      as="dialog"
      ref={dialog}
      className="dialog"
      aria-labelledby={titleId}
      onCancel={cancelled}
      onMouseDownCapture={() => {
        isPressing.current = true
      }}
      onMouseUpCapture={() => {
        isPressing.current = false
      }}
      onFocus={focused}
    >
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
