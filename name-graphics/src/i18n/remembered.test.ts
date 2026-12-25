/**
 * The remembered language (VNG-4): restored under the pack's key before the
 * first render, a language this tool does not offer, a missing store, a
 * store that throws and a `localStorage` that throws on access all leaving
 * the page in English; and written under the same key on a press, a store
 * that refuses ignored.
 */

import { afterEach, describe, expect, it, vi } from 'vitest'

import { language, setLanguage } from './index'
import { browserStorage, rememberLanguage, restoreLanguage } from './remembered'

afterEach(() => {
  setLanguage('en-GB')
  vi.unstubAllGlobals()
})

/** A pack's key, as `../shared/brand/<id>/pack.json` gives it. */
const KEY = 'video-name-graphics:language'

/** A store holding one value under one key. */
const holding = (key: string, value: string): Pick<Storage, 'getItem'> => ({
  getItem: (asked) => (asked === key ? value : null),
})

describe('the remembered language', () => {
  it('is read under the key given, whichever it is', () => {
    const store: Pick<Storage, 'getItem'> = {
      getItem: (key) => ({ 'one:language': 'zh-Hans', 'two:language': 'ms-MY' })[key] ?? null,
    }
    restoreLanguage('one:language', store)
    expect(language()).toBe('zh-Hans')
    restoreLanguage('two:language', store)
    expect(language()).toBe('ms-MY')
  })

  it('is not read under another key', () => {
    restoreLanguage(KEY, holding('another:language', 'ms-MY'))
    expect(language()).toBe('en-GB')
  })

  it('leaves the page in English for a language not offered, no store, or a store that throws', () => {
    restoreLanguage(KEY, holding(KEY, 'fr-FR'))
    restoreLanguage(KEY, null)
    restoreLanguage(KEY, {
      getItem: () => {
        throw new Error('refused')
      },
    })
    expect(language()).toBe('en-GB')
  })

  it('finds no store where there is no window, or where reaching it throws', () => {
    expect(browserStorage()).toBeNull()
    vi.stubGlobal('window', {
      get localStorage(): Storage {
        throw new DOMException('denied', 'SecurityError')
      },
    })
    expect(browserStorage()).toBeNull()
    expect(() => restoreLanguage(KEY)).not.toThrow()
    expect(language()).toBe('en-GB')
  })

  it('is written under the key given, read back on the next start, and a store that refuses is ignored', () => {
    const kept = new Map<string, string>()
    const store: Pick<Storage, 'getItem' | 'setItem'> = {
      getItem: (key) => kept.get(key) ?? null,
      setItem: (key, value) => {
        kept.set(key, value)
      },
    }
    rememberLanguage(KEY, 'ms-MY', store)
    expect([...kept]).toEqual([[KEY, 'ms-MY']])
    restoreLanguage(KEY, store)
    expect(language()).toBe('ms-MY')
    const refusing = {
      setItem: () => {
        throw new DOMException('full', 'QuotaExceededError')
      },
    }
    expect(() => rememberLanguage(KEY, 'zh-Hans', refusing)).not.toThrow()
    expect(() => rememberLanguage(KEY, 'zh-Hans', null)).not.toThrow()
    expect(() => rememberLanguage(KEY, 'zh-Hans')).not.toThrow()
  })
})
