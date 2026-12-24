/**
 * The video's text language (VH-132): the page's until someone picks one, and
 * the words it quotes marked in their own language when the page is in
 * another. The remembered pick is `src/ui/video-language.test.ts`'s.
 */

import { afterEach, describe, expect, it } from 'vitest'

import { LANGUAGE_NAMES, type LanguageTag } from '../../../../shared/core/language/languages'
import { LANGUAGES_OFFERED } from '../../config/languages'
import { closingWords, setLanguage } from '../../i18n'
import { closingResultLines } from './closing-choice'
import { videoKindResultText } from './video-kind'
import {
  quotedWordsParts,
  videoLanguageFor,
  wordsLanguageParts,
} from './video-language'

afterEach(() => setLanguage('en-GB'))

describe('which language the video’s words are in', () => {
  it('follows the page’s until someone picks one', () => {
    for (const page of LANGUAGES_OFFERED) expect(videoLanguageFor(null, page)).toBe(page)
  })

  it('keeps a pick whatever the page’s is, the page’s own included', () => {
    for (const picked of LANGUAGES_OFFERED) {
      for (const page of LANGUAGES_OFFERED) expect(videoLanguageFor(picked, page)).toBe(picked)
    }
  })
})

describe('the words quoted in their own language', () => {
  it('marks the words when they are not in the page’s language', () => {
    const words = closingWords('zh-Hans')
    expect(
      quotedWordsParts(`The card says “${words}” under the logo.`, words, 'zh-Hans', 'en-GB'),
    ).toEqual([
      { text: 'The card says “', lang: null },
      { text: words, lang: 'zh-Hans' },
      { text: '” under the logo.', lang: null },
    ])
  })

  it('leaves the text whole when the words are the page’s, or not there', () => {
    const text = 'The card says “Internal use only” under the logo.'
    expect(quotedWordsParts(text, 'Internal use only', 'en-GB', 'en-GB')).toEqual([
      { text, lang: null },
    ])
    expect(quotedWordsParts(text, closingWords('ms-MY'), 'ms-MY', 'en-GB')).toEqual([
      { text, lang: null },
    ])
    expect(quotedWordsParts(text, '', 'ms-MY', 'en-GB')).toEqual([{ text, lang: null }])
  })

  it('marks the last match, so a file name that holds the words is left alone', () => {
    const words = closingWords('ms-MY')
    const parts = quotedWordsParts(
      `Made from ${words}.mp4: Blue cut, “${words}”.`,
      words,
      'ms-MY',
      'en-GB',
    )
    expect(parts.map((part) => part.text).join('')).toBe(
      `Made from ${words}.mp4: Blue cut, “${words}”.`,
    )
    expect(parts.filter((part) => part.lang !== null)).toEqual([{ text: words, lang: 'ms-MY' }])
    expect(parts.at(-1)).toEqual({ text: '”.', lang: null })
  })

  it('drops an empty run at either end', () => {
    expect(quotedWordsParts('仅供内部使用', '仅供内部使用', 'zh-Hans', 'ms-MY')).toEqual([
      { text: '仅供内部使用', lang: 'zh-Hans' },
    ])
  })
})

describe('the words and the language’s own name, marked together (VH-140)', () => {
  const words = closingWords('zh-Hans')
  const name = LANGUAGE_NAMES['zh-Hans']
  const runs = [words, name]

  it('marks both runs in the video’s language when it is not the page’s', () => {
    const text = `Made from a.mp4: a cut, marked “${words}”. Video language: ${name}.`
    const parts = wordsLanguageParts(text, runs, 'zh-Hans', 'en-GB')
    expect(parts.map((part) => part.text).join('')).toBe(text)
    expect(parts.filter((part) => part.lang !== null)).toEqual([
      { text: words, lang: 'zh-Hans' },
      { text: name, lang: 'zh-Hans' },
    ])
  })

  it('marks nothing when the words are the page’s', () => {
    const text = `Video language: ${name}.`
    expect(wordsLanguageParts(text, runs, 'zh-Hans', 'zh-Hans')).toEqual([{ text, lang: null }])
  })

  it('marks the last match of each, so a file name holding either is left alone', () => {
    const english = LANGUAGE_NAMES['en-GB']
    const text = `由 ${english} lecture.mp4 构成：整个视频。视频语言：${english}。`
    const parts = wordsLanguageParts(text, [closingWords('en-GB'), english], 'en-GB', 'zh-Hans')
    expect(parts).toEqual([
      { text: `由 ${english} lecture.mp4 构成：整个视频。视频语言：`, lang: null },
      { text: english, lang: 'en-GB' },
      { text: '。', lang: null },
    ])
  })

  it('empty: a run that is empty or absent leaves the text whole', () => {
    const text = 'This video: Staff video.'
    expect(wordsLanguageParts(text, ['', name], 'zh-Hans', 'en-GB')).toEqual([{ text, lang: null }])
  })
})

describe('the lines that quote the words, in every page and video language', () => {
  const marked = { type: 'cut', onset: 'existing', colour: 'blue', internal: true } as const
  /** The closing result's lines as the page draws them, one per line (VH-152). */
  const shown = (controls: typeof marked, video?: LanguageTag): string => closingResultLines(controls, video).join('\n')

  it('quote the video’s words, in the page’s sentence', () => {
    for (const page of LANGUAGES_OFFERED) {
      setLanguage(page)
      for (const video of LANGUAGES_OFFERED) {
        const words = closingWords(video)
        expect(shown(marked, video), `${page} ${video}`).toContain(`${words}`)
        for (const kind of ['staff', 'submission'] as const) {
          expect(videoKindResultText(kind, video), `${page} ${video} ${kind}`).toContain(words)
        }
      }
    }
  })

  it('never quote another language’s words', () => {
    for (const page of LANGUAGES_OFFERED) {
      setLanguage(page)
      for (const video of LANGUAGES_OFFERED) {
        const others = LANGUAGES_OFFERED.filter((tag) => tag !== video).map((tag: LanguageTag) =>
          closingWords(tag),
        )
        for (const other of others) {
          expect(shown(marked, video), `${page} ${video}`).not.toContain(other)
          expect(videoKindResultText('staff', video), `${page} ${video}`).not.toContain(other)
        }
      }
    }
  })

  it('follow the page’s language when no video language is given', () => {
    setLanguage('ms-MY')
    expect(shown(marked)).toContain(closingWords('ms-MY'))
    expect(videoKindResultText('submission')).toContain(closingWords('ms-MY'))
  })
})
