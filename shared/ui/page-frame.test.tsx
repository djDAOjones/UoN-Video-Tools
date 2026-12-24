import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { PageFrame } from './page-frame'

const html = renderToStaticMarkup(
  <PageFrame skipLink="Skip" bandClass="any-band" header={<b>head</b>} footer={<i>foot</i>}>
    <h1>Page</h1>
  </PageFrame>,
)

describe('PageFrame', () => {
  it('puts the skip link first, leading to the content', () => {
    expect(html).toMatch(/^<a [^>]*href="#main"[^>]*>Skip<\/a>/)
    expect(html).toContain('<main class="main" id="main" tabindex="-1"><h1>Page</h1></main>')
  })

  it('gives the band class it was passed to the skip link and both bands', () => {
    expect(html.match(/<a [^>]*class="([^"]*)"/)?.[1]?.split(' ')).toContain('any-band')
    expect(html).toContain('<header class="band band--header any-band"><div class="band-inner"><b>head</b></div></header>')
    expect(html).toContain('<footer class="band band--footer any-band"><div class="band-inner"><i>foot</i></div></footer>')
  })
})
