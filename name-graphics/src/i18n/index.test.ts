/**
 * The current language (VNG-4): English until a language is chosen; a choice
 * changes every message at once and tells each listener once; the same
 * choice again tells nobody; a listener that stops hears nothing more.
 */

import { afterEach, describe, expect, it } from 'vitest'

import { enGB } from './en-GB'
import { LANGUAGE_TABLES, language, onLanguageChange, setLanguage, t } from './index'

afterEach(() => setLanguage('en-GB'))

describe('the current language', () => {
  it('starts in English', () => {
    expect(language()).toBe('en-GB')
    expect(t().app.title).toBe(enGB.app.title)
  })

  it('shows every message in the language chosen, its placeholders filled', () => {
    setLanguage('zh-Hans')
    expect(language()).toBe('zh-Hans')
    expect(t().app.skipLink).toBe(LANGUAGE_TABLES['zh-Hans'].app.skipLink)
    expect(t().language.switched({ name: '中文' })).toBe(
      LANGUAGE_TABLES['zh-Hans'].language.switched.replaceAll('{name}', '中文'),
    )
    setLanguage('ms-MY')
    expect(t().lede.privacy).toBe(LANGUAGE_TABLES['ms-MY'].lede.privacy)
    expect(t().language.switched({ name: 'Bahasa Malaysia' })).toBe(
      LANGUAGE_TABLES['ms-MY'].language.switched.replaceAll('{name}', 'Bahasa Malaysia'),
    )
  })

  it('tells each listener once per change, never for the language already shown', () => {
    const heard: string[] = []
    const stop = onLanguageChange((tag) => heard.push(tag))
    setLanguage('zh-Hans')
    setLanguage('zh-Hans')
    setLanguage('en-GB')
    stop()
    setLanguage('ms-MY')
    expect(heard).toEqual(['zh-Hans', 'en-GB'])
  })
})
