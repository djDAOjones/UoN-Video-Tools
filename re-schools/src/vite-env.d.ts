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
 * File System Access API: not in TypeScript's DOM library at the version this
 * project pins, and `shared/core/diagnostics.ts` feature-detects it. Declared
 * narrowly, as Name Graphics does.
 */
declare function showSaveFilePicker(options?: {
  suggestedName?: string
  types?: { description?: string; accept: Record<string, string[]> }[]
}): Promise<FileSystemFileHandle>
