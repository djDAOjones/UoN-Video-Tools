import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

import { TextField, type TextFieldProps } from './text-field'

const draw = (more: Partial<TextFieldProps> = {}) =>
  renderToStaticMarkup(<TextField id="row" label="Name" value="Ada" onType={vi.fn()} {...more} />)
const input = (html: string) => /<input [^>]*>/.exec(html)?.[0] ?? ''

describe('TextField', () => {
  it('is a labelled field holding what was typed, running the way its own first letter does', () => {
    const html = draw()
    expect(html).toMatch(/<label [^>]*for="row"[^>]*>Name<\/label>/)
    expect(input(html)).toContain('value="Ada"')
    expect(input(html)).toContain('dir="auto"')
  })

  it('offers nothing to fill in unless told what', () => {
    expect(input(draw())).toMatch(/autocomplete="off"/i)
    expect(input(draw({ autoComplete: 'name' }))).toMatch(/autocomplete="name"/i)
  })

  it('is described by its problem before its help, and its help before words elsewhere', () => {
    const elsewhere = { describedBy: 'group-help' }
    expect(input(draw(elsewhere))).toContain('aria-describedby="group-help"')
    const helped = draw({ ...elsewhere, help: 'As it should read.' })
    expect(input(helped)).toContain('aria-describedby="row-helper-text"')
    expect(helped).toMatch(/id="row-helper-text"[^>]*>As it should read\./)
    const refused = draw({ ...elsewhere, help: 'As it should read.', problem: 'Type a name.' })
    expect(input(refused)).toContain('aria-describedby="row-error-msg"')
    expect(refused).toMatch(/id="row-error-msg"[^>]*>Type a name\./)
  })

  it('is described by words elsewhere where its help is empty, which draws nothing', () => {
    expect(input(draw({ help: '', describedBy: 'group-help' }))).toContain('aria-describedby="group-help"')
  })

  it('is refused only while there is a problem', () => {
    expect(input(draw())).not.toContain('aria-invalid="true"')
    expect(input(draw({ problem: 'Type a name.' }))).toContain('aria-invalid="true"')
  })
})
