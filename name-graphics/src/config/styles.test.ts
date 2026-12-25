/**
 * VNG-7: the styles each build offers, in order, each once, with a name for
 * every one. The test runner builds the neutral pack, so its list is read as
 * the page reads it, and each other pack's from its own `styles.ts`; what a
 * built page offers and opens on is `scripts/check-styles.mjs`'s.
 */

import { describe, expect, it } from 'vitest'

import { NEUTRAL_STYLES, OWN_STYLES } from '../../../shared/brand/neutral/styles'
import { packIds, readPack } from '../../../shared/brand/packs.mjs'
import type { GraphicStyle } from '../../../shared/brand/graphic-style'
import { enGB } from '../i18n/en-GB'
import { offeredStyles, STYLES } from './styles'

const packStyles = import.meta.glob<readonly GraphicStyle[]>('../../../shared/brand/*/styles.ts', { eager: true, import: 'OWN_STYLES' })
const ids = (styles: readonly GraphicStyle[]): string[] => styles.map(({ id }) => id)

it('are the neutral ones alone in the neutral build, whose pack has none of its own', () => {
  expect(OWN_STYLES).toEqual([])
  expect(ids(STYLES)).toEqual(['darkBar'])
})

describe.each(packIds().filter((id) => id !== 'neutral'))('in the %s build', (pack) => {
  const own = packStyles[`../../../shared/brand/${pack}/styles.ts`] ?? []
  const offered = offeredStyles(own, NEUTRAL_STYLES)

  it('are the pack’s own, the first the page opens on, then every neutral one', () => {
    expect(ids(offered)).toEqual([...ids(own), 'darkBar'])
  })

  it('draw a logo only where the pack has one', () => {
    expect(readPack(pack).logo !== null || offered.every(({ logo }) => logo === undefined)).toBe(true)
  })

  it('each have a name in the page’s words, and none is named twice', () => {
    const names = Object.entries(enGB.form.styles)
    for (const id of ids(offered)) expect(names.map(([key]) => key)).toContain(id)
    expect(new Set(names.map(([, name]) => name)).size).toBe(names.length)
  })
})

it('are refused where two share an id, or there is none', () => {
  expect(() => offeredStyles(NEUTRAL_STYLES, NEUTRAL_STYLES)).toThrow('Two styles have the id darkBar')
  expect(() => offeredStyles([], [])).toThrow('No pack has a style')
})
