/**
 * The University's logo and Lora, its headings face, from the one shared copy
 * in `../shared/brand/uon/assets/` (VH-92, VH-260).
 *
 * Each is looked up by name at BUILD time: `import.meta.glob` yields an empty
 * object when nothing matches, so the page is complete without them rather
 * than failing the build or showing a broken image. That also means a moved
 * file would go from the page without a word, so `brand-assets.test.ts` fails
 * when either is not found.
 *
 * Both go through the module graph rather than `public/`, because the Xerte
 * package turns `public/` off and must stay one flat folder — a hashed asset
 * beside `index.html` is flat; a copied folder is not.
 */

/** The white-out logo, for the blue header band. `{}` when the file is absent. */
const logoUrls = import.meta.glob<string>('../../../shared/brand/uon/assets/logo.{svg,png}', {
  eager: true,
  query: '?url',
  import: 'default',
})

/** Lora Bold, for headings. `{}` when the file is absent. */
const loraUrls = import.meta.glob<string>('../../../shared/brand/uon/assets/lora-bold.woff2', {
  eager: true,
  query: '?url',
  import: 'default',
})

/** The first URL a glob found, or `null` when it found nothing. */
function firstUrl(found: Record<string, string>): string | null {
  return Object.values(found)[0] ?? null
}

/**
 * Lora Bold's URL, resolved against the page, for the title card the worker
 * draws (VH-127): a worker resolves a relative URL against its own script,
 * not the page. `null` when the build has no file; the card then draws in
 * Georgia, as the headings do.
 */
export function headingFontUrl(baseUri: string): string | null {
  const url = firstUrl(loraUrls)
  return url === null ? null : new URL(url, baseUri).href
}

/**
 * Puts the logo in the header and registers the heading font, where each
 * exists.
 *
 * @param header - The blue header band. The logo becomes its first child, so
 *   it sits top-left, as the brand requires.
 * @returns What was found, for the boot log — a missing asset should be
 *   legible in a diagnostics bundle rather than noticed by eye.
 */
export function installBrandAssets(header: HTMLElement): { logo: boolean; headingFont: boolean } {
  const logoUrl = firstUrl(logoUrls)
  if (logoUrl) {
    const logo = document.createElement('img')
    logo.className = 'brand-logo'
    logo.src = logoUrl
    // The brand's name for itself. Not "logo": a screen reader should hear
    // whose page this is, not that there is a picture on it.
    logo.alt = 'University of Nottingham'
    header.prepend(logo)
  }

  const loraUrl = firstUrl(loraUrls)
  if (loraUrl && 'fonts' in document) {
    // `swap`: headings are readable in Georgia at once and change face when
    // the file arrives, rather than being invisible until it does.
    const lora = new FontFace('Lora', `url(${JSON.stringify(loraUrl)}) format('woff2')`, {
      weight: '700',
      style: 'normal',
      display: 'swap',
    })
    document.fonts.add(lora)
    // A font that fails to load leaves Georgia in place, which is the design.
    void lora.load().catch(() => undefined)
  }

  return { logo: logoUrl !== null, headingFont: loraUrl !== null }
}
