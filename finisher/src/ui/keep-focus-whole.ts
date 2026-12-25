/**
 * The focused control of a scrolling dialogue kept whole in view, its focus
 * ring with it (VH-269; WCAG 2.4.12 and 2.4.13).
 *
 * The browser scrolls a text box's caret into view as it takes focus, not the
 * box, so in a short window the box stood with its lower part past the
 * dialogue's edge; and it scrolls nothing when the window shrinks or the box
 * is enlarged by its handle. This moves the dialogue's own `scrollTop`, by the
 * least distance and at once, on two occasions:
 *
 * - focus comes to a control that shows its ring: the ring, and the control's
 *   field, from its label to its error, are brought into view, the ring first;
 * - the dialogue or that control changes size: a ring the change itself cut is
 *   brought back. One the person had already scrolled out of view stays there.
 *
 * Nothing moves while the pointer is pressed, a drag of the box's handle
 * among it: what is due waits for the release. Focus is never moved, nothing
 * is marked or restyled, and the page behind never scrolls. How far to scroll
 * is `revealStatus`'s sum, worked out on a copy of the dialogue's figures.
 */

import { type Box, focusInside, type KeptFocus, outlineReach, revealStatus } from './reveal-status'

/** How far `dialog` must scroll to show `box`, the focused control's ring first; 0 where nothing is out of view. */
function distanceTo(box: Box, dialog: HTMLDialogElement, focus: KeptFocus): number {
  const { open, isConnected, clientTop, clientHeight, scrollHeight, scrollTop } = dialog
  const edges = dialog.getBoundingClientRect()
  const copy = { open, isConnected, clientTop, clientHeight, scrollHeight, scrollTop, getBoundingClientRect: () => edges }
  // `revealStatus` moves nothing for a status that says nothing, so the box is given something to say.
  return revealStatus({ isConnected, textContent: 'focus', getBoundingClientRect: () => box }, copy, 0, focus)
}

/** Keeps whichever control of `dialog` shows a focus ring whole in view, from now on. */
export function keepFocusWhole(dialog: HTMLDialogElement): void {
  /** The control focus last came to: the window taking focus back is no new focus. */
  let current: Element | null = null
  let isNew = false
  /**
   * The room above and below the focused control inside the dialogue when last looked at: kept for a control with no
   * ring too, since a key pressed on one the pointer chose shows its ring at once.
   */
  let seen: { above: number; below: number } | null = null
  /** The sizes the observer last told of, and where the scroll then stood, once the browser had fitted it to them. */
  let told: { sizes: string; scrollTop: number } | null = null
  /** The pointers now pressed, by their IDs: a second finger let go frees nothing the first still holds. */
  const pressed = new Set<number>()
  let isWaiting = false

  const focused = (): KeptFocus | null =>
    focusInside(dialog, document.activeElement, (control) => outlineReach(getComputedStyle(control)))
  /** The sizes the observer below answers a change of, as one text. */
  const sizesNow = (): string =>
    [dialog, document.activeElement ?? dialog]
      .map((element) => element.getBoundingClientRect())
      .map(({ width, height }) => `${width} ${height}`)
      .join(' ')
  const look = (): void => {
    const now = focused()
    const top = dialog.getBoundingClientRect().top + dialog.clientTop
    seen = now && { above: now.box.top - top, below: top + dialog.clientHeight - now.box.bottom }
  }
  const note = (): void => {
    told = { sizes: sizesNow(), scrollTop: dialog.scrollTop }
  }
  const settle = (): void => {
    if (pressed.size > 0) {
      isWaiting = true
      note()
      return
    }
    isWaiting = false
    const now = focused()
    const control = document.activeElement
    if (now !== null && control?.matches(':focus-visible') && (isNew || (seen && Math.min(seen.above, seen.below) >= now.ring))) {
      const field = isNew ? control.closest('.field')?.getBoundingClientRect() : undefined
      const [top, bottom] = [now.box.top - now.ring, now.box.bottom + now.ring]
      const box = { top: Math.min(top, field?.top ?? top), bottom: Math.max(bottom, field?.bottom ?? bottom) }
      const by = distanceTo(box, dialog, now)
      if (by !== 0) dialog.scrollTop += by
    }
    isNew = false
    look()
    note()
  }

  // An observer's first call comes in the frame it starts in, after the browser's own scroll and before the paint.
  const sizes = new ResizeObserver(settle)
  dialog.addEventListener('focusin', ({ target }) => {
    if (!(target instanceof Element) || target === current) return
    current = target
    isNew = true
    told = null
    sizes.disconnect()
    for (const watched of new Set([dialog, target])) sizes.observe(watched, { box: 'border-box' })
  })
  dialog.addEventListener('focusout', ({ target }) => {
    // As the window loses focus the control keeps its place in the page.
    if (document.activeElement !== target) current = null
  })
  // A scroll at the sizes last told of, from where it then stood, is the person's: where they leave the control is where
  // it was, one pressed and one whose box is being dragged too. Any other is this script's, or the browser's as it fits
  // the scroll to new sizes, and the old look stands until those are answered.
  dialog.addEventListener('scroll', () => {
    if (told === null || told.sizes !== sizesNow() || told.scrollTop === dialog.scrollTop) return
    isNew = false
    look()
    note()
  }, { passive: true })
  const press = ({ buttons, pointerId }: PointerEvent): void => {
    // The main button, a finger or a pen; a press with another may open a menu and never be told as over.
    if ((buttons & 1) === 1) pressed.add(pointerId)
    else pressed.delete(pointerId)
    if (pressed.size === 0 && isWaiting) requestAnimationFrame(settle)
  }
  for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel'] as const)
    window.addEventListener(type, press, { capture: true, passive: true })
}
