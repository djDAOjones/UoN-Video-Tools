/**
 * A "?" beside words or a control, which opens a short explanation beneath:
 * a button that discloses text, worked by a press and never by hover alone.
 * The text opens in the page's flow, never floating, so it covers neither
 * what it explains nor the focus outline beside it, and it is read out as it
 * opens. Its styles are `styles/parts/help-tip.scss`.
 *
 * Not Carbon's toggletip, which floats, closes when the window loses focus,
 * answers Escape only with focus inside it and announces nothing. From the
 * Finisher's `wireToggletip` (`src/main.ts` at `ca50fd31`; UVT-41).
 */

import { useEffect, useRef, useState, type ReactNode } from 'react'

import { escapeFocusesButton, focusClosesTip } from './help-tip-rules'

/** What a help tip shows. */
export interface HelpTipProps {
  /** The id of the text it opens. */
  readonly id: string
  /** The button's name, which says what it explains, such as "About the format": all that is drawn on it is "?". */
  readonly label: string
  /** What the "?" stands beside: the words or the control it explains. */
  readonly beside: ReactNode
  /** The explanation, in paragraphs. */
  readonly children: ReactNode
}

/** The mouse's main button, whose press ends in a click. */
const MAIN_BUTTON = 0

/** What it explains, the "?", and beneath them the text while it is open. */
export function HelpTip({ id, label, beside, children }: HelpTipProps) {
  const [isOpen, setIsOpen] = useState(false)
  const button = useRef<HTMLButtonElement>(null)
  const tip = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const [mark, words] = [button.current, tip.current]
    if (!isOpen || mark === null || words === null) return undefined
    // A press on something else moves focus as the mouse goes down. Closed then, the tip would draw the page up under
    // the pointer, and the press would end on another thing and do nothing. So focus that leaves during a press closes
    // the tip once the press is over: after its click, or, where it became a drag, which has none, as the drag ends. So
    // does any press on something else, though that take no focus, as a button in Safari, and keep its click to itself.
    let isPressing = false
    let isOutside = false
    let hasLeft = false
    let afterClick: number | undefined
    const settle = () => {
      isPressing = false
      if (hasLeft || isOutside) setIsOpen(false)
    }
    const onMouseDown = (event: MouseEvent) => {
      isPressing = event.button === MAIN_BUTTON
      isOutside = isPressing && focusClosesTip(event.target, mark, words)
    }
    const onMouseUp = () => {
      isPressing = false
      afterClick = window.setTimeout(settle)
    }
    const onKey = (event: KeyboardEvent) => {
      isPressing = false
      if (event.key !== 'Escape') return
      // The key is the tip's own: a dialog the tip is in would close on it too.
      event.preventDefault()
      const isBack = escapeFocusesButton(document.activeElement, document.body, mark, words)
      setIsOpen(false)
      if (isBack) mark.focus()
    }
    const onFocus = (event: FocusEvent) => {
      hasLeft = focusClosesTip(event.target, mark, words)
      if (hasLeft && !isPressing) setIsOpen(false)
    }
    const onClick = (event: MouseEvent) => {
      if (focusClosesTip(event.target, mark, words)) setIsOpen(false)
    }
    document.addEventListener('mousedown', onMouseDown, true)
    document.addEventListener('mouseup', onMouseUp, true)
    document.addEventListener('dragend', settle, true)
    document.addEventListener('keydown', onKey)
    document.addEventListener('focusin', onFocus)
    document.addEventListener('click', onClick)
    return () => {
      window.clearTimeout(afterClick)
      document.removeEventListener('mousedown', onMouseDown, true)
      document.removeEventListener('mouseup', onMouseUp, true)
      document.removeEventListener('dragend', settle, true)
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('focusin', onFocus)
      document.removeEventListener('click', onClick)
    }
  }, [isOpen])

  return (
    <div className="help-tip">
      <div className="help-tip-row">
        <div className="help-tip-beside">{beside}</div>
        <button ref={button} type="button" className="help-tip-button" aria-label={label} aria-expanded={isOpen} aria-controls={id} onClick={() => setIsOpen(!isOpen)}>
          ?
        </button>
      </div>
      {/* In the page from the start, since a live region added with its words may not be read. */}
      <div aria-live="polite">
        <div ref={tip} className="help-tip-text" id={id} hidden={!isOpen}>
          {children}
        </div>
      </div>
    </div>
  )
}
