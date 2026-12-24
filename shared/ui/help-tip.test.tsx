import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { HelpTip } from './help-tip'

const html = renderToStaticMarkup(
  <HelpTip id="format-help" label="About the format" beside={<p>Saves in one format.</p>}>
    <p>It plays anywhere.</p>
  </HelpTip>,
)

describe('HelpTip', () => {
  it('is a button named for what it explains, closed, that says which words it opens', () => {
    const button = /<button[^>]*>\?<\/button>/.exec(html)?.[0] ?? ''
    expect(button).toContain('type="button"')
    expect(button).toContain('aria-label="About the format"')
    expect(button).toContain('aria-expanded="false"')
    expect(button).toContain('aria-controls="format-help"')
    expect(html.indexOf('Saves in one format.')).toBeLessThan(html.indexOf('<button'))
  })

  it('keeps its words hidden in a polite live region that is there from the start', () => {
    expect(html).toMatch(/<div aria-live="polite"><div class="help-tip-text" id="format-help" hidden=""><p>It plays anywhere.<\/p><\/div><\/div>/)
  })
})
