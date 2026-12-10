/// <reference types="vite/client" />

/** Injected by `define` in `vite.config.ts`. See `shared/core/version.ts`. */
declare const __APP_VERSION__: string
/** Injected by `define` in `vite.config.ts`. See `shared/core/version.ts`. */
declare const __BUILD_ID__: string
/**
 * Injected by `define` in `vite.config.ts`: `'project'` where this copy was
 * made with the organisations' own media from disk, `'placeholder'` where it
 * holds the repository's placeholders.
 */
declare const __MEDIA_KIND__: 'project' | 'placeholder'
/**
 * Injected by `define` in `vite.config.ts`: in the flat Xerte build (UVT-18),
 * each media path (`media/thumbs/ill-01.png`) with the name its file has
 * beside the page (`media-thumbs-ill-01.png`); null where the media keep
 * their folders.
 */
declare const __MEDIA_FLAT_NAMES__: Readonly<Record<string, string>> | null

/**
 * File System Access API: not in TypeScript's DOM library at the version this
 * project pins, and `shared/core/diagnostics.ts` feature-detects it. Declared
 * narrowly, as Name Graphics does.
 */
declare function showSaveFilePicker(options?: {
  suggestedName?: string
  types?: { description?: string; accept: Record<string, string[]> }[]
}): Promise<FileSystemFileHandle>
