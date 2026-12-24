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

  it('shows its help beneath its problem only where it is asked to, described by both and then by every id it is given', () => {
    const wrong = { help: 'As it should read.', problem: 'Type a name.', describedBy: 'group-help count' }
    expect(draw(wrong)).not.toContain('As it should read.')
    const both = draw({ ...wrong, keepsHelp: true })
    expect(input(both)).toContain('aria-describedby="row-error-msg row-help group-help count"')
    expect(both).toMatch(/id="row-error-msg"[^>]*>Type a name\.[^]*<p [^>]*id="row-help"[^>]*>As it should read\./)
  })

  it('keeps the help it is asked to keep in one place, with no problem too, and draws no line for empty help', () => {
    const well = draw({ help: 'As it should read.', keepsHelp: true })
    expect(input(well)).toContain('aria-describedby="row-help"')
    expect(well.match(/As it should read\./g)).toHaveLength(1)
    const empty = draw({ help: '', keepsHelp: true })
    expect(empty).not.toContain('row-help')
    expect(input(empty)).not.toContain('aria-describedby')
  })

  it('stays in the same place on the page as the help it keeps comes and goes, so focus stays in it', () => {
    const root = (html: string) => /^<[^>]*>/.exec(html)?.[0]
    const [none, empty, helped] = [draw({ keepsHelp: true }), draw({ keepsHelp: true, help: '' }), draw({ keepsHelp: true, help: 'As it should read.' })]
    expect(root(none)).toBe('<div class="text-field-two-line">')
    expect(root(empty)).toBe(root(none))
    expect(root(helped)).toBe(root(none))
  })

  it('is locked while it is given a reason, which describes it in place of its problem, and of its help unless that is kept', () => {
    expect(input(draw())).not.toContain('disabled')
    const locked = { help: 'As it should read.', problem: 'Type a name.', locked: 'Locked while the video is made.', describedBy: 'group-help' }
    const html = draw(locked)
    expect(input(html)).toContain('disabled=""')
    expect(input(html)).not.toContain('aria-invalid="true"')
    expect(input(html)).toContain('aria-describedby="row-helper-text group-help"')
    expect(html).toMatch(/id="row-helper-text"[^>]*>Locked while the video is made\./)
    expect(html).not.toContain('Type a name.')
    expect(html).not.toContain('As it should read.')
    const kept = draw({ ...locked, keepsHelp: true })
    expect(input(kept)).toContain('aria-describedby="row-helper-text row-help group-help"')
    expect(kept).toContain('As it should read.')
  })
})
