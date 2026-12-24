import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { StatusLine } from './status-line'

describe('StatusLine', () => {
  it('is in the page before it has anything to say', () => {
    expect(renderToStaticMarkup(<StatusLine className="status" says="" />)).toBe(
      '<p class="status" role="status"></p>',
    )
  })

  it('says its words in the same element', () => {
    expect(renderToStaticMarkup(<StatusLine className="status" says="Saved." />)).toBe(
      '<p class="status" role="status">Saved.</p>',
    )
  })
})
