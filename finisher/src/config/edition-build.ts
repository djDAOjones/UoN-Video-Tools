/**
 * The two editions at build time (VH-129): which edition and which hosting
 * shape a Vite mode builds, and which closing masters each edition ships.
 *
 * Node-safe, because `vite.config.ts` reads it before any `define` exists:
 * the staff edition's name and address are kept there, and folded out of the
 * student's bundles (`staff-words.ts`); the page and the worker read the
 * edition from `src/config/edition.ts` instead. The staff edition is the one
 * app as it was; the student edition offers only None and Internal use only, so its
 * bundles carry no official ending (the owner's answers of 2026-11-26 and
 * 2026-11-27, VH-129's Notes). It steers, and does not lock: the official
 * endings stay public in the repository for now (wish VH-129.2).
 */

import { STAFF_WORDS } from './staff-words'

export type Edition = 'staff' | 'student'

/** What one Vite mode builds. */
export interface EditionBuild {
  readonly edition: Edition
  /** The flat, relocatable Xerte package rather than the site. */
  readonly xerte: boolean
  /**
   * Where the build goes, relative to this folder. The student's beside the
   * staff's, so a workflow can build both and copy each to its own folder.
   */
  readonly outDir: string
}

/**
 * Every mode this tool builds or serves in, and nothing else: Vite's own
 * `development` and `production`, Vitest's `test`, and the three this tool
 * names. A closed table, so a mistyped mode stops the build instead of
 * quietly building the staff edition.
 */
const EDITION_BUILDS: Readonly<Record<string, EditionBuild>> = {
  development: { edition: 'staff', xerte: false, outDir: 'dist' },
  production: { edition: 'staff', xerte: false, outDir: 'dist' },
  test: { edition: 'staff', xerte: false, outDir: 'dist' },
  xerte: { edition: 'staff', xerte: true, outDir: 'dist' },
  student: { edition: 'student', xerte: false, outDir: 'dist-student' },
  'xerte-student': { edition: 'student', xerte: true, outDir: 'dist-student' },
}

/** The modes {@link editionBuild} knows, for its refusal and its tests. */
export const EDITION_BUILD_MODES: readonly string[] = Object.keys(EDITION_BUILDS)

/**
 * What a Vite mode builds.
 *
 * @throws For a mode the table does not know, naming the ones it does.
 */
export function editionBuild(mode: string): EditionBuild {
  const build = Object.hasOwn(EDITION_BUILDS, mode) ? EDITION_BUILDS[mode] : undefined
  if (build === undefined) {
    throw new Error(
      `unknown build mode "${mode}": the Finisher builds ${EDITION_BUILD_MODES.join(', ')}`,
    )
  }
  return build
}

/**
 * The official closing's tails, `closing-tail-{blue,white}-{1080,2160}p.mp4`:
 * the four masters only the staff edition ships. Matched by shape, so a new
 * colour or height is held out of the student's bundle without a change here.
 * The Internal use only tails share the prefix and are told apart by theirs.
 */
export function isOfficialClosingTail(name: string): boolean {
  return /^closing-tail-(?!internal-)[a-z]+-\d+p\.mp4$/.test(name)
}

/**
 * The closing masters an edition ships, from the masters' names in
 * `public/branding/`: every one for staff; for students, all but the official
 * tails, so the shared onsets (Cut, Fade and Slide) and the Internal use only
 * tails remain.
 */
export function brandingMastersFor(edition: Edition, names: readonly string[]): string[] {
  return edition === 'staff' ? [...names] : names.filter((name) => !isOfficialClosingTail(name))
}

/**
 * Each edition's name (answer 6): its page's `<title>` and heading, its tab
 * title, its problem report, its statement and its Xerte package. The
 * English table's `app.title` takes them from here, so the build and the
 * page cannot name an edition two ways.
 */
export const EDITION_NAMES: Readonly<Record<Edition, string>> = {
  staff: STAFF_WORDS ? 'UoN Staff Video Finisher' : '',
  student: 'UoN Student Video Finisher',
}

/**
 * Where each edition is hosted, on the University's Xerte (the owner's words
 * of 2026-11-30): one copy of each, so the staff page links to the student
 * page's address rather than carrying a second copy ("Link to it"). The
 * student edition's moved from play_57263 to play_57300 when the owner remade
 * its Xerte project on 2026-12-04 (VH-254).
 */
export const EDITION_ADDRESSES: Readonly<Record<Edition, string>> = {
  staff: STAFF_WORDS ? 'https://xerte.nottingham.ac.uk/play_56624' : '',
  student: 'https://xerte.nottingham.ac.uk/play_57300',
}
