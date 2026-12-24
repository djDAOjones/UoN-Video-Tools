/**
 * The title card as a job is asked for it: its words, and what they are drawn
 * with. Plain values, which cross to the worker in the `process` request.
 */

import type { CardColours, StaffCardText, SubmissionCardText } from './title-card'

/**
 * The card's words, by layout: the staff card's four fields as typed
 * (VH-127), or Submission's, every label, the running time and the date
 * resolved on the page in the video's language (VH-128), so the worker reads
 * no language table. The user's own words: never logged, never in a message.
 */
export type TitleCardText =
  | { readonly layout: 'staff'; readonly text: StaffCardText }
  | { readonly layout: 'submission'; readonly text: SubmissionCardText }

/**
 * The title card a job opens with: its words, and what the worker needs to
 * fit and draw it again with its own fonts, which it cannot read from a
 * document it does not have.
 */
export type TitleCardRequest = TitleCardText & TitleCardDrawing

/** What the worker draws a card with, beside its words. */
export interface TitleCardDrawing {
  /**
   * Lora Bold's URL, resolved against the page (`brand-assets.ts`), or `null`
   * when the build has no file; the card then falls back to Georgia, as the
   * page's headings do.
   */
  readonly headingFontUrl: string | null
  /** The `--font-cjk` stack, read on the page, so a typed non-Latin script draws. */
  readonly cjkFontStack: string
  /** Nottingham Blue and white, resolved from the brand tokens, as `backgroundColour` is. */
  readonly colours: CardColours
}
