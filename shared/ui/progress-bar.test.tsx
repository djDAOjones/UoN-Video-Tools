import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { ProgressBar } from './progress-bar'

/** The markup, the bar's generated id made plain. */
const drawn = (bar: React.ReactElement) => {
  const html = renderToStaticMarkup(bar)
  const [, id = ''] = / id="([^"]+)-label"/.exec(html) ?? []
  expect(id).not.toBe('')
  return html.replaceAll(id, 'ID')
}

describe('ProgressBar', () => {
  // The whole markup, so a word or a live region of the part's own, as Carbon's has, fails here.
  it('is named by its label and described by its help, and holds no other word', () => {
    expect(drawn(<ProgressBar label="Making it" value={40} max={100} help="40% done." />)).toBe(
      '<div class="progress-bar"><p class="progress-bar-label" id="ID-label">Making it</p>' +
        '<progress class="progress-bar-track" max="100" value="40" aria-labelledby="ID-label" aria-describedby="ID-help"></progress>' +
        '<p class="progress-bar-help" id="ID-help">40% done.</p></div>',
    )
  })

  it.each([undefined, ''])('points at no description when it has no help: %j', (help) => {
    const html = drawn(<ProgressBar label="Making it" value={1} max={1} {...(help !== undefined && { help })} />)
    expect(html).not.toContain('aria-describedby')
    expect(html).not.toContain('progress-bar-help')
  })

  it('tells a job not started, at nought, from one whose length is not known, with no value', () => {
    expect(drawn(<ProgressBar label="Making it" value={0} max={1} />)).toContain(' value="0"')
    expect(drawn(<ProgressBar label="Making it" value={null} max={1} />)).not.toContain(' value=')
  })

  it('names each bar by its own label when a page has more than one', () => {
    const html = renderToStaticMarkup(
      <>
        <ProgressBar label="One" value={0} max={1} help="First." />
        <ProgressBar label="Two" value={0} max={1} help="Second." />
      </>,
    )
    expect(new Set([...html.matchAll(/ id="([^"]+)"/g)].map(([, id]) => id)).size).toBe(4)
  })
})
