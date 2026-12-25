/**
 * The active brand pack's logo (VNG-2): `assets/logo.svg` in the pack the
 * build's mode names, found through the `@brand` alias at build time, with the
 * text alternative its `pack.json` gives. A pack without a logo has no such
 * file and no text alternative, `../shared/brand/packs.mjs` holding the two
 * together, and the band draws nothing.
 *
 * Drawn inline as one path, not as an image (VNG-8, after the lobbies, the
 * parent's UVT-11, `scripts/build-lobby.mjs`): the accessibility gate can then
 * measure its contrast (1.4.11), and it follows the person's own colours where
 * the browser forces them, which would lose white on a white ground.
 */

/** The logo's file, by its path; empty for a pack without one. */
const logoFiles = import.meta.glob<string>('@brand/assets/logo.svg', {
  eager: true,
  query: '?raw',
  import: 'default',
})

/** A logo's shapes as one path to draw in the band's text colour, under the even-odd rule. */
export interface LogoDrawing {
  /** The file's own view box, so its shape is the file's. */
  readonly viewBox: string
  /** Every shape of the file, in its order. */
  readonly path: string
}

/** A pack's logo as the page draws it. */
export interface BrandLogo extends LogoDrawing {
  /** Its text alternative, the organisation's name as the logo shows it. */
  readonly alt: string
}

/**
 * A white logo's file as one path: its shapes, every one white and none
 * transformed, joined in their order. Joining shapes under one rule can change
 * what they draw, so a file's drawing is checked against its render
 * before it is used (`test/brand-logo.test.ts` holds the file to the one
 * checked), and anything the drawing would drop or change is refused:
 * another fill or rule, a transform, a group, a style, or a painted shape that
 * is not a path.
 *
 * @param svg - The file's text.
 * @returns Its view box and its one path; throws on a file it cannot draw whole.
 */
export function logoDrawing(svg: string): LogoDrawing {
  const viewBox = /^<svg width="[\d.]+" height="[\d.]+" viewBox="([\d. ]+)" fill="none" xmlns="http:\/\/www\.w3\.org\/2000\/svg">/.exec(svg)?.[1]
  if (viewBox === undefined) throw new Error('the logo: its <svg> holds more than its size, view box, fill="none" and namespace, or lacks one')
  const paths: string[] = []
  for (const [whole, name = '', attributes = ''] of [...svg.matchAll(/<([a-zA-Z]+)\b([^>]*)>/g)].slice(1)) {
    // The file's frame, unpainted: its empty fill falls back to the svg's "none".
    if (name === 'rect' && / fill=""/.test(attributes) && !/ (stroke|style|class|transform)=/.test(attributes)) continue
    const d = / d="([^"]+)"/.exec(attributes)?.[1]
    const others = attributes.replace(/ (d|fill|fill-rule|clip-rule)="[^"]*"/g, '').replace(/\/$/, '').trim()
    const rules = [...attributes.matchAll(/ (?:fill-rule|clip-rule)="([^"]*)"/g)].map((match) => match[1])
    if (name !== 'path' || d === undefined || !/ fill="white"/.test(attributes) || others !== '' || rules.some((rule) => rule !== 'evenodd')) {
      throw new Error(`the logo: cannot draw ${whole.slice(0, 60)} as part of one white path`)
    }
    paths.push(d)
  }
  if (paths.length === 0) throw new Error('the logo: no path to draw')
  return { viewBox, path: paths.join(' ') }
}

const logoFile = Object.values(logoFiles)[0]

/**
 * The logo's file as an address a picture loads from, for a graphic that
 * draws a part of it (VNG-7), or null where the pack has none. It is the text
 * above, whole and unchanged, so the page asks the network for nothing more.
 */
export const brandLogoAddress: string | null = logoFile === undefined ? null : `data:image/svg+xml,${encodeURIComponent(logoFile)}`

/** The active pack's logo, or null where it has none. */
export const brandLogo: BrandLogo | null =
  __BRAND__.logo !== null && logoFile !== undefined ? { ...logoDrawing(logoFile), alt: __BRAND__.logo.alt } : null
