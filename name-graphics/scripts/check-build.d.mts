// Types for scripts/check-build.mjs (VNG-15, VNG-2), for the tests project, which imports it to test what the build
// check finds; after the Finisher's scripts/package-xerte.d.mts. The JSDoc in the script is the source; keep the two equal.

/** The preview's base path on Pages, as the deploy workflow derives it from the repository's name. */
export declare const DEFAULT_BASE: string
/** A new, empty folder under the system's temporary folder, refused inside the repository. */
export declare function temporaryFolder(prefix: string): string
/** Builds the page into `directory` at the base path `base` for the brand pack `pack`; throws if the build fails. */
export declare function buildInto(directory: string, base: string, pack?: string): void
/** What is wrong with the build in `directory` for the base path `base` and the brand pack `pack`, one line each. */
export declare function problems(
  directory: string,
  base: string,
  pack?: string,
  brands?: string,
): string[]
/** A pack's marks, read from its folder alone, never from a build (VNG-2). */
export interface PackMarks {
  /** The pack's id. */
  id: string
  /** Its organisation's name and its words. */
  words: string[]
  /** Its palette's own prefix, `--<id>-`. */
  prefix: string
  /** Its palette's colours (its `--<id>-*` tokens' hex values), white and black aside. */
  colours: string[]
  /** The families its `@font-face` rules declare, lowercase. */
  faces: string[]
  /** Its asset files, by their path in `assets/`. */
  assets: { name: string; bytes: Buffer }[]
}
/** The marks of the pack `id`, from `brands/<id>/` alone. */
export declare function packMarks(id: string, brands?: string): PackMarks
/**
 * What is wrong with the build in `directory` for the brand pack `pack`: the neutral build carrying another pack's
 * mark, or no other pack to hold it to; another pack's build lacking a mark or a licence of its own.
 */
export declare function brandProblems(
  directory: string,
  base: string,
  pack: string,
  brands?: string,
): string[]
/** Whether the build in `directory` carries its own pack's language key and address, quoted in a script it ships, and no other pack's (VNG-4). */
export declare function keyProblems(directory: string, pack: string, brands?: string): string[]
