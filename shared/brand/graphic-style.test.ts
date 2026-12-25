/**
 * What every pack's graphic styles keep, whoever drew them (UVT-28): words
 * that read over any picture, lengths that halve to whole pixels, an id of
 * their own, and a logo only where the pack has one. From Name Graphics'
 * tests of its two styles (VNG-6, VNG-7), whose drawing stays its own.
 */

import { describe, expect, it } from 'vitest'

import type { GraphicStyle } from './graphic-style'
import { NEUTRAL_STYLES } from './neutral/styles'
import { packIds, readPack } from './packs.mjs'

/** Each pack's own styles, from its folder, so a new pack's are held here with no change to this file; one without a `styles.ts` fails. */
const OWN = await Promise.all(
  packIds().map(async (pack) => {
    const { OWN_STYLES } = (await import(`./${pack}/styles.ts`)) as { readonly OWN_STYLES: readonly GraphicStyle[] }
    return { pack, styles: OWN_STYLES }
  }),
)

/** Every style, with the pack it is from. */
const STYLES = [...OWN.flatMap(({ pack, styles }) => styles.map((style) => ({ pack, id: style.id, style }))), ...NEUTRAL_STYLES.map((style) => ({ pack: 'neutral', id: style.id, style }))]

const channels = (hex: string): number[] => [1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16) / 255)
const linear = (value: number): number => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4)
/** WCAG's relative luminance of channels in linear light. */
const light = ([red = 0, green = 0, blue = 0]: number[]): number => 0.2126 * red + 0.7152 * green + 0.0722 * blue

it('each have an id no other has, a list in every pack', () => {
  for (const { pack, styles } of OWN) expect(Array.isArray(styles), pack).toBe(true)
  expect(new Set(STYLES.map(({ id }) => id)).size).toBe(STYLES.length)
})

it('are, for the pack of no organisation, none of its own and Dark bar, which every pack is offered', () => {
  expect(OWN.find(({ pack }) => pack === 'neutral')?.styles).toEqual([])
  expect(NEUTRAL_STYLES.map(({ id }) => id)).toEqual(['darkBar'])
})

describe.each(STYLES)('$id, of the $pack pack', ({ pack, style }) => {
  const { bar, logo, colours } = style

  it('is in colours of six digits, no alpha the contrast below would not see, its opacity a share of full', () => {
    for (const hex of [colours.bar, colours.text, ...(logo ? [logo.behind] : [])]) expect(hex).toMatch(/^#[0-9a-f]{6}$/)
    expect(colours.barOpacity).toBeGreaterThan(0)
    expect(colours.barOpacity).toBeLessThanOrEqual(1)
  })

  it('reads at 7:1 over a white picture and a black one, blended in sRGB values or in linear light', () => {
    const words = light(channels(colours.text).map(linear))
    for (const picture of [0, 1]) {
      const over = (value: number): number => colours.barOpacity * value + (1 - colours.barOpacity) * picture
      const encoded = light(channels(colours.bar).map((value) => linear(over(value))))
      const inLight = light(channels(colours.bar).map((value) => over(linear(value))))
      for (const ground of [encoded, inLight]) expect((words + 0.05) / (ground + 0.05)).toBeGreaterThanOrEqual(7)
    }
  })

  it('halves to whole pixels at the smaller size', () => {
    const lengths = [
      ...[bar, ...(logo ? [logo.box] : [])].flatMap(({ leftPx, topPx, widthPx, heightPx }) => [leftPx, topPx, widthPx, heightPx]),
      style.textStartPx, style.name.sizePx, style.line.sizePx,
      ...style.baselinesPx.flat(),
    ]
    expect(lengths.map((px) => px / 2).every(Number.isInteger)).toBe(true)
  })

  it('has a logo only where its pack does', () => {
    expect(readPack(pack).logo !== null || logo === undefined).toBe(true)
  })
})

it('keep Dark bar 5% inside each edge of the frame', () => {
  for (const { bar } of NEUTRAL_STYLES) {
    expect(bar.leftPx).toBeGreaterThanOrEqual(3840 * 0.05)
    expect(bar.topPx).toBeGreaterThanOrEqual(2160 * 0.05)
    expect(bar.leftPx + bar.widthPx).toBeLessThanOrEqual(3840 * 0.95)
    expect(bar.topPx + bar.heightPx).toBeLessThanOrEqual(2160 * 0.95)
  }
})
