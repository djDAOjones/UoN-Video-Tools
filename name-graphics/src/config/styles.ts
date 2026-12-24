/**
 * The graphic styles the build offers, in the form's order (VNG-5): the
 * neutral pack's, in every build (the rules' Always). VNG-7 adds the active
 * pack's own before them.
 */

import { NEUTRAL_STYLES } from '../../brands/neutral/styles'
import type { GraphicStyle } from '../core/graphic-style'

const [first, ...others] = NEUTRAL_STYLES
if (first === undefined) throw new Error('The neutral pack has no style')

/** Every style offered; the first is chosen when the page opens. */
export const STYLES: readonly [GraphicStyle, ...GraphicStyle[]] = [first, ...others]
