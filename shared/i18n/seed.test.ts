/**
 * The register seeded from a tool's shipped table (UVT-4): each draft a
 * machine translation beside the English it was made from, out of date where
 * that English has changed since; a row already translated kept; a source out
 * of step with the register refused, nothing changed.
 */

import { describe, expect, it } from 'vitest'

import { emptyRegister, fingerprint, problems, refresh, type Register, type SourceRow } from './register'
import { draft, seed } from './seed'

/** A source row with the fixture's defaults. */
function source(tool: SourceRow['tool'], key: string, english: string): SourceRow {
  const products: SourceRow['products'] = tool === 'finisher' ? ['finisher-staff', 'finisher-student'] : ['name-graphics']
  return { tool, key, english, products, where: '', note: '', drawn: false }
}

const register = refresh(
  emptyRegister(['zh-Hans', 'ms-MY']),
  [source('finisher', 'language.label', 'Page language'), source('finisher', 'title', 'Title'), source('name-graphics', 'form.name', 'Name')],
  {},
  '2026-12-01',
).register

const texts = new Map([
  ['language.label', '页面语言'],
  ['title', '标题'],
])
const madeFrom = new Map([
  ['language.label', 'Language'],
  ['title', 'Title'],
])

describe('seed', () => {
  it('gives each of the tool’s rows its draft as a machine translation, out of date where the English changed since, and leaves other tools’ rows alone', () => {
    const { register: after, report } = seed(register, { tool: 'finisher', tag: 'zh-Hans', texts, madeFrom })
    expect(after.rows[0]?.translations['zh-Hans']).toEqual({ text: '页面语言', status: 'outdated', reviewed: null, fingerprint: fingerprint('Language'), english: 'Language' })
    expect(after.rows[1]?.translations['zh-Hans']).toEqual({ text: '标题', status: 'machine', reviewed: null, fingerprint: fingerprint('Title'), english: 'Title' })
    expect(after.rows[2]).toEqual(register.rows[2])
    expect(report).toEqual({ seeded: ['finisher:language.label', 'finisher:title'], outdated: ['finisher:language.label'], kept: [] })
    expect(problems(after)).toEqual([])
  })

  it('keeps a row already translated, so seeding twice changes nothing', () => {
    const once = seed(register, { tool: 'finisher', tag: 'zh-Hans', texts, madeFrom }).register
    const twice = seed(once, { tool: 'finisher', tag: 'zh-Hans', texts: new Map([...texts].map(([key]) => [key, '另一个'])), madeFrom })
    expect(twice.register).toEqual(once)
    expect(twice.report).toEqual({ seeded: [], outdated: [], kept: ['finisher:language.label', 'finisher:title'] })
  })

  it('refuses a source out of step with the register, changing nothing', () => {
    const drafts = { tool: 'finisher', tag: 'zh-Hans', texts, madeFrom } as const
    expect(() => seed(register, { ...drafts, tag: 'fr' })).toThrow(/does not translate into fr/)
    expect(() => seed(register, { ...drafts, texts: new Map([['title', '标题']]) })).toThrow(/no draft for finisher:language.label/)
    expect(() => seed(register, { ...drafts, madeFrom: new Map([['title', 'Title']]) })).toThrow(/no English its draft of finisher:language.label was made from/)
    expect(() => seed(register, { ...drafts, texts: new Map([...texts, ['title', ' ']]) })).toThrow(/draft of finisher:title is blank/)
    expect(() => seed(register, { ...drafts, texts: new Map([...texts, ['title', '\uD800']]) })).toThrow(/half of a character/)
    expect(() => seed(register, { ...drafts, texts: new Map([...texts, ['gone', 'x']]) })).toThrow(/finisher:gone, which the register has no row for/)
  })
})

