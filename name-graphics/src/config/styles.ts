/**
 * The graphic styles the build offers, in the form's order: the active pack's
 * own first (VNG-7), then the neutral pack's, in every build (the rules'
 * Always). The page opens on the first.
 */

import { NEUTRAL_STYLES } from '../../../shared/brand/neutral/styles'
import type { GraphicStyle } from '../../../shared/brand/graphic-style'

/** One style or more, the first the page opens on. */
type Offer = readonly [GraphicStyle, ...GraphicStyle[]]

/**
 * A pack's own styles, then the neutral ones.
 *
 * @param own - The pack's `OWN_STYLES`; none for the neutral pack.
 * @param neutral - The neutral pack's styles.
 * @returns Every style once, in that order.
 * @throws Where there is none, or two share an id, which names a style in the page's words and in the form.
 */
export function offeredStyles(own: readonly GraphicStyle[], neutral: readonly GraphicStyle[]): Offer {
  const [first, ...others] = [...own, ...neutral]
  if (first === undefined) throw new Error('No pack has a style')
  const ids = [first, ...others].map(({ id }) => id)
  const twice = ids.find((id, at) => ids.indexOf(id) !== at)
  if (twice !== undefined) throw new Error(`Two styles have the id ${twice}`)
  return [first, ...others]
}

/** The active pack's own styles, by its file's path, found as its logo is (`src/ui/brand.ts`). */
const ownStyles = import.meta.glob<readonly GraphicStyle[]>('@brand/styles.ts', { eager: true, import: 'OWN_STYLES' })

/** Every style this build offers. */
export const STYLES: Offer = offeredStyles(Object.values(ownStyles).flat(), NEUTRAL_STYLES)
