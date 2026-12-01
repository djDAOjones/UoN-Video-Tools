/**
 * VH-129: each edition's page as it opens, rewritten from `index.html` at
 * build. The real page, both editions; and a page whose markers moved stops
 * the build rather than shipping the staff edition's controls as the
 * student's. `check-build` reads the same in each built bundle.
 */

import { readFileSync } from 'node:fs'

import { describe, expect, it } from 'vitest'

import { enGB } from '../i18n/en-GB'
import { msMY } from '../i18n/ms-MY'
import { zhHans } from '../i18n/zh-Hans'
import { EDITION_ADDRESSES, EDITION_NAMES } from './edition-build'
import { APP_PAGE_PATH, editionHtml, editionHtmlFor } from './edition-html'
import { FEEDBACK_FORM_URLS, HELP_LINKS, STUDENT_EDITION_URL } from './feedback'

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

  it('leaves the controls as the page opens: Internal use only unticked, High quality', () => {
    expect(tagWithId(staff, 'closing-internal')).not.toMatch(/\s(checked|disabled)\b/)
    expect(radios(staff, 'preset')).toEqual(['best checked', 'smaller'])
    const main = (html: string) =>
      /<main[\s\S]*<\/main>/
        .exec(html)![0]
        .replace(/<fieldset[^>]*id="video-kind"[\s\S]*?<\/fieldset>/, '')
        .replace(/<h1[^>]*>[^<]*<\/h1>/, '')
    expect(main(staff)).toBe(main(page))
  })

  it('is named the staff edition, with the Creators team and the student edition in its footer', () => {
    expect(staff).toContain('<title>UoN Staff Video Finisher</title>')
    expect(staff).toContain(
      '<h1 class="page-title" data-i18n="app.title.staff">UoN Staff Video Finisher</h1>',
    )
    expect(staff).not.toContain('UoN Video Finisher</')
    expect(tagWithId(staff, 'contact-creators')).not.toBe('')
    expect(tagWithId(staff, 'contact-self-service')).toBe('')
    expect(tagWithId(staff, 'student-edition-link')).toMatch(/data-i18n="footer\.studentEdition"/)
    expect(markup(staff)).toContain('<h3 data-i18n="footer.groups.students">')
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

  it('is named the student edition, with Self Service its only help and no link to itself', () => {
    expect(student).toContain('<title>UoN Student Video Finisher</title>')
    expect(student).toContain(
      '<h1 class="page-title" data-i18n="app.title.student">UoN Student Video Finisher</h1>',
    )
    expect(student).not.toContain('UoN Video Finisher</')
    expect(tagWithId(student, 'contact-self-service')).not.toBe('')
    expect(tagWithId(student, 'contact-creators')).toBe('')
    expect(tagWithId(student, 'student-edition-link')).toBe('')
    expect(student).not.toContain('footer.groups.students')
    expect(student).not.toContain('footer.contact.creators')
    // The list keeps its one item, and the footer its other routes.
    expect(markup(student)).toMatch(
      /<ul class="footer-help-list">\s*<li>\s*<a [^>]*id="contact-self-service"[^>]*>[^<]*<\/a>\s*<\/li>\s*<\/ul>\s*<h3 data-i18n="footer\.groups\.problem">/,
    )
  })
})

describe('the names, links and forms each edition has (answers 6 and 8, criterion 11)', () => {
  it('names each edition alike in the build and in every table', () => {
    expect(enGB.app.title).toEqual(EDITION_NAMES)
    for (const table of [zhHans, msMY]) {
      expect(Object.keys(table.app.title)).toEqual(['staff', 'student'])
      expect(table.app.title.staff).not.toBe(table.app.title.student)
    }
    expect(enGB.footer.studentEdition).toContain(EDITION_NAMES.student)
  })

  it('gives each edition its own help link, form and Xerte page', () => {
    expect(HELP_LINKS.staff.id).toBe('contact-creators')
    expect(HELP_LINKS.student.id).toBe('contact-self-service')
    expect(FEEDBACK_FORM_URLS).toEqual({
      staff: 'https://forms.cloud.microsoft/e/uET11ijMNh',
      student: 'https://forms.cloud.microsoft/e/hxykLg0f8X',
    })
    expect(EDITION_ADDRESSES).toEqual({
      staff: 'https://xerte.nottingham.ac.uk/play_56624',
      student: 'https://xerte.nottingham.ac.uk/play_57263',
    })
    expect(STUDENT_EDITION_URL).toBe(EDITION_ADDRESSES.student)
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
    // The name, the help links and the link to the student edition too.
    for (const changed of [
      page.replace('<title>UoN Video Finisher</title>', '<title>UoN Video Helper</title>'),
      page.replace('data-i18n="app.title">', 'data-i18n="app.name">'),
      page.replace('id="contact-creators"', 'id="contact-staff"'),
      page.replace('id="contact-self-service"', 'id="contact-students"'),
      page.replace('id="student-edition-link"', 'id="students-link"'),
    ]) {
      expect(() => editionHtml(changed, edition)).toThrow(/expected one/)
    }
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
