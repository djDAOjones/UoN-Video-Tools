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

  it('is described by its help where it has some, and by nothing otherwise', () => {
    const helped = renderToStaticMarkup(<Choice label="Size" help="Large is sharper." options={[]} chosen="" onChoose={vi.fn()} />)
    const [, id] = /<p class="help" id="([^"]+)">Large is sharper\.<\/p>/.exec(helped) ?? []
    expect(id).toBeTruthy()
    expect(helped).toContain(`<fieldset class="segmented" aria-describedby="${id}">`)
    expect(html).not.toContain('aria-describedby')
  })

  it('puts a line under the name on its button, the options then one beneath another', () => {
    const described = renderToStaticMarkup(
      <Choice label="Size" options={[{ id: 'small', name: 'Small', detail: 'For email.' }]} chosen="small" onChoose={vi.fn()} />,
    )
    expect(described).toContain('<div class="segments segments--described">')
    expect(described).toContain('<span><span class="segment-name">Small</span> <span class="segment-detail">For email.</span></span></button>')
  })

  it('shows a sample of a colour beside the name, which alone is read', () => {
    const sampled = renderToStaticMarkup(<Choice label="Colour" options={[{ id: 'blue', name: 'Blue', swatch: 'navy' }]} chosen="" onChoose={vi.fn()} />)
    expect(sampled).toContain('<span class="segment-swatch" style="background-color:navy" aria-hidden="true"></span>Blue</button>')
  })

  it('is locked whole, and only when it is told to be', () => {
    const locked = renderToStaticMarkup(<Choice label="Size" isLocked options={[{ id: 'small', name: 'Small' }]} chosen="" onChoose={vi.fn()} />)
    expect(locked).toContain('<fieldset class="segmented" disabled="">')
    expect(locked).toContain('<button type="button" class="segment" disabled="">Small</button>')
    expect(html).not.toContain('disabled')
  })

  it('is described by words elsewhere too, after its help', () => {
    const shared = renderToStaticMarkup(<Choice label="Size" describedBy="why" options={[]} chosen="" onChoose={vi.fn()} />)
    expect(shared).toContain('aria-describedby="why"')
    const both = renderToStaticMarkup(<Choice label="Size" help="Large is sharper." describedBy="why" options={[]} chosen="" onChoose={vi.fn()} />)
    expect(both).toMatch(/aria-describedby="[^" ]+ why"/)
  })

  it('takes a class beside its own', () => {
    const named = renderToStaticMarkup(<Choice className="mine" label="Size" options={[]} chosen="" onChoose={vi.fn()} />)
    expect(named).toContain('<fieldset class="segmented mine">')
  })
})
