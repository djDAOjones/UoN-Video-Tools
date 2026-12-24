import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { Notice, type NoticeKind } from './notice'

describe('Notice', () => {
  it.each<NoticeKind>(['info', 'success', 'warning', 'error'])('is a region named by its title, its kind for the rail alone: %s', (kind) => {
    const html = renderToStaticMarkup(
      <Notice kind={kind} title="Title.">
        <p>Detail.</p>
      </Notice>,
    )
    const [, id] = /<p class="notification-title" id="([^"]+)">Title\.<\/p><p>Detail\.<\/p>/.exec(html) ?? []
    expect(id).toBeTruthy()
    expect(html).toContain(`<section class="notification" data-kind="${kind}" aria-labelledby="${id}">`)
  })

  it('names each region by its own title when a page has more than one', () => {
    const html = renderToStaticMarkup(
      <>
        <Notice kind="info" title="One." />
        <Notice kind="info" title="Two." />
      </>,
    )
    const ids = [...html.matchAll(/aria-labelledby="([^"]+)"/g)].map(([, id]) => id)
    expect(new Set(ids).size).toBe(2)
  })
})
