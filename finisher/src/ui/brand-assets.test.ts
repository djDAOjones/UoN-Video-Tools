/**
 * The University's logo and headings font reach the page (VH-260).
 *
 * `brand-assets.ts` finds both by name at build time and ships a page without
 * them when the name matches nothing, so a lookup that has lost its file would
 * leave the page without its logo and the headings in Georgia, and nothing in
 * this tool would say so. This suite runs the same lookup and fails instead.
 */

import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { headingFontUrl, installBrandAssets } from './brand-assets'

const LOGO = 'shared/brand/uon/assets/logo.svg'
const LORA = 'shared/brand/uon/assets/lora-bold.woff2'

/** The file on disk a path from the repository's root names. */
const onDisk = (path: string): string => fileURLToPath(new URL(`../../../${path}`, import.meta.url))

/** What the page would have been given, with stand-ins for the parts of a browser it uses. */
function install(): {
  readonly found: { logo: boolean; headingFont: boolean }
  readonly images: { src?: string; alt?: string; className?: string }[]
  readonly faces: string[]
} {
  const images: { src?: string; alt?: string; className?: string }[] = []
  const faces: string[] = []
  vi.stubGlobal('document', { createElement: () => ({}), fonts: { add: () => undefined } })
  vi.stubGlobal(
    'FontFace',
    class {
      constructor(family: string, source: string) {
        faces.push(`${family} ${source}`)
      }
      load(): Promise<void> {
        return Promise.resolve()
      }
    },
  )
  const header = { prepend: (image: object) => void images.push(image) }
  return { found: installBrandAssets(header as unknown as HTMLElement), images, faces }
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('the brand files the page draws', () => {
  it('are both found', () => {
    expect(install().found).toEqual({ logo: true, headingFont: true })
  })

  it('puts the shared white logo in the header, named for the University', () => {
    const { images } = install()
    expect(images).toHaveLength(1)
    expect(images[0]!.src).toContain(LOGO)
    expect(images[0]!.alt).toBe('University of Nottingham')
    expect(existsSync(onDisk(LOGO))).toBe(true)
  })

  it('loads the shared Lora for the headings and hands the same file to the title card', () => {
    const { faces } = install()
    expect(faces).toHaveLength(1)
    expect(faces[0]).toContain(LORA)
    expect(headingFontUrl('https://example.test/tool/')).toContain(LORA)
    expect(existsSync(onDisk(LORA))).toBe(true)
  })
})
