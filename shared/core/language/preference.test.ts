/**
 * The remembered language (VH-105, UVT-15): read back only when it is still
 * offered, never thrown over by a store that refuses, and kept under the one
 * key it is given — this browser's, and nothing that leaves the device. The
 * Finisher's tests of `src/i18n/preference.test.ts` at `f334d3f7`, with the
 * key passed, as the shared routines take it.
 */

import { describe, expect, it } from 'vitest'

import { LANGUAGE_PREFERENCE_KEY } from '../language-preference'
import { readLanguagePreference, writeLanguagePreference } from './preference'

type LanguageTag = 'en-GB' | 'zh-Hans' | 'ms-MY'

const ALL: readonly LanguageTag[] = ['en-GB', 'zh-Hans', 'ms-MY']
const KEY = LANGUAGE_PREFERENCE_KEY

/** A store over a map, so what was written can be read straight back. */
function memoryStore(initial: Record<string, string> = {}): Pick<Storage, 'getItem' | 'setItem'> & {
  readonly entries: Map<string, string>
} {
  const entries = new Map(Object.entries(initial))
  return {
    entries,
    getItem: (key) => entries.get(key) ?? null,
    setItem: (key, value) => void entries.set(key, value),
  }
}

/** A private window's store, or one whose site data is blocked: every call throws. */
const refusing: Pick<Storage, 'getItem' | 'setItem'> = {
  getItem: () => {
    throw new Error('blocked')
  },
  setItem: () => {
    throw new Error('blocked')
  },
}

describe('reading the remembered language', () => {
  it('gives back a remembered language that is still offered', () => {
    const store = memoryStore({ [KEY]: 'zh-Hans' })
    expect(readLanguagePreference(store, ALL, KEY)).toBe('zh-Hans')
  })

  it('falls back when the language remembered is no longer offered', () => {
    // Turned off since it was chosen: English, not a page nobody offers.
    const store = memoryStore({ [KEY]: 'ms-MY' })
    expect(readLanguagePreference(store, ['en-GB', 'zh-Hans'], KEY)).toBeNull()
  })

  it('ignores anything that is not an offered tag', () => {
    for (const junk of ['', 'zh', 'ZH-HANS', 'fr-FR', ' en-GB', '{"tag":"en-GB"}']) {
      expect(readLanguagePreference(memoryStore({ [KEY]: junk }), ALL, KEY), junk).toBeNull()
    }
  })

  it('reads nothing from a store that is empty, missing or refuses', () => {
    expect(readLanguagePreference(memoryStore(), ALL, KEY)).toBeNull()
    expect(readLanguagePreference(null, ALL, KEY)).toBeNull()
    expect(readLanguagePreference(refusing, ALL, KEY)).toBeNull()
  })

  it('reads only the key it is given', () => {
    const store = memoryStore({ [KEY]: 'zh-Hans', 'another-tool:language': 'ms-MY' })
    expect(readLanguagePreference(store, ALL, 'another-tool:language')).toBe('ms-MY')
    expect(readLanguagePreference(store, ALL, 'nothing-here')).toBeNull()
  })
})

describe('remembering the language', () => {
  it('reads back what it wrote, under the key given, and the latest choice wins', () => {
    const store = memoryStore()
    writeLanguagePreference(store, 'ms-MY', KEY)
    expect(store.entries.get(KEY)).toBe('ms-MY')
    expect(readLanguagePreference(store, ALL, KEY)).toBe('ms-MY')
    writeLanguagePreference(store, 'en-GB', KEY)
    expect(readLanguagePreference(store, ALL, KEY)).toBe('en-GB')
    // One key, the tag alone: nothing else about the page is kept.
    expect([...store.entries.keys()]).toEqual([KEY])
  })

  it('writes under the key it is given, leaving any other key alone', () => {
    const store = memoryStore({ [KEY]: 'zh-Hans' })
    writeLanguagePreference(store, 'ms-MY', 'another-tool:language')
    expect(store.entries.get('another-tool:language')).toBe('ms-MY')
    expect(store.entries.get(KEY)).toBe('zh-Hans')
  })

  it('carries on when the store refuses, or there is none', () => {
    expect(() => writeLanguagePreference(refusing, 'zh-Hans', KEY)).not.toThrow()
    expect(() => writeLanguagePreference(null, 'zh-Hans', KEY)).not.toThrow()
  })
})

describe('the key', () => {
  it('is always the caller’s: neither routine has a default for it', () => {
    // A default would carry the University's key into every build that imports
    // these, a neutral one among them. `length` stops at the first default.
    expect(readLanguagePreference.length).toBe(3)
    expect(writeLanguagePreference.length).toBe(3)
  })
})
