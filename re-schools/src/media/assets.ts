/**
 * The page's media, loaded once (UVT-12): the logos drawn into memory, the
 * card's faces registered for the page's own canvas, and the files the render
 * worker is sent. Every address is resolved against the page's own, so the
 * tool runs from any folder.
 */
import uonLogoUrl from '../../../shared/brand/uon/assets/logo.svg?url'
import { FONT_PATHS, LOGO_RASTER_WIDTH_PX, mediaFile, MUSIC_PATHS, PARTNERS, PROJECT_LOGO_PATH, type Illustration, type PartnerId } from '../config/assets'
import { registerFonts } from '../render/surface'

/** Everything the page draws with and sends to the worker, but the illustration, which follows the user's choice. */
export interface LoadedAssets {
  readonly projectLogo: ImageBitmap
  readonly uonLogo: ImageBitmap
  readonly partnerLogos: ReadonlyMap<PartnerId, ImageBitmap>
  readonly fontLight: ArrayBuffer
  readonly fontRegular: ArrayBuffer
  readonly openingMusic: ArrayBuffer
  readonly closingMusic: ArrayBuffer
}

/**
 * A media path's full address, from the page's own. In the flat Xerte build
 * (UVT-18) the file sits beside the page under its flat name.
 */
export function assetUrl(path: string): string {
  return new URL(mediaFile(path, __MEDIA_FLAT_NAMES__), document.baseURI).href
}

/** A file's bytes; a missing file is an error that names it. */
async function fetchBytes(url: string): Promise<ArrayBuffer> {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`could not load ${url} (${response.status})`)
  return response.arrayBuffer()
}

/**
 * A picture drawn into memory. A vector logo has no size of its own worth
 * keeping, so it is drawn at the width a 2160p frame needs; a bitmap keeps
 * its own pixels.
 */
async function rasterise(url: string, vector: boolean): Promise<ImageBitmap> {
  const image = new Image()
  image.src = url
  await image.decode()
  const width = vector ? LOGO_RASTER_WIDTH_PX : image.naturalWidth
  const height = Math.round((width * image.naturalHeight) / image.naturalWidth)
  const canvas = new OffscreenCanvas(width, height)
  const surface = canvas.getContext('2d')
  if (surface === null) throw new Error('this browser could not make a drawing surface')
  surface.drawImage(image, 0, 0, width, height)
  return canvas.transferToImageBitmap()
}

/** Load the logos, faces and music, and register the faces for the page's canvases. */
export async function loadAssets(): Promise<LoadedAssets> {
  const [projectLogo, uonLogo, fontLight, fontRegular, openingMusic, closingMusic, ...partnerLogos] = await Promise.all([
    rasterise(assetUrl(PROJECT_LOGO_PATH), false),
    rasterise(uonLogoUrl, true),
    fetchBytes(assetUrl(FONT_PATHS.light)),
    fetchBytes(assetUrl(FONT_PATHS.regular)),
    fetchBytes(assetUrl(MUSIC_PATHS.opening)),
    fetchBytes(assetUrl(MUSIC_PATHS.closing)),
    ...PARTNERS.map((partner) => rasterise(assetUrl(partner.path), partner.path.endsWith('.svg'))),
  ])
  // Copies: the originals are kept whole for the worker.
  await registerFonts(document.fonts, fontLight.slice(0), fontRegular.slice(0))
  const byPartner = new Map<PartnerId, ImageBitmap>()
  PARTNERS.forEach((partner, index) => {
    const logo = partnerLogos[index]
    if (logo !== undefined) byPartner.set(partner.id, logo)
  })
  return { projectLogo, uonLogo, partnerLogos: byPartner, fontLight, fontRegular, openingMusic, closingMusic }
}

/** An illustration's full-size picture, drawn into memory. */
export async function loadIllustration(illustration: Illustration): Promise<ImageBitmap> {
  return rasterise(assetUrl(illustration.path), false)
}
