/**
 * The machine-translation note's link (VNG-4): the address as given, a subject
 * naming the page and the language, percent-encoded whole, and no body.
 */

import { describe, expect, it } from 'vitest'

import { translationFeedbackMailto } from './translation-feedback'

describe('the better-wording link', () => {
  it('writes the address, an encoded subject naming the page and the language, and no body', () => {
    const link = translationFeedbackMailto('someone@example.org', 'Video Name Graphics', '中文')
    expect(link).toBe(
      `mailto:someone@example.org?subject=${encodeURIComponent('Video Name Graphics translation: 中文')}`,
    )
    const url = new URL(link)
    expect(url.pathname).toBe('someone@example.org')
    expect([...url.searchParams.keys()]).toEqual(['subject'])
    expect(url.searchParams.get('subject')).toBe('Video Name Graphics translation: 中文')
    expect(translationFeedbackMailto('a@b.org', 'T', 'Bahasa Malaysia')).toBe(
      'mailto:a@b.org?subject=T%20translation%3A%20Bahasa%20Malaysia',
    )
  })

  it('keeps a percent sign in the address the address, not an escape', () => {
    const link = translationFeedbackMailto('team%41@example.org', 'T', '中文')
    expect(link.startsWith('mailto:team%2541@example.org?')).toBe(true)
    expect(decodeURIComponent(new URL(link).pathname)).toBe('team%41@example.org')
  })
})
