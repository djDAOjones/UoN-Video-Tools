import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

import { Select, type SelectProps } from './select'

const OPTIONS = [
  { id: 'cut', name: 'Cut' },
  { id: 'fade', name: 'Fade' },
  { id: 'chinese', name: '中文', lang: 'zh-Hans' },
] as const
type Id = (typeof OPTIONS)[number]['id']

const draw = (more: Partial<Omit<SelectProps<Id>, 'chosen' | 'unchosen'>> = {}) =>
  renderToStaticMarkup(<Select<Id> id="ending" label="Ending" options={OPTIONS} chosen="fade" onChoose={vi.fn()} {...more} />)
const drawUnchosen = () =>
  renderToStaticMarkup(<Select<Id> id="ending" label="Ending" options={OPTIONS} chosen={null} unchosen="Choose an ending" onChoose={vi.fn()} />)
const field = (html: string) => /<select [^>]*>/.exec(html)?.[0] ?? ''
const described = (html: string) => /aria-describedby="([^"]*)"/.exec(field(html))?.[1]
const names = (html: string) => [...html.matchAll(/<option[^>]*>([^<]*)<\/option>/g)].map((match) => match[1])

const HELP = 'How the video stops.'
const PROBLEM = 'Choose an ending that fits.'
const REASON = 'Locked while the video is made.'

describe('Select', () => {
  it('is a labelled list of its options, each in its own language, the one chosen selected', () => {
    const html = draw()
    expect(html).toMatch(/<label [^>]*for="ending"[^>]*>Ending<\/label>/)
    expect(names(html)).toEqual(['Cut', 'Fade', '中文'])
    expect(html).toMatch(/<option value="fade" selected="">/)
    expect(html).toMatch(/<option value="chinese" lang="zh-Hans">/)
  })

  it('reads what it is told to while nothing is chosen, by an option that cannot be chosen', () => {
    const html = drawUnchosen()
    expect(names(html)).toEqual(['Choose an ending', 'Cut', 'Fade', '中文'])
    expect(html).toMatch(/<option value="" disabled="" selected="">Choose an ending/)
    expect(html.match(/selected=/g)).toHaveLength(1)
  })

  it('has no tooltip and no name of its own', () => {
    expect(field(draw())).not.toContain('title=')
    expect(draw()).not.toContain('Select')
  })

  it('is described by whichever of its words shows, then by every id it is given', () => {
    expect(described(draw())).toBeUndefined()
    expect(described(draw({ help: '' }))).toBeUndefined()
    const elsewhere = { describedBy: 'onset-reason result' }
    expect(described(draw(elsewhere))).toBe('onset-reason result')
    const helped = draw({ ...elsewhere, help: HELP })
    expect(described(helped)).toBe('ending-helper-text onset-reason result')
    expect(helped).toMatch(/id="ending-helper-text"[^>]*>How the video stops\./)
    const refused = draw({ ...elsewhere, help: HELP, problem: PROBLEM })
    expect(described(refused)).toBe('ending-error-msg onset-reason result')
    expect(refused).toMatch(/id="ending-error-msg"[^>]*>Choose an ending that fits\./)
    expect(refused).not.toContain(HELP)
  })

  it('is refused only while there is a problem', () => {
    expect(field(draw({ help: HELP }))).not.toContain('aria-invalid')
    expect(field(draw({ problem: PROBLEM }))).toContain('aria-invalid="true"')
  })

  it('is locked while it is given a reason, which describes it in place of its help and its problem', () => {
    expect(field(draw())).not.toContain('disabled')
    const html = draw({ help: HELP, problem: PROBLEM, locked: REASON, describedBy: 'result' })
    expect(field(html)).toContain('disabled')
    expect(field(html)).not.toContain('aria-invalid')
    expect(described(html)).toBe('ending-helper-text result')
    expect(html).toMatch(/id="ending-helper-text"[^>]*>Locked while the video is made\./)
    expect(html).not.toContain(HELP)
    expect(html).not.toContain(PROBLEM)
  })
})
