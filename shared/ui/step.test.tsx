import { Section } from '@carbon/react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { Step } from './step'

describe('Step', () => {
  it('is a region named by its heading, the number part of the words', () => {
    const html = renderToStaticMarkup(
      <Step number={2} id="choose" title="Choose a size">
        <i>body</i>
      </Step>,
    )
    expect(html).toMatch(/^<section [^>]*aria-labelledby="choose"/)
    expect(html).toMatch(/<h2 [^>]*id="choose"[^>]*><span class="step-number">2\.<\/span> Choose a size<\/h2><i>body<\/i><\/section>$/)
  })

  it('takes the level of the section it is in', () => {
    const html = renderToStaticMarkup(
      <Section>
        <Step number={1} id="one" title="One">
          {null}
        </Step>
      </Section>,
    )
    expect(html).toContain('<h3 ')
  })
})
