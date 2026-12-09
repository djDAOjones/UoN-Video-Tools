// Types for scripts/serve-files.mjs (VNG-15's, moved out of scripts/serve-build.mjs by VNG-4), for the tests project,
// which imports it to test how the accessibility gate's server answers a request; after scripts/check-build.d.mts. The
// JSDoc in the script is the source; keep the two equal.

/** The type a file in the build is served as, by its extension; an unknown one is plain bytes. */
export declare function contentType(name: string): string
/** Every file in the build's folder, read into memory, keyed by its path in the build with "/" between folders. */
export declare function readBuild(directory: string): Map<string, Buffer>
/** What a request path gets from the build's files served at `base`: a file's key, a redirect, or null for a 404. */
export declare function locate(
  files: ReadonlyMap<string, unknown>,
  base: string,
  pathname: string,
  search?: string,
): { file?: string; redirect?: string } | null
