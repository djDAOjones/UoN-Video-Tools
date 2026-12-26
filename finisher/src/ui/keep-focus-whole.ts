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
  /** Where the scroll stood when last answered for: null from a new focus, which the browser scrolls to, to its answer. */
  let stood: { top: number; sizes: string } | null = null
  /** Whether the person is turning a wheel, or swiping on a trackpad, over the dialogue. */
  let isWheeling = false
  /** The frame in which that is next asked. */
  let asking = 0
  /** The pointers now pressed, by their IDs: a second finger let go frees nothing the first still holds. */
  const pressed = new Set<number>()
  let isWaiting = false

  const focused = (): KeptFocus | null =>
    focusInside(dialog, document.activeElement, (control) => outlineReach(getComputedStyle(control)))
  const look = (): void => {
    const now = focused()
    const top = dialog.getBoundingClientRect().top + dialog.clientTop
    seen = now && { above: now.box.top - top, below: top + dialog.clientHeight - now.box.bottom }
  }
  /** Where the scroll stands, and the sizes a change of which is answered, as one text. */
  const standing = (): { top: number; sizes: string } => ({
    top: dialog.scrollTop,
    sizes: [dialog, document.activeElement ?? dialog]
      .map((element) => element.getBoundingClientRect())
      .map(({ width, height }) => `${width} ${height}`)
      .join(' '),
  })
  /**
   * Heeds a scroll the person has made: where they leave the control is then where it was. This script notes where it
   * leaves the scroll, so one found elsewhere is the browser's, made to fit new sizes, or the person's. As the window
   * changes size (`ofWindow`) it is the browser's unless a wheel is turning: a window resized twice in one frame is
   * fitted to a size nothing here is told of. Otherwise the browser's goes only to the new end, a pixel allowed for the
   * rounding of a scaled display. It does not matter which is told of first, the size or the scroll.
   */
  const heed = (ofWindow: boolean): void => {
    if (stood === null) return
    const before = stood
    stood = standing()
    if (stood.top === before.top) return
    const fitted = Math.min(before.top, dialog.scrollHeight - dialog.clientHeight)
    if (ofWindow && !isWheeling) return
    if (stood.sizes !== before.sizes && Math.abs(stood.top - fitted) <= 1) return
    isNew = false
    look()
  }
  const settle = (ofWindow = false): void => {
    heed(ofWindow)
    if (pressed.size > 0) {
      isWaiting = true
      stood = standing()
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
    stood = standing()
  }

  /** Holds a turn of the wheel to be under way until the dialogue has stood at one place for two frames together. */
  const askWheel = (top: number, wasStill: boolean): void => {
    cancelAnimationFrame(asking)
    asking = requestAnimationFrame(() => {
      const isStill = dialog.scrollTop === top
      if (isStill && wasStill) isWheeling = false
      else askWheel(dialog.scrollTop, isStill)
    })
  }

  // An observer's first call comes in the frame it starts in, after the browser's own scroll and before the paint.
  // The rest of the dialogue may change size alone, as the message box does when dragged with focus on a button. Nothing
  // moves for that, but where it leaves the control is then where it was.
  const sizes = new ResizeObserver((entries) => {
    if (entries.some(({ target }) => target === dialog || target === current)) settle()
    else if (!isWaiting) look()
  })
  dialog.addEventListener('focusin', ({ target }) => {
    if (!(target instanceof Element) || target === current) return
    current = target
    isNew = true
    stood = null
    isWheeling = false
    sizes.disconnect()
    for (const watched of new Set([dialog, target, ...dialog.children])) sizes.observe(watched, { box: 'border-box' })
  })
  dialog.addEventListener('focusout', ({ target }) => {
    // As the window loses focus the control keeps its place in the page.
    if (document.activeElement !== target) current = null
  })
  dialog.addEventListener('scroll', () => heed(false), { passive: true })
  // Told of before the scroll and the sizes, and of a window put back to the size it had, which the observer is not.
  window.addEventListener('resize', () => settle(true))
  dialog.addEventListener('wheel', ({ deltaY, ctrlKey }) => {
    // A turn at the dialogue's end moves nothing, and one with Ctrl zooms the page. The browser may have made the scroll
    // before it tells of the turn.
    const { scrollTop, scrollHeight, clientHeight } = dialog
    const hasRoom = deltaY < 0 ? scrollTop > 0 : deltaY > 0 && scrollTop < scrollHeight - clientHeight
    if (ctrlKey || (!hasRoom && (stood === null || scrollTop === stood.top))) return
    isWheeling = true
    askWheel(scrollTop, false)
  }, { passive: true })
  const press = ({ buttons, pointerId }: PointerEvent): void => {
    // The main button, a finger or a pen; a press with another may open a menu and never be told as over.
    if ((buttons & 1) === 1) pressed.add(pointerId)
    else pressed.delete(pointerId)
    if (pressed.size === 0 && isWaiting) requestAnimationFrame(() => settle())
  }
  for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel'] as const)
    window.addEventListener(type, press, { capture: true, passive: true })
}
