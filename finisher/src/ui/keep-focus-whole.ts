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
  /** The room round the ring inside the dialogue when last looked at, and where the scroll then stood. */
  let seen: { above: number; below: number; scrollTop: number } | null = null
  /** The pointers now pressed, by their IDs: a second finger let go frees nothing the first still holds. */
  const pressed = new Set<number>()
  let isWaiting = false

  /** The focused control where it shows a ring, with the ring's own box. */
  const ringed = (): { control: Element; focus: KeptFocus; ring: Box } | null => {
    const control = document.activeElement
    if (!control?.matches(':focus-visible')) return null
    const focus = focusInside(dialog, control, (at) => outlineReach(getComputedStyle(at)))
    return focus && { control, focus, ring: { top: focus.box.top - focus.ring, bottom: focus.box.bottom + focus.ring } }
  }
  const look = (): void => {
    const now = ringed()
    const top = dialog.getBoundingClientRect().top + dialog.clientTop
    seen = now && { above: now.ring.top - top, below: top + dialog.clientHeight - now.ring.bottom, scrollTop: dialog.scrollTop }
  }
  /**
   * Whether the ring stood whole before the size change being answered: the room it had at the old sizes, less what has
   * been scrolled since. No `scroll` event is asked, since one may come after the sizes have changed again.
   */
  const wasWhole = (): boolean => {
    if (seen === null) return false
    const scrolled = dialog.scrollTop - seen.scrollTop
    return seen.above - scrolled >= 0 && seen.below + scrolled >= 0
  }
  const settle = (): void => {
    if (pressed.size > 0) {
      isWaiting = true
      return
    }
    isWaiting = false
    const now = ringed()
    if (now !== null && (isNew || wasWhole())) {
      const field = isNew ? now.control.closest('.field')?.getBoundingClientRect() : undefined
      const { top, bottom } = now.ring
      const box = { top: Math.min(top, field?.top ?? top), bottom: Math.max(bottom, field?.bottom ?? bottom) }
      const by = distanceTo(box, dialog, now.focus)
      if (by !== 0) dialog.scrollTop += by
    }
    isNew = false
    look()
  }

  // An observer's first call comes in the frame it starts in, after the browser's own scroll and before the paint.
  const sizes = new ResizeObserver(settle)
  dialog.addEventListener('focusin', ({ target }) => {
    if (!(target instanceof Element) || target === current) return
    current = target
    isNew = true
    sizes.disconnect()
    for (const watched of new Set([dialog, target])) sizes.observe(watched, { box: 'border-box' })
  })
  dialog.addEventListener('focusout', ({ target }) => {
    // As the window loses focus the control keeps its place in the page.
    if (document.activeElement !== target) current = null
  })
  const press = ({ buttons, pointerId }: PointerEvent): void => {
    // The main button, a finger or a pen; a press with another may open a menu and never be told as over.
    if ((buttons & 1) === 1) pressed.add(pointerId)
    else pressed.delete(pointerId)
    if (pressed.size === 0 && isWaiting) requestAnimationFrame(settle)
  }
  for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel'] as const)
    window.addEventListener(type, press, { capture: true, passive: true })
}
