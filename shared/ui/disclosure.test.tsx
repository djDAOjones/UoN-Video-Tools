import { Heading, Section } from '@carbon/react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { Disclosure } from './disclosure'

describe('Disclosure', () => {
  it('is the browser’s own disclosure, closed, its summary a heading at the level it stands at', () => {
    const html = renderToStaticMarkup(
      <Section level={3}>
        <Disclosure id="statement" title="Statement">
          <p>Words.</p>
        </Disclosure>
      </Section>,
    )
    expect(html).toMatch(/<details class="disclosure" id="statement"><summary><h3[^>]*>Statement<\/h3><\/summary>/)
    expect(html).toContain('<p>Words.</p>')
    expect(html).not.toMatch(/<details[^>]* open/)
  })

  it('has headings of its own a level below its title', () => {
    const html = renderToStaticMarkup(
      <Section level={2}>
        <Disclosure title="Statement">
          <Heading>Testing</Heading>
        </Disclosure>
      </Section>,
    )
    expect(html).toMatch(/<div class="disclosure-body"><h3[^>]*>Testing<\/h3><\/div>/)
  })

  it('needs no id', () => {
    expect(renderToStaticMarkup(<Disclosure title="Statement">Words.</Disclosure>)).toContain('<details class="disclosure"><summary>')
  })
})
