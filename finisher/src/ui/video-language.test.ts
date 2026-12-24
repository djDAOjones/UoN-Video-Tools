/**
 * The video's text language as the page remembers it (VH-132): a pick read
 * back only when it is a language offered, never thrown over by a store that
 * refuses, and kept under its own key.
 */

import { describe, expect, it } from 'vitest'

import { LANGUAGE_PREFERENCE_KEY } from '../../../shared/core/language-preference'
import { LANGUAGES_OFFERED, VIDEO_LANGUAGE_PREFERENCE_KEY } from '../config/languages'
import { readVideoLanguagePreference, writeVideoLanguagePreference } from './video-language'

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

describe('reading the remembered pick', () => {
  it('gives back a language offered', () => {
    const store = memoryStore({ [VIDEO_LANGUAGE_PREFERENCE_KEY]: 'ms-MY' })
    expect(readVideoLanguagePreference(store, LANGUAGES_OFFERED)).toBe('ms-MY')
  })

  it('ignores a language no longer offered, and anything else', () => {
    const store = memoryStore({ [VIDEO_LANGUAGE_PREFERENCE_KEY]: 'ms-MY' })
    expect(readVideoLanguagePreference(store, ['en-GB', 'zh-Hans'])).toBeNull()
    for (const junk of ['', 'ms', 'zh-CN', 'en-gb', ' en-GB', '{"tag":"en-GB"}']) {
      const junkStore = memoryStore({ [VIDEO_LANGUAGE_PREFERENCE_KEY]: junk })
      expect(readVideoLanguagePreference(junkStore, LANGUAGES_OFFERED), junk).toBeNull()
    }
  })

  it('is not the page’s language: a remembered page language is no pick', () => {
    const store = memoryStore({ [LANGUAGE_PREFERENCE_KEY]: 'zh-Hans' })
    expect(readVideoLanguagePreference(store, LANGUAGES_OFFERED)).toBeNull()
  })

  it('reads nothing from a store that is empty, missing or refuses', () => {
    expect(readVideoLanguagePreference(memoryStore(), LANGUAGES_OFFERED)).toBeNull()
    expect(readVideoLanguagePreference(null, LANGUAGES_OFFERED)).toBeNull()
    expect(readVideoLanguagePreference(refusing, LANGUAGES_OFFERED)).toBeNull()
  })
})

describe('remembering a pick', () => {
  it('reads back what it wrote, under its own key, and the latest pick wins', () => {
    const store = memoryStore()
    writeVideoLanguagePreference(store, 'zh-Hans')
    expect(store.entries.get(VIDEO_LANGUAGE_PREFERENCE_KEY)).toBe('zh-Hans')
    expect(readVideoLanguagePreference(store, LANGUAGES_OFFERED)).toBe('zh-Hans')
    writeVideoLanguagePreference(store, 'en-GB')
    expect(readVideoLanguagePreference(store, LANGUAGES_OFFERED)).toBe('en-GB')
    expect([...store.entries.keys()]).toEqual([VIDEO_LANGUAGE_PREFERENCE_KEY])
  })

  it('carries on when the store refuses, or there is none', () => {
    expect(() => writeVideoLanguagePreference(refusing, 'ms-MY')).not.toThrow()
    expect(() => writeVideoLanguagePreference(null, 'ms-MY')).not.toThrow()
  })
})
