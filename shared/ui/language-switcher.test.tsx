import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

import type { LanguageTag } from '../core/language/languages'
import { LanguageSwitcher } from './language-switcher'

const draw = (offered: readonly LanguageTag[]) =>
  renderToStaticMarkup(
    <LanguageSwitcher label="Bahasa" offered={offered} shown="ms-MY" switched="Said." onSwitch={vi.fn()} />,
  )

// What a press does, and when the status speaks, is the accessibility gate's to prove, in a browser
// (`tests/a11y/page-kit.mjs`, page-kit-status and page-kit-by-keyboard).
describe('LanguageSwitcher', () => {
  it('offers each language in the order given, by its own name and in its own language, the one shown marked', () => {
    const buttons = [...draw(['en-GB', 'zh-Hans', 'ms-MY']).matchAll(/<button [^>]*>[^<]*<\/button>/g)].map(([button]) => button)
    expect(buttons).toEqual([
      '<button type="button" class="segment" lang="en-GB">English</button>',
      '<button type="button" class="segment" lang="zh-Hans">中文</button>',
      '<button type="button" class="segment" lang="ms-MY" aria-current="true">Bahasa Malaysia</button>',
    ])
  })

  it('says nothing until a press changes the language', () => {
    expect(draw(['en-GB', 'ms-MY'])).toContain('<p class="language-status" role="status"></p>')
  })

  it('is nothing where only one language is offered', () => {
    expect(draw(['ms-MY'])).toBe('')
  })
})
