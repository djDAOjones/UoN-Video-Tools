/**
 * VH-129: each edition's page as it opens, rewritten from `index.html` at
 * build. The real page, both editions; and a page whose markers moved stops
 * the build rather than shipping the staff edition's controls as the
 * student's. `check-build` reads the same in each built bundle.
 */

import { readFileSync } from 'node:fs'

import { describe, expect, it } from 'vitest'

import { enGB } from '../i18n/en-GB'
import { LANGUAGE_TABLES } from '../i18n/index'
import { EDITION_ADDRESSES, EDITION_NAMES } from './edition-build'
import { APP_PAGE_PATH, coversSentence, editionHtml, editionHtmlFor } from './edition-html'
import { FEEDBACK_FORM_URLS, HELP_LINKS, STUDENT_EDITION_URL } from './feedback'
import { STAFF_ONLY_KEYS } from './staff-words'

// The tables the page shows, read from the translation register (VH-247).
const zhHans = LANGUAGE_TABLES['zh-Hans']!
const msMY = LANGUAGE_TABLES['ms-MY']!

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
      student: 'https://xerte.nottingham.ac.uk/play_57300',
    })
    expect(STUDENT_EDITION_URL).toBe(EDITION_ADDRESSES.student)
  })
})

describe('one statement per edition (criterion 9)', () => {
  /** The keys of a statement section's paragraphs, in order, and its painted WAVE sentence. */
  const section = (html: string, from: string, to: string) => {
    const body = markup(html)
    const part = body.slice(
      body.indexOf(`data-i18n="statement.${from}.heading"`),
      body.indexOf(`data-i18n="statement.${to}.heading"`),
    )
    return [...part.matchAll(/<p (?:data-i18n="statement\.[a-z]+\.([a-z]+)"|id="statement-(wave)")/g)].map(
      (match) => match[1] ?? `#${match[2]}`,
    )
  }
  const testing = (html: string) => section(html, 'testing', 'plans')
  const compliance = (html: string) => section(html, 'compliance', 'testing')
  /** The covers paragraph's words as built. */
  const covers = (html: string) =>
    /<p id="statement-covers">([^<]*)<\/p>/.exec(markup(html))?.[1]

  it('gives the staff statement every check its page has had', () => {
    const staff = editionHtml(page, 'staff')
    expect(testing(staff)).toEqual(['#wave', 'automated', 'manual', 'walk'])
    expect(compliance(staff)).toEqual(['text'])
    expect(covers(staff)).toBe(
      'This statement covers UoN Staff Video Finisher, the page you are on. The University publishes it at https://xerte.nottingham.ac.uk/play_56624.',
    )
  })

  it('gives the student statement its own WAVE check and the automated tests, not the staff page’s checks by hand or walk', () => {
    const student = editionHtml(page, 'student')
    // Its own WAVE check of 2026-12-02 (VH-129's close), dated by its painter.
    expect(testing(student)).toEqual(['#wave', 'automated'])
    // The staff statement's compliance wording, chosen on the owner's word to close.
    expect(compliance(student)).toEqual(['text'])
    expect(covers(student)).toBe(
      'This statement covers UoN Student Video Finisher, the page you are on. The University publishes it at https://xerte.nottingham.ac.uk/play_57300.',
    )
    expect(coversSentence('student')).toBe(covers(student))
    expect(student).not.toMatch(/\.pending"/)
  })

  it('names each edition and its own page in its statement, in every table', () => {
    for (const table of [enGB, zhHans, msMY]) {
      for (const edition of ['staff', 'student'] as const) {
        expect(table.statement.covers[edition]).toContain(table.app.title[edition])
        expect(table.statement.covers[edition]).toContain('{site}')
      }
    }
    // The WAVE sentence both pages carry names no staff-only detail (VH-129's close).
    expect(enGB.statement.testing.wave).not.toMatch(/staff|Xerte|October/i)
    // Nor a reviewer in the student statement's last sentence: no person has reviewed it (codex-2).
    for (const table of [enGB, zhHans, msMY]) {
      expect(table.statement.about.updated).not.toContain('Joe Bell')
    }
    // Nor a second tool or staff in the plans (codex-12).
    expect(enGB.statement.plans.optionalItems.join(' ')).not.toMatch(/second|staff/i)
  })

  it('names nothing of the staff edition in the student page', () => {
    const student = editionHtml(page, 'student')
    expect(student).not.toContain(EDITION_NAMES.staff)
    expect(student).not.toContain(EDITION_ADDRESSES.staff)
    expect(student).not.toContain('Creators team')
    expect(student).not.toContain('Staff video')
  })

  it('names nothing of the staff side anywhere in the student page, its comments included', () => {
    expect(editionHtml(page, 'student')).not.toMatch(/staff/i)
  })

  it('holds none of the staff edition’s messages in any table, read as a reader reads them (codex-4)', () => {
    const spaced = (text: string) => text.replace(/\s+/g, ' ')
    const at = (table: object, key: string) =>
      key.split('.').reduce<unknown>((node, step) => (node as Record<string, unknown>)[step], table)
    const words = [enGB, msMY, zhHans].flatMap((table) =>
      STAFF_ONLY_KEYS.map((key) => spaced(String(at(table, key)))),
    )
    const named = (html: string) => words.filter((word) => spaced(html).includes(word))
    expect(words).toHaveLength(3 * STAFF_ONLY_KEYS.length)
    expect(named(editionHtml(page, 'student'))).toEqual([])
    // A label wrapped across lines is still the label.
    const wrapped = page.replace('<body>', () => '<body>\n<p>Video\n      staf</p>')
    expect(named(editionHtml(wrapped, 'student'))).toEqual(['Video staf'])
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
      page.replace('<p id="statement-covers"></p>', '<p id="statement-intro"></p>'),
      page.replace('data-i18n="statement.compliance.text"', 'data-i18n="statement.compliance.later"'),
      page.replace('<p id="statement-wave"></p>', '<p id="statement-check"></p>'),
      page.replace('data-i18n="statement.testing.walk"', 'data-i18n="statement.testing.tour"'),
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
