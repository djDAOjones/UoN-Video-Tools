/**
 * Find the branding masters on the page before handing the job to a worker.
 */

/**
 * Vite's base includes the edition's folder on GitHub Pages. The masters
 * live in `branding/` there and locally. In a flat Xerte build they sit
 * beside `index.html`, so `vite.config.ts` leaves `__BRANDING_DIR__` empty.
 */
export const BRANDING_ASSET_BASE = `${import.meta.env.BASE_URL}${__BRANDING_DIR__}`

/**
 * Resolve {@link BRANDING_ASSET_BASE} on the page. A worker resolves relative
 * URLs from its own script, which once sent requests into `assets/` and let
 * jobs finish without their closing.
 *
 * @param pageUrl - The document's base URL, `document.baseURI`.
 * @param base - The build's branding path, ending in a slash.
 * @returns An absolute URL ending in a slash.
 */
export function resolveBrandingBase(pageUrl: string, base = BRANDING_ASSET_BASE): string {
  return new URL(base, pageUrl).href
}