describe('draft (UVT-20)', () => {
  it('gives a draft only to the rows it names, unreviewed, and leaves every other row as it was', () => {
    const { register: after, report } = draft(register, {
      tool: 'finisher',
      tag: 'zh-Hans',
      texts: new Map([['title', '标题']]),
      madeFrom: new Map([['title', 'Title']]),
    })
    expect(after.rows[1]?.translations['zh-Hans']).toEqual({ text: '标题', status: 'machine', reviewed: null, fingerprint: fingerprint('Title'), english: 'Title' })
    expect(after.rows[0]).toEqual(register.rows[0])
    expect(after.rows[2]).toEqual(register.rows[2])
    expect(report).toEqual({ seeded: ['finisher:title'], outdated: [], kept: [] })
    expect(problems(after)).toEqual([])
  })

  it('keeps a row already translated, a reviewed one included', () => {
    const once = seed(register, { tool: 'finisher', tag: 'zh-Hans', texts, madeFrom }).register
    const again = draft(once, { tool: 'finisher', tag: 'zh-Hans', texts: new Map([['title', '另一个']]), madeFrom })
    expect(again.register).toEqual(once)
    expect(again.report).toEqual({ seeded: [], outdated: [], kept: ['finisher:title'] })
  })

  describe('a row whose English has changed since (UVT-46)', () => {
    const now = 'Title of the video'
    /** The register with the title's draft made from "Title", reviewed or not, and its English changed since. */
    const changed = (reviewed: string | null): Register => {
      const once = seed(register, { tool: 'finisher', tag: 'zh-Hans', texts, madeFrom }).register
      return {
        ...once,
        rows: once.rows.map((row) => {
          const old = row.translations['zh-Hans']
          if (row.id !== 'finisher:title' || !old) return row
          return { ...row, english: now, fingerprint: fingerprint(now), translations: { ...row.translations, 'zh-Hans': { ...old, reviewed, status: 'outdated' } } }
        }),
      }
    }
    const redraft = (from: string) => ({ tool: 'finisher', tag: 'zh-Hans', texts: new Map([['title', '视频标题']]), madeFrom: new Map([['title', from]]) }) as const

    it('takes a new draft made from the English now, unreviewed, in place of the old, and changes no other row', () => {
      const before = changed(null)
      const { register: after, report } = draft(before, redraft(now))
      expect(after.rows.find((row) => row.id === 'finisher:title')?.translations['zh-Hans']).toEqual({ text: '视频标题', status: 'machine', reviewed: null, fingerprint: fingerprint(now), english: now })
      expect(after.rows.filter((row) => row.id !== 'finisher:title')).toEqual(before.rows.filter((row) => row.id !== 'finisher:title'))
      expect(report).toEqual({ seeded: ['finisher:title'], outdated: [], kept: [] })
      expect(problems(after)).toEqual([])
    })

    it('keeps what a colleague reviewed, though its English has changed', () => {
      const before = changed('2026-12-10')
      const { register: after, report } = draft(before, redraft(now))
      expect(after).toEqual(before)
      expect(report.kept).toEqual(['finisher:title'])
    })

    it('keeps the old draft where the new one was not made from the English now', () => {
      const before = changed(null)
      expect(draft(before, redraft('Title')).register).toEqual(before)
    })

    it('is not touched by a seed', () => {
      const before = changed(null)
      expect(seed(before, { tool: 'finisher', tag: 'zh-Hans', texts, madeFrom: new Map([...madeFrom, ['title', now]]) }).register).toEqual(before)
    })
  })

  it('refuses drafts out of step with the register, changing nothing', () => {
    const drafts = { tool: 'finisher', tag: 'zh-Hans', texts: new Map([['title', '标题']]), madeFrom } as const
    expect(() => draft(register, { ...drafts, tag: 'fr' })).toThrow(/draft: the register does not translate into fr/)
    expect(() => draft(register, { ...drafts, madeFrom: new Map() })).toThrow(/no English its draft of finisher:title was made from/)
    expect(() => draft(register, { ...drafts, madeFrom: new Map([['title', ' ']]) })).toThrow(/the English zh-Hans's draft of finisher:title was made from is blank/)
    expect(() => draft(register, { ...drafts, texts: new Map([['title', ' ']]) })).toThrow(/draft of finisher:title is blank/)
    expect(() => draft(register, { ...drafts, texts: new Map([['title', '\uD800']]) })).toThrow(/half of a character/)
    expect(() => draft(register, { ...drafts, texts: new Map([['gone', 'x']]) })).toThrow(/finisher:gone, which the register has no row for/)
  })
})
