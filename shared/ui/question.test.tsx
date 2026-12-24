import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

import { Question } from './question'

const html = renderToStaticMarkup(
  <Question title="Keep it?" keepLabel="Keep" discardLabel="Discard" onKeep={vi.fn()} onDiscard={vi.fn()}>
    It is not saved.
  </Question>,
)

// Where focus goes, and what each answer does, is the accessibility gate's to prove, in a browser
// (`tests/a11y/page-kit.mjs`, page-kit-by-keyboard).
describe('Question', () => {
  it('is a group named by its title and described by why it is asked', () => {
    const [, named, described] = /^<div class="question" role="group" aria-labelledby="([^"]+)" aria-describedby="([^"]+)">/.exec(html) ?? []
    expect(html).toContain(`<p id="${named}" class="question-title">Keep it?</p>`)
    expect(html).toContain(`<p id="${described}">It is not saved.</p>`)
  })

  it('offers the safe answer first, and it alone as the primary', () => {
    const buttons = [...html.matchAll(/<button [^>]*class="([^"]*)"[^>]*>([^<]*)<\/button>/g)]
    expect(buttons.map(([, , name]) => name)).toEqual(['Keep', 'Discard'])
    expect(buttons.map(([, classes]) => classes?.split(' ').includes('cds--btn--primary'))).toEqual([true, false])
  })
})
