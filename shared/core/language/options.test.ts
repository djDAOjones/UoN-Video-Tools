/**
 * The switcher's segments and the languages' names (VH-105; UVT-15): each
 * language offered once, in order, named in itself, the shown one checked;
 * none where there is nothing to choose.
 */

import { describe, expect, it } from 'vitest'

import { DEFAULT_LANGUAGE, LANGUAGE_NAMES, type LanguageTag } from './languages'
import { languageOptions } from './options'

const ALL: readonly LanguageTag[] = ['en-GB', 'zh-Hans', 'ms-MY']

describe('the switcher’s segments', () => {
  it('offers each language in order, named in itself, the shown one alone checked', () => {
    expect(languageOptions(ALL, 'zh-Hans')).toEqual([
      { tag: 'en-GB', name: 'English', checked: false },
      { tag: 'zh-Hans', name: '中文', checked: true },
      { tag: 'ms-MY', name: 'Bahasa Malaysia', checked: false },
    ])
  })

  it('keeps the order offered', () => {
    expect(languageOptions(['ms-MY', 'en-GB'], 'en-GB').map((option) => option.tag)).toEqual([
      'ms-MY',
      'en-GB',
    ])
  })

  it('offers no switcher for one language or none', () => {
    expect(languageOptions(['en-GB'], 'en-GB')).toEqual([])
    expect(languageOptions([], 'en-GB')).toEqual([])
  })
})

describe('the languages', () => {
  it('starts in English, and names each language in its own script, the Chinese as 中文 (VH-227)', () => {
    expect(DEFAULT_LANGUAGE).toBe('en-GB')
    expect(LANGUAGE_NAMES).toEqual({
      'en-GB': 'English',
      'zh-Hans': '中文',
      'ms-MY': 'Bahasa Malaysia',
    })
  })
})
