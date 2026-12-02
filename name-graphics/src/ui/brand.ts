/**
 * The active brand pack's logo (VNG-2): the image `assets/logo.svg` in the
 * pack the build's mode names, found through the `@brand` alias at build
 * time, with the text alternative its `pack.json` gives. A pack without a
 * logo has no such file and no text alternative, `scripts/brand-packs.mjs`
 * holding the two together, and the band draws nothing.
 */

/** The logo's address in the build, by its path; empty for a pack without one. */
const logoUrls = import.meta.glob<string>('@brand/assets/logo.svg', {
  eager: true,
  query: '?url',
  import: 'default',
})

/** A pack's logo as the page draws it. */
export interface BrandLogo {
  /** The image's address in the build. */
  readonly src: string
  /** Its text alternative, the organisation's name as the logo shows it. */
  readonly alt: string
}

const logoUrl = Object.values(logoUrls)[0]

/** The active pack's logo, or null where it has none. */
export const brandLogo: BrandLogo | null =
  __BRAND__.logo !== null && logoUrl !== undefined ? { src: logoUrl, alt: __BRAND__.logo.alt } : null
