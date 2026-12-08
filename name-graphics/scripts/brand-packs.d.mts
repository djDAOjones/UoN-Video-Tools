// Types for scripts/brand-packs.mjs (VNG-2), for vite.config.ts and the tests project; after scripts/check-build.d.mts.
// The JSDoc in the script is the source; keep the two equal.

/** A pack's data, from its `pack.json`. */
export interface BrandPack {
  /** The organisation's name, or null for no organisation's. */
  name: string | null
  /** The logo's text alternative, the image `assets/logo.svg`; null where the pack has none. */
  logo: { alt: string } | null
  /** What no other pack's build may carry, besides the name. */
  words: string[]
  /** Where the page remembers its chosen language in the browser's local store (VNG-4). */
  languageKey: string
  /** The address better wording for a machine-translated page goes to, or null where the pack has none (VNG-4). */
  translationFeedback: string | null
}
/** This tool's packs' folder. */
export declare const BRANDS: string
/** The pack every build takes unless its mode names another: no organisation's. */
export declare const NEUTRAL: 'neutral'
/** Every pack's id, sorted; throws when a folder lacks its `pack.json` or `tokens.css`. */
export declare function packIds(folder?: string): string[]
/** The pack a Vite mode builds: Vite's own modes take the neutral pack, any other mode must be a pack's id. */
export declare function packForMode(mode: string, ids?: string[]): string
/** A pack's data, read from its `pack.json` and held to its shape. */
export declare function readPack(id: string, folder?: string): BrandPack
