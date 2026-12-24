/**
 * Whether this bundle carries the staff edition's own words (VH-129): its
 * name, its Xerte address, its feedback form, its help link, its footer's
 * link to the student edition and the staff video's words, in every table.
 * The student side never names the staff side, so each of those values is
 * written `STAFF_WORDS ? value : ''`, and in the student's bundles, where
 * Vite defines `__EDITION__` as `student`, the bundler folds the value away.
 * A template falls back to its placeholders alone, in every table, so it
 * keeps the parameters the shared `compile.ts` reads from the English one's type.
 *
 * Node-safe: `vite.config.ts`, the scripts and the sheet read the tables
 * before any `define` exists, and there, with no `__EDITION__`, every
 * edition's words are kept.
 */
export const STAFF_WORDS: boolean = typeof __EDITION__ === 'undefined' || __EDITION__ === 'staff'

/**
 * The staff edition's own messages, by key, in every table: each written
 * `STAFF_WORDS ? value : fallback` in the English table; the student
 * edition's translated tables leave them out, and `vite.config.ts` strips
 * them from a student table before bundling (VH-247);
 * `staff-words.test.ts` holds every table to it in both editions;
 * `check-build` holds each value present in the staff edition's shipped text
 * and absent from the student's.
 */
export const STAFF_ONLY_KEYS: readonly string[] = [
  'app.title.staff',
  'videoKind.options.staff',
  'videoKind.result.staff',
  'result.summaryWithCard.staff',
  'statement.covers.staff',
  'footer.groups.students',
  'footer.studentEdition',
  'footer.contact.creators',
]
