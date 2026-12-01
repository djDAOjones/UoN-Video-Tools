/**
 * The edition this build is (VH-129), for the page and the worker: staff or
 * student, fixed at build time by Vite's mode (`src/config/edition-build.ts`)
 * and injected as `__EDITION__`.
 *
 * Code that must leave the student's bundle tests `__EDITION__` itself, at
 * the site, so the bundler folds the branch away; everything else reads
 * {@link EDITION}, or takes an edition as a parameter defaulting to it, so
 * one test run covers both editions.
 */

import type { Edition } from './edition-build'

export type { Edition } from './edition-build'

/** This build's edition. */
export const EDITION: Edition = __EDITION__
