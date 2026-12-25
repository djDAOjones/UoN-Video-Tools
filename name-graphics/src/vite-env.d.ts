/// <reference types="vite/client" />

// Copied from the UoN Video Finisher at 27f51dd (VNG-1), its branding directory dropped.

/** Injected by `define` in `vite.config.ts`. See `shared/core/version.ts`. */
declare const __APP_VERSION__: string
/** Injected by `define` in `vite.config.ts`. See `shared/core/version.ts`. */
declare const __BUILD_ID__: string
/**
 * The active brand pack's data the page shows, from its `pack.json` (VNG-2):
 * injected by `define` in `vite.config.ts` for the pack the build's mode
 * names. See `../shared/brand/packs.mjs`.
 */
declare const __BRAND__: {
  /** The organisation's name, or null for the neutral pack's no one. */
  readonly name: string | null
  /** The logo's text alternative, where the pack has a logo (`assets/logo.svg`). */
  readonly logo: { readonly alt: string } | null
  /** Where the page remembers its chosen language in the browser's local store (VNG-4). */
  readonly languageKey: string
  /** The address better wording for a machine-translated page goes to, or null where the pack has none (VNG-4). */
  readonly translationFeedback: string | null
}

/**
 * File System Access API. Not in TypeScript's DOM lib at the version this
 * project pins, and only `shared/core/diagnostics.ts` feature-detects it today; the
 * save step will use it properly. Declared narrowly rather than reaching for
 * `any`.
 */
declare function showSaveFilePicker(options?: {
  suggestedName?: string
  types?: { description?: string; accept: Record<string, string[]> }[]
}): Promise<FileSystemFileHandle>
