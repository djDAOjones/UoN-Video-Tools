/**
 * The facts the accessibility statement states (VH-130): its dates, who to
 * write to, and where to go after that. Dates are calendar days as ISO
 * strings, written in the page's language by `Intl` (`dateFormatter`), so a
 * review moves the date here and never touches a word in the tables.
 *
 * The statement is self-certified: the owner chose on 2026-10-18 that it
 * needs no University template or approval.
 */

import { FEEDBACK_ADDRESS } from './feedback'

/** When the statement was written and reviewed by the owner: 2026-10-18, the day it was asked for and answered. */
export const STATEMENT_PREPARED_DATE = '2026-10-18'

/**
 * When it was last updated: 2026-12-24, when it stopped saying colleagues
 * were being asked to check the Chinese and Malay (VH-264); before that
 * 2026-12-02, the day VH-129 closed on the owner's checks.
 */
export const STATEMENT_UPDATED_DATE = '2026-12-24'

/** When it is reviewed again: three months on from 2026-12-02 (VH-129's close). */
export const STATEMENT_NEXT_REVIEW_DATE = '2027-03-02'

/**
 * When the staff page was last checked with WebAIM's WAVE, scoring 10 out of
 * 10 with no errors: 2026-12-02, on the preview at build a85b5bb, on the
 * owner's instruction (VH-129). The owner's first check was on 2026-10-18 —
 * "wave was checked today".
 */
export const WAVE_CHECK_DATE = '2026-12-02'

/** When the student edition's statement was written (VH-129, 2026-12-01). */
export const STUDENT_STATEMENT_WRITTEN_DATE = '2026-12-01'

/**
 * When the student edition's statement was last updated: 2026-12-24, with the
 * staff one's (VH-264); before that 2026-12-04, when its address moved to
 * play_57300 (VH-254).
 */
export const STUDENT_STATEMENT_UPDATED_DATE = '2026-12-24'

/** When the student edition's statement is reviewed again: three months on, as the staff one's. */
export const STUDENT_STATEMENT_NEXT_REVIEW_DATE = '2027-03-02'

/**
 * When the student page was checked with WebAIM's WAVE, scoring 10 out of 10
 * with no errors: 2026-12-02, on the preview at build a85b5bb, on the owner's
 * instruction (VH-129). Its own date, beside the staff page's.
 */
export const STUDENT_WAVE_CHECK_DATE = '2026-12-02'

/**
 * Who a reader writes to about a barrier: the learning content team, where
 * problem reports go (VH-182, Q1a). The owner, named on 2026-10-18, still
 * reviews the statement. The same address Report a problem uses, so it is
 * the feedback config's, not a copy.
 */
export const ACCESSIBILITY_CONTACT_ADDRESS = FEEDBACK_ADDRESS

/**
 * The Equality Advisory and Support Service's website, where the GOV.UK
 * model statement sends a reader unhappy with the answer to a complaint
 * (England, Scotland and Wales).
 */
export const EQUALITY_ADVISORY_SERVICE_URL = 'https://www.equalityadvisoryservice.com/'
