/**
 * The UoN pack's language key (VNG-4): the one the Finisher and the lobbies
 * remember the page language under (`../../core/language-preference.ts`,
 * UVT-11), so a choice made on one of the University's pages carries to the
 * others on the same site. That better wording goes where the Finisher's goes
 * is `scripts/shared-brand.test.mjs`'s to hold, since it reads a tool.
 */

import { describe, expect, it } from 'vitest'

import { LANGUAGE_PREFERENCE_KEY } from '../../core/language-preference'
import { readPack } from '../packs.mjs'

describe('the UoN pack’s language settings', () => {
  it('remembers the language under the key every University page shares', () => {
    expect(readPack('uon').languageKey).toBe(LANGUAGE_PREFERENCE_KEY)
  })
})
