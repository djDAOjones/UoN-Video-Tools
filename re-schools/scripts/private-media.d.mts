/** The types of `private-media.mjs`, for the Vite configuration that imports it (UVT-12). */

/** The folder that holds the organisations' media on this disk. */
export declare const PRIVATE_MEDIA_DIR: string

/** The whole set on disk, each path from the page's folder with its file, or why the placeholders stand. */
export type PrivateMediaSet =
  { readonly kind: 'project'; readonly files: ReadonlyMap<string, string> } | { readonly kind: 'placeholder'; readonly reason: string; readonly incomplete: boolean }

/** The paths the folder answers for, each from the page's folder, sorted. */
export declare function privateMediaPaths(): string[]

/** Which media this run uses: `RE_SCHOOLS_MEDIA=placeholder` in the environment asks for the repository's own, and GitHub's runners always get it. */
export declare function privateMediaSet(env?: Record<string, string | undefined>): PrivateMediaSet

/** A file this folder's source is made of, by its name; any other kind of file is held to be media. */
export declare const SOURCE_NAME: RegExp

/** The manifest's pins, each the SHA-256 of a whole file: what `public/` may hold, the placeholders among it, and the assets the source may import. */
export declare function mediaPins(): {
  readonly published: ReadonlyMap<string, string>
  readonly placeholders: ReadonlyMap<string, string>
  readonly imports: ReadonlyMap<string, string>
}

/** The SHA-256 of a file on disk, as the manifest writes it. */
export declare function fileHash(file: string): string

/** The manifest of what the repository may publish, and the private set's fingerprints. */
export declare const MANIFEST: string

/** Where a build's record of the files Vite wrote is kept: beside the build's folder, never in it. */
export declare function buildRecordPath(out: string): string

/** The files a build's record says Vite wrote, each with its SHA-256, or null where there is no record to read. */
export declare function readBuildRecord(recordFile: string): ReadonlyMap<string, string> | null

/** What stops a build being one a public host may carry, each thing named, the files but the media held to the build's record; none for a build with the placeholders and nothing else. */
export declare function buildProblems(out: string, record: ReadonlyMap<string, string> | null): string[]

/** A file's name in git, worked out with no git. */
export declare function gitName(file: string): string

/** The git names of the private set's files, kept in the manifest, hashes only: the set's files now, and every file it held before. */
export declare function privateFingerprints(): { current: string[]; retired: string[] }

/** The name of the page's mark of which media it was built for. */
export declare const MEDIA_KIND_META: string

/** Which media a build's page was built for, as its one meta element of that name in the head says, or null where it has not exactly one or the page has not the plain shape Vite writes. */
export declare function builtMediaKind(out: string): string | null

/** A folder the placing of the set works in, inside the private folder, by its name. */
export declare const PLACING_PREFIX: string
