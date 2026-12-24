import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

import { Checkbox, type CheckboxProps } from './checkbox'

/** The markup of a box with `more` of its own. */
const drawn = (more: Partial<CheckboxProps> = {}) =>
  renderToStaticMarkup(<Checkbox id="music" label="Play music" isTicked={false} onTick={vi.fn()} {...more} />)

/** The input's own tag. */
const box = (html: string) => /<input[^>]*>/.exec(html)?.[0] ?? ''

describe('Checkbox', () => {
  it('is a native checkbox named by its label', () => {
    expect(box(drawn())).toMatch(/type="checkbox".*id="music"/)
    expect(drawn()).toMatch(/<label for="music"[^>]*>.*Play music.*<\/label>/)
  })

  it('is ticked and locked only when it is told to be', () => {
    expect(box(drawn())).not.toMatch(/checked|disabled/)
    expect(box(drawn({ isTicked: true }))).toContain('checked=""')
    expect(box(drawn({ isLocked: true }))).toContain('disabled=""')
    expect(box(drawn())).toContain('autoComplete="off"')
  })

  it('is described by its help, by words elsewhere, by both in that order, or by nothing', () => {
    expect(box(drawn())).not.toContain('aria-describedby')
    expect(box(drawn({ help: 'Quiet.' }))).toContain('aria-describedby="music-help"')
    expect(drawn({ help: 'Quiet.' })).toContain('<p class="help" id="music-help">Quiet.</p>')
    expect(box(drawn({ describedBy: 'why' }))).toContain('aria-describedby="why"')
    expect(box(drawn({ help: 'Quiet.', describedBy: 'why' }))).toContain('aria-describedby="music-help why"')
  })
})
