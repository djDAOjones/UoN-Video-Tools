/**
 * The neutral pack's graphic styles, offered in every build beside a pack's
 * own (Name Graphics' rules' Always): data the form, the preview and the
 * export read alike. Moved here from its `brands/neutral/` (UVT-28).
 *
 * Lengths are in pixels of the 3840 × 2160 frame. The bar's one height, the
 * two sizes and the baselines are the owner's choices for a pack's own style
 * (PLAN-18, `name-graphics/project/items/VNG-7.md`), shared here so a film's graphics sit
 * alike whichever style they take; the rest are this project's, each with
 * its reason.
 */

import type { GraphicStyle } from '../graphic-style'

/** The graphics-safe margins of a 3840 × 2160 frame, 5% inside each edge (EBU R 95). */
const SAFE = { leftPx: 192, rightPx: 3648, bottomPx: 2052 }

/** The bar's height, the owner's ruling (PLAN-18). */
const BAR_HEIGHT_PX = 576

/** The name's size, and the room this style leaves between the bar's sides and its text: one of the name's own em, our choice, there being no tower to stand clear of. */
const NAME_SIZE_PX = 128

/** The least clear ink, VNG-7's: enough that no two strokes touch at 1920 × 1080, where it is 6 px. */
const CLEAR_INK_PX = 12

/** The styles of the pack whose build this is, before the neutral ones (VNG-7): none, this pack being no organisation's. */
export const OWN_STYLES: readonly GraphicStyle[] = []

export const NEUTRAL_STYLES: readonly GraphicStyle[] = [
  {
    id: 'darkBar',
    bar: {
      leftPx: SAFE.leftPx,
      topPx: SAFE.bottomPx - BAR_HEIGHT_PX,
      widthPx: SAFE.rightPx - SAFE.leftPx,
      heightPx: BAR_HEIGHT_PX,
    },
    // Arial and the open faces drawn to its widths, so a name that fits on one computer fits on another; then each
    // system's own Chinese, as the pack's page has them. The device's own faces, nothing fetched or bundled.
    fontFamily:
      "Arial, 'Liberation Sans', Arimo, Helvetica, 'PingFang SC', 'Microsoft YaHei', 'Noto Sans CJK SC', 'Noto Sans SC', sans-serif",
    name: { sizePx: NAME_SIZE_PX, weight: 700 },
    line: { sizePx: 96, weight: 400 },
    textStartPx: SAFE.leftPx + NAME_SIZE_PX,
    // An overhanging letter may reach back from the start, never off the bar.
    inkLeftPx: SAFE.leftPx + CLEAR_INK_PX,
    inkRightPx: SAFE.rightPx - NAME_SIZE_PX,
    clearInkPx: CLEAR_INK_PX,
    baselinesPx: [
      [334],
      [262, 406],
      [190, 334, 478],
      [142, 286, 406, 526],
    ],
    // Carbon's Gray 100, which no brand owns, let through as much picture as the owner's template lets; white on it
    // keeps AAA's 7:1 over any picture.
    colours: { bar: '#161616', barOpacity: 0.95, text: '#ffffff' },
    // The owner's timing for a pack's own style (PLAN-18), so a film's graphics come and go alike.
    timing: { fadeInSeconds: 2, heldSeconds: 6, fadeOutSeconds: 1.92 },
  },
]
