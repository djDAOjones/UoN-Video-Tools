// Types for packs.mjs (UVT-28), for a tool's vite.config.ts and the tests.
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
/** The packs' folder, this one. */
export declare const BRANDS: string
/** The pack every build takes unless its mode names another: no organisation's. */
export declare const NEUTRAL: 'neutral'
/** Every pack's id, sorted; throws when a folder lacks its `pack.json`, `tokens.css` or `typeface.css`. */
export declare function packIds(folder?: string): string[]
/** The pack a Vite mode builds: Vite's own modes take the neutral pack, any other mode must be a pack's id. */
export declare function packForMode(mode: string, ids?: string[]): string
/** A pack's data, read from its `pack.json` and held to its shape. */
export declare function readPack(id: string, folder?: string): BrandPack
/** The family each `@font-face` rule in `css` declares, in order. */
export declare function faceFamilies(css: string): string[]
/** A hex colour's digits, without `#`, as `#rrggbb`, its alpha aside; undefined for a length CSS does not write. */
export declare function colour(hex: string): string | undefined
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
/** The marks of the pack `id`, from its folder alone. */
export declare function packMarks(id: string, brands?: string): PackMarks
