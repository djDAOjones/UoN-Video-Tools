/**
 * VH-129: each edition's page as it opens, rewritten from `index.html` at
 * build. The real page, both editions; and a page whose markers moved stops
 * the build rather than shipping the staff edition's controls as the
 * student's. `check-build` reads the same in each built bundle.
 */

import { readFileSync } from 'node:fs'

import { describe, expect, it } from 'vitest'

import { APP_PAGE_PATH, editionHtml, editionHtmlFor } from './edition-html'

const page = readFileSync(new URL('../../index.html', import.meta.url), 'utf8')

/** The page without its comments, which may name any control. */
const markup = (html: string) => html.replace(/<!--[\s\S]*?-->/g, '')

/** The opening tag of the one element with `id`. */
const tagWithId = (html: string, id: string) =>
  new RegExp(`<[a-z]+\\b[^>]*\\bid="${id}"[^>]*>`).exec(markup(html))?.[0] ?? ''

/** Each radio of `name`, as `value` and whether it opens checked. */
const radios = (html: string, name: string) =>
  [...markup(html).matchAll(new RegExp(`<input\\b[^>]*name="${name}"[^>]*>`, 'g'))].map(
    ([tag]) => `${/value="([^"]*)"/.exec(tag)?.[1]}${/\schecked\b/.test(tag) ? ' checked' : ''}`,
  )

describe('the staff edition’s page (answer 5)', () => {
  const staff = editionHtml(page, 'staff')

  it('hides the switch and keeps its one side, checked', () => {
    expect(tagWithId(staff, 'video-kind')).toMatch(/\shidden\b/)
    expect(radios(staff, 'video-kind')).toEqual(['staff checked'])
    expect(markup(staff)).not.toContain('videoKind.options.submission')
    expect(markup(staff)).not.toContain('videoKind.options.other')
  })

  it('leaves the rest as the page opens: Internal use only unticked, High quality', () => {
    expect(tagWithId(staff, 'closing-internal')).not.toMatch(/\s(checked|disabled)\b/)
    expect(radios(staff, 'preset')).toEqual(['best checked', 'smaller'])
    expect(staff.replace(/<fieldset[^>]*id="video-kind"[\s\S]*?<\/fieldset>/, '')).toBe(
      page.replace(/<fieldset[^>]*id="video-kind"[\s\S]*?<\/fieldset>/, ''),
    )
  })
})

describe('the student edition’s page (answers 3, 4 and 7)', () => {
  const student = editionHtml(page, 'student')

  it('offers Coursework submission, checked, or Other video, and no Staff video', () => {
    expect(tagWithId(student, 'video-kind')).not.toMatch(/\shidden\b/)
    expect(radios(student, 'video-kind')).toEqual(['submission checked', 'other'])
    expect(markup(student)).not.toContain('videoKind.options.staff')
  })

  it('opens on Cut, Internal use only ticked and locked, and Smaller file', () => {
    expect(markup(student)).toMatch(/<option value="cut"[^>]*\sselected\b/)
    expect(tagWithId(student, 'closing-internal')).toMatch(/\schecked\b/)
    expect(tagWithId(student, 'closing-internal')).toMatch(/\sdisabled\b/)
    expect(radios(student, 'preset')).toEqual(['best', 'smaller checked'])
  })
})

describe('a page whose markers moved', () => {
  it.each(['staff', 'student'] as const)('stops the %s build, naming what it missed', (edition) => {
    const moved = page.replace('id="closing-internal"', 'id="closing-internal-box"')
    const without = page.replace(/value="other"/, 'value="elsewhere"')
    if (edition === 'student') {
      expect(() => editionHtml(moved, edition)).toThrow('closing-internal')
    }
    expect(() => editionHtml(without, edition)).toThrow(/expected one/)
  })

  it('stops a page that holds a marker twice', () => {
    const twice = page.replace(
      'name="preset" value="smaller" autocomplete="off"',
      'name="preset" value="smaller" autocomplete="off" /><input name="preset" value="smaller" autocomplete="off"',
    )
    expect(() => editionHtml(twice, 'student')).toThrow(/found 2/)
  })
})

describe('the other pages Vite serves (codex-8)', () => {
  it.each(['staff', 'student'] as const)('leaves the acceptance harness and the spikes as they are, in the %s edition', (edition) => {
    for (const name of ['acceptance.html', 'spike-cards.html']) {
      const other = readFileSync(new URL(`../../${name}`, import.meta.url), 'utf8')
      expect(editionHtmlFor(other, `/${name}`, edition), name).toBe(other)
    }
    expect(editionHtmlFor(page, APP_PAGE_PATH, edition)).toBe(editionHtml(page, edition))
  })
})
