import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

import { TextArea, type TextAreaProps } from './text-area'

const draw = (more: Partial<TextAreaProps> = {}) =>
  renderToStaticMarkup(<TextArea id="notes" label="Notes" value="Ada" rows={3} onType={vi.fn()} {...more} />)
const field = (html: string) => /<textarea [^>]*>/.exec(html)?.[0] ?? ''
const described = (html: string) => /aria-describedby="([^"]*)"/.exec(field(html))?.[1]

const HELP = 'As it should read.'
const PROBLEM = 'Shorten it.'
const REASON = 'Locked while the video is made.'

describe('TextArea', () => {
  it('is a labelled field of the lines asked for, holding what was typed, running the way its own first letter does', () => {
    const html = draw()
    expect(html).toMatch(/<label [^>]*for="notes"[^>]*>Notes<\/label>/)
    expect(html).toMatch(/<textarea [^>]*>Ada<\/textarea>/)
    expect(field(html)).toContain('dir="auto"')
    expect(field(html)).toContain('rows="3"')
  })

  it('offers nothing to fill in', () => {
    expect(field(draw())).toMatch(/autocomplete="off"/i)
  })

  it('is described by nothing where it has no words, empty help among them', () => {
    expect(described(draw())).toBeUndefined()
    const empty = draw({ help: '' })
    expect(described(empty)).toBeUndefined()
    expect(empty).not.toContain('notes-helper-text')
  })

  it('is described by whichever of its words shows, then by every id it is given', () => {
    const elsewhere = { describedBy: 'group-help count' }
    expect(described(draw(elsewhere))).toBe('group-help count')
    const helped = draw({ ...elsewhere, help: HELP })
    expect(described(helped)).toBe('notes-helper-text group-help count')
    expect(helped).toMatch(/id="notes-helper-text"[^>]*>As it should read\./)
    const refused = draw({ ...elsewhere, help: HELP, problem: PROBLEM })
    expect(described(refused)).toBe('notes-error-msg group-help count')
    expect(refused).toMatch(/id="notes-error-msg"[^>]*>Shorten it\./)
    expect(refused).not.toContain(HELP)
  })

  it('is refused only while there is a problem', () => {
    expect(field(draw({ help: HELP }))).not.toContain('aria-invalid')
    expect(field(draw({ problem: PROBLEM }))).toContain('aria-invalid="true"')
  })

  it('is locked while it is given a reason, which describes it in place of its help and its problem', () => {
    expect(field(draw())).not.toContain('disabled')
    const html = draw({ help: HELP, problem: PROBLEM, locked: REASON, describedBy: 'group-help' })
    expect(field(html)).toContain('disabled')
    expect(field(html)).not.toContain('aria-invalid')
    expect(described(html)).toBe('notes-helper-text group-help')
    expect(html).toMatch(/id="notes-helper-text"[^>]*>Locked while the video is made\./)
    expect(html).not.toContain(HELP)
    expect(html).not.toContain(PROBLEM)
  })
})
