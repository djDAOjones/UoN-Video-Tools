/**
 * The UoN pack's own graphic style (VNG-7), for its build to offer beside the
 * neutral ones once the page can draw its square: the owner's 2023 lower third, a white square with the tower, a
 * Nottingham Blue bar and white words, under the owner's rulings and choices
 * (PLAN-18). Data the form, the preview and the export read alike.
 *
 * Lengths are in pixels of the 3840 × 2160 frame. Where each number was read,
 * and its doubt, is in `project/items/VNG-7.md`.
 */

import type { FrameRect, GraphicStyle } from '../../src/core/graphic-style'

/** A square cut from the pack's logo file, `assets/logo.svg`, beside the bar. */
interface LogoSquare {
  /** Where it stands in the frame. */
  readonly box: FrameRect
  /** The part of the logo's file drawn in it, in the file's own units. */
  readonly part: FrameRect
  /** The colour behind the part, `#rrggbb`, opaque: it shows where the logo is cut through. */
  readonly behind: string
}

/** The frame's right edge, where the bar ends, as the template's does. */
const FRAME_RIGHT_PX = 3840

/** The graphics-safe margins, 5% inside each edge (EBU R 95). */
const SAFE = { leftPx: 192, rightPx: 3648, bottomPx: 2052 }

/** The height of the square and the bar, the owner's ruling: the template's own. */
const HEIGHT_PX = 576

const TOP_PX = SAFE.bottomPx - HEIGHT_PX

/** Where the square ends and the bar begins. */
const BAR_LEFT_PX = SAFE.leftPx + HEIGHT_PX

/** The least clear ink, between rows and from the bar's edges, the square's side among them. */
const CLEAR_INK_PX = 12

/** Nottingham Blue, `--uon-brand-blue` in `tokens.css`: a canvas takes no CSS token, so a test holds the two alike. */
const NOTTINGHAM_BLUE = '#10263b'

/** The pack's own styles, in the form's order. */
export const OWN_STYLES: readonly (GraphicStyle & { readonly logo: LogoSquare })[] = [
  {
    id: 'blueBar',
    // The first 72 of the file's 197 units are a white square with the tower cut through it.
    logo: {
      box: { leftPx: SAFE.leftPx, topPx: TOP_PX, widthPx: HEIGHT_PX, heightPx: HEIGHT_PX },
      part: { leftPx: 0, topPx: 0, widthPx: 72, heightPx: 72 },
      behind: NOTTINGHAM_BLUE,
    },
    bar: { leftPx: BAR_LEFT_PX, topPx: TOP_PX, widthPx: FRAME_RIGHT_PX - BAR_LEFT_PX, heightPx: HEIGHT_PX },
    // Arial, the brand's stated substitute for its own face, the open faces drawn to its widths, and Helvetica where a
    // device has none of them; then each system's Simplified Chinese, as `tokens.css` has them, with the name Linux
    // gives Noto's. The device's own faces, nothing fetched or bundled.
    fontFamily:
      "Arial, 'Liberation Sans', Arimo, Helvetica, 'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', 'Noto Sans CJK SC', 'Noto Sans SC', 'Source Han Sans SC', sans-serif",
    name: { sizePx: 128, weight: 700 },
    line: { sizePx: 96, weight: 400 },
    // The template's distance from the square.
    textStartPx: BAR_LEFT_PX + 132,
    inkLeftPx: BAR_LEFT_PX + CLEAR_INK_PX,
    inkRightPx: SAFE.rightPx,
    clearInkPx: CLEAR_INK_PX,
    // The owner's choice for one, two and three lines: centred in the bar, from the top of the name's capitals to the
    // last baseline. A name alone, which no sheet drew, is placed by the same rule (assumption VNG-7.A5).
    baselinesPx: [
      [334],
      [262, 406],
      [190, 334, 478],
      [142, 286, 406, 526],
    ],
    colours: { bar: NOTTINGHAM_BLUE, barOpacity: 0.95, text: '#ffffff' },
    timing: { fadeInSeconds: 2, heldSeconds: 6, fadeOutSeconds: 1.92 },
  },
]
