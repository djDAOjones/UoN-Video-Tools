/**
 * The University's own brand rules (VNG-2), which bind only this pack's build
 * (`README.md` beside this file, UI-STANDARDS.md → What a brand pack's rules
 * require): carried from the Finisher's `test/contrast.test.ts` (its VH-92) at
 * 8fe61fa3, where they sit beside the contrast pairs; here they sit in the
 * pack, as nothing outside a pack names a brand. Every pack's contrast pairs
 * are `test/contrast.test.ts`'s.
 */

import { describe, expect, it } from 'vitest'

import { packMarks } from '../../scripts/check-build.mjs'
import { luminance, packTokens, resolve } from '../../test/pack-tokens'

const { light, dark, band } = packTokens('uon')

describe('the UoN pack’s brand rules', () => {
  it.each([
    ['light', light],
    ['dark', dark],
    ['on the header band', band],
  ])('uses no black, %s', (_context, tokens) => {
    // A role that resolved to black would pass every contrast test and still be off-brand.
    for (const name of ['--text-primary', '--text-secondary', '--interactive', '--layer-00']) {
      expect(luminance(resolve(tokens, name)), name).toBeGreaterThan(luminance('#0a0a0a'))
    }
  })

  it('sets text in Nottingham Blue on light surfaces and white on blue, secondary text in the blue’s tints', () => {
    expect(resolve(light, '--uon-brand-blue')).toBe('#10263b')
    expect(resolve(light, '--text-primary')).toBe('#10263b')
    expect(resolve(dark, '--text-primary')).toBe('#ffffff')
    expect(resolve(band, '--text-primary')).toBe('#ffffff')
    expect(resolve(light, '--text-secondary')).toBe(resolve(light, '--uon-blue-80'))
    expect(resolve(dark, '--text-secondary')).toBe(resolve(light, '--uon-blue-20'))
    expect(resolve(band, '--text-secondary')).toBe(resolve(light, '--uon-blue-20'))
  })

  it('grounds the header band, and the dark theme, in Nottingham Blue', () => {
    expect(resolve(band, '--layer-00')).toBe('#10263b')
    expect(resolve(dark, '--layer-00')).toBe('#10263b')
  })

  it('does not use pure white as the page ground: the 5% blue tint, panels in Portland Stone', () => {
    expect(resolve(light, '--layer-00')).not.toBe('#ffffff')
    expect(resolve(light, '--layer-00')).toBe(resolve(light, '--uon-blue-5'))
    expect(resolve(light, '--layer-01')).toBe(resolve(light, '--uon-portland-stone'))
  })

  it('sets the logo’s tokens as nottingham.ac.uk draws it: 62 px high, 12 px clear above and below, 20 px in', () => {
    // The tokens alone: the band's narrow-width gutter and the drawn logo are a browser's to check (wish VNG-2.1).
    expect([light['--brand-logo-height'], light['--brand-logo-clear'], light['--brand-logo-inset']]).toEqual(['62px', '12px', '20px'])
  })
})

describe('the UoN pack’s marks, as the build check reads them', () => {
  // `scripts/check-build.mjs` holds the neutral build to carry none of these and the UoN build to carry all (VNG-2);
  // they are read from this folder alone, so they are asserted here, where the University may be named.
  it('reads the University’s name, words, palette, face and assets from this pack', () => {
    const marks = packMarks('uon')
    expect(marks.words).toEqual(['University of Nottingham', 'Nottingham', 'UoN'])
    expect(marks.prefix).toBe('--uon-')
    expect(marks.colours).toContain('#10263b')
    expect(marks.colours).not.toContain('#ffffff')
    expect(marks.faces).toEqual(['lora'])
    expect(marks.assets.map((asset) => asset.name).sort()).toEqual(['OFL.txt', 'logo.svg', 'lora-bold.woff2'])
  })
})
