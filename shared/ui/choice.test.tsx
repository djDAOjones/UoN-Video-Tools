import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

import { Choice } from './choice'

const html = renderToStaticMarkup(
  <Choice
    label="Size"
    options={[
      { id: 'small', name: 'Small' },
      { id: 'large', name: '大', lang: 'zh-Hans' },
    ]}
    chosen="large"
    onChoose={vi.fn()}
  >
    <i>after</i>
  </Choice>,
)

describe('Choice', () => {
  it('is a group named by its legend, its options native buttons in the order given, the rest after them', () => {
    expect(html).toMatch(/^<fieldset class="segmented"><legend>Size<\/legend><div class="segments">.*<\/div><i>after<\/i><\/fieldset>$/)
    expect([...html.matchAll(/<button type="button"[^>]*>([^<]*)<\/button>/g)].map(([, name]) => name)).toEqual(['Small', '大'])
  })

  it('marks the chosen option alone, and gives an option its own language where it has one', () => {
    expect(html).toContain('<button type="button" class="segment">Small</button>')
    expect(html).toContain('<button type="button" class="segment" lang="zh-Hans" aria-current="true">大</button>')
  })

  it('takes a class beside its own', () => {
    const named = renderToStaticMarkup(<Choice className="mine" label="Size" options={[]} chosen="" onChoose={vi.fn()} />)
    expect(named).toContain('<fieldset class="segmented mine">')
  })
})
