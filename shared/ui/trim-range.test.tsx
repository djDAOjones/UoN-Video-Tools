import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

import { TrimRange, type TrimRangeProps } from './trim-range'

// What needs a page, the keys, a drag and what each tells the tool, is proved in a real browser:
// `tests/a11y/page-kit/trim-range.mjs`.
const draw = (more: Partial<TrimRangeProps> = {}) =>
  renderToStaticMarkup(
    <TrimRange
      id="trim"
      startLabel="Start"
      endLabel="End"
      durationSeconds={130.46}
      startSeconds={12.345}
      endSeconds={40}
      shortestKeepSeconds={3}
      steps={{ keyStepSeconds: 1, pageStepSeconds: 10, pageStepFraction: 0.01 }}
      says={(seconds) => `at ${seconds}`}
      onMove={vi.fn()}
      onCommit={vi.fn()}
      {...more}
    />,
  )
const handles = (html: string) => html.match(/<input [^>]*>/g) ?? []
const read = (tag: string, name: string) => new RegExp(` ${name}="([^"]*)"`).exec(tag)?.[1]
const described = (html: string) => handles(html).map((tag) => read(tag, 'aria-describedby'))
const places = (html: string) => /style="([^"]*)"/.exec(html)?.[1]

const HELP = 'Move a handle, or type a time.'
const REASON = 'Locked while the video is made.'

describe('TrimRange', () => {
  it("is two of the browser's own range inputs, each labelled for its end, the start first", () => {
    const html = draw()
    expect(handles(html).map((tag) => [read(tag, 'type'), read(tag, 'id')])).toEqual([
      ['range', 'trim-start'],
      ['range', 'trim-end'],
    ])
    expect(html).toMatch(/<label [^>]*for="trim-start"[^>]*>Start<\/label>/)
    expect(html).toMatch(/<label [^>]*for="trim-end"[^>]*>End<\/label>/)
  })

  it('holds each exact time over the whole length, at no step, and says it in the words it is given', () => {
    const [start = '', end = ''] = handles(draw())
    expect([start, end].map((tag) => [read(tag, 'min'), read(tag, 'max'), read(tag, 'step'), read(tag, 'value'), read(tag, 'aria-valuetext')])).toEqual([
      ['0', '130.46', 'any', '12.345', 'at 12.345'],
      ['0', '130.46', 'any', '40', 'at 40'],
    ])
  })

  it('draws the part kept as shares of the length, within it, and hides the drawing from a screen reader', () => {
    expect(places(draw({ durationSeconds: 100, startSeconds: 25, endSeconds: 75 }))).toBe('--trim-range-start:0.25;--trim-range-end:0.75')
    expect(places(draw({ durationSeconds: 100, startSeconds: -5, endSeconds: 105 }))).toBe('--trim-range-start:0;--trim-range-end:1')
    expect(draw()).toMatch(/<div class="trim-range-bar"[^>]* aria-hidden="true">/)
  })

  it('stands at nought while there is no video', () => {
    expect(places(draw({ durationSeconds: 0, startSeconds: 0, endSeconds: 0, locked: REASON }))).toBe('--trim-range-start:0;--trim-range-end:0')
  })

  it('describes both handles by its own words, then by every id it is given', () => {
    expect(described(draw())).toEqual([undefined, undefined])
    expect(described(draw({ help: '' }))).toEqual([undefined, undefined])
    expect(described(draw({ describedBy: 'rule result' }))).toEqual(['rule result', 'rule result'])
    const html = draw({ help: HELP, describedBy: 'rule result' })
    expect(described(html)).toEqual(['trim-helper-text rule result', 'trim-helper-text rule result'])
    expect(html).toContain(`id="trim-helper-text">${HELP}</p>`)
  })

  it('locks both handles while it is given a reason, which takes the place of its help', () => {
    expect(handles(draw()).join()).not.toContain('disabled')
    const html = draw({ help: HELP, locked: REASON, describedBy: 'result' })
    expect(handles(html).every((tag) => tag.includes('disabled=""'))).toBe(true)
    expect(described(html)).toEqual(['trim-helper-text result', 'trim-helper-text result'])
    expect(html).toContain(`id="trim-helper-text">${REASON}</p>`)
    expect(html).not.toContain(HELP)
  })

  it('has no words of its own', () => {
    expect(draw({ startLabel: '', endLabel: '', says: () => '' }).replace(/<[^>]*>/g, '')).toBe('')
  })
})
