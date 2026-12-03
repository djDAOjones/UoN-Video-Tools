/**
 * A returned request merged (UVT-4): an answer taken as written, only with
 * its fingerprint current and its placeholders the English's, marked reviewed
 * with the day; a blank left pending; a formula's answer refused; every other
 * row reported; comments reported, never stored; a return merged twice
 * keeping its first day.
 */

import { describe, expect, it } from 'vitest'

import { toCsv } from './csv'
import { answersOf, csvRows, merge, ReturnError, type Answer } from './merge'
import { emptyRegister, fingerprint, problems, refresh, type SourceRow } from './register'

/** A source row with the fixture's defaults: the Finisher, both editions. */
function source(key: string, english: string): SourceRow {
  return { tool: 'finisher', key, english, products: ['finisher-staff', 'finisher-student'], where: '', note: '', drawn: false }
}

const register = refresh(
  emptyRegister(['zh-Hans', 'ms-MY']),
  [source('language.label', 'Language'), source('trim.keeping', 'Keeping {kept} of {duration}'), source('title', 'Title')],
  {},
  '2026-12-01',
).register

/** An answer to `key` against its English now, unless `more` says otherwise. */
function answer(key: string, text: string, more: Partial<Answer> = {}): Answer {
  const row = register.rows.find((each) => each.id === `finisher:${key}`)
  return { line: 2, key: `finisher:${key}`, messages: `finisher:${key}`, fingerprint: row?.fingerprint ?? '', answer: text, comments: '', computed: null, language: 'zh-Hans', ...more }
}

describe('merge', () => {
  it('takes a current answer whose placeholders are the English’s, reviewed on the day, in any order', () => {
    const { register: after, report } = merge(register, 'zh-Hans', [answer('trim.keeping', '保留 {duration} 中的 {kept}'), answer('language.label', '语言')], '2026-12-05')
    expect(report.taken).toEqual(['finisher:trim.keeping', 'finisher:language.label'])
    expect(after.rows[1]?.translations['zh-Hans']).toEqual({
      text: '保留 {duration} 中的 {kept}',
      status: 'reviewed',
      reviewed: '2026-12-05',
      fingerprint: fingerprint('Keeping {kept} of {duration}'),
      english: 'Keeping {kept} of {duration}',
    })
    expect(problems(after)).toEqual([])
  })

  it('refuses an answer to English that changed while out for translation', () => {
    const { report, register: after } = merge(register, 'zh-Hans', [answer('language.label', '语言', { fingerprint: fingerprint('Page language') })], '2026-12-05')
    expect(report.refused).toEqual([{ id: 'finisher:language.label', line: 2, why: 'changed while out for translation', detail: 'the English is now "Language"' }])
    expect(after.rows[0]?.translations).toEqual({})
  })

  it('refuses an answer asked for other messages than the row stands for now: a join’s id given to others', () => {
    const { report } = merge(register, 'zh-Hans', [answer('language.label', '语言', { messages: 'finisher:language.label\nname-graphics:language.label' })], '2026-12-05')
    expect(report.refused).toEqual([
      {
        id: 'finisher:language.label',
        line: 2,
        why: 'joined otherwise while out for translation',
        detail: 'it was asked for finisher:language.label name-graphics:language.label, and stands now for finisher:language.label',
      },
    ])
  })

  it('refuses an answer that is not well-formed text', () => {
    const { report } = merge(register, 'zh-Hans', [answer('title', '标\uD800')], '2026-12-05')
    expect(report.refused[0]).toMatchObject({ why: 'not well-formed text' })
  })

  it('refuses an answer whose placeholders differ, naming both', () => {
    const { report } = merge(register, 'ms-MY', [answer('trim.keeping', 'Menyimpan {kept}', { language: 'ms-MY' })], '2026-12-05')
    expect(report.refused[0]).toMatchObject({ why: 'placeholders differ', detail: 'the answer has {kept}, the English {duration} {kept}' })
  })

  it('leaves a blank answer pending, and reports a key it does not hold, a blank key and a key given twice', () => {
    const { report, register: after } = merge(
      register,
      'zh-Hans',
      [
        answer('title', '  '),
        answer('gone', '走了', { key: 'finisher:gone' }),
        answer('', 'x', { key: '' }),
        answer('language.label', '语言', { line: 5 }),
        answer('language.label', '语种', { line: 6 }),
      ],
      '2026-12-05',
    )
    expect(report.pending).toEqual([{ id: 'finisher:title', line: 2, reviewed: null, changed: null }])
    expect(report.refused.map(({ id, why }) => [id, why])).toEqual([
      ['finisher:gone', 'not in the register'],
      ['', 'not in the register'],
      ['finisher:language.label', 'given twice'],
      ['finisher:language.label', 'given twice'],
    ])
    expect(report.taken).toEqual([])
    expect(after).toEqual(register)
  })

  it('reports each comment by row and line, and never stores one', () => {
    const { report, register: after } = merge(register, 'zh-Hans', [answer('title', '标题', { comments: 'Or 题目?', line: 4 })], '2026-12-05')
    expect(report.comments).toEqual([{ id: 'finisher:title', line: 4, text: 'Or 题目?' }])
    expect(JSON.stringify(after)).not.toContain('题目')
  })

  it('keeps an answer as written, and the first day when a return is merged twice', () => {
    const once = merge(register, 'zh-Hans', [answer('language.label', '语言 ')], '2026-12-05').register
    expect(once.rows[0]?.translations['zh-Hans']?.text).toBe('语言 ')
    const twice = merge(once, 'zh-Hans', [answer('language.label', '语言 ')], '2026-12-09')
    expect(twice.report.already).toEqual([{ id: 'finisher:language.label', line: 2, reviewed: '2026-12-05' }])
    expect(twice.register.rows[0]?.translations['zh-Hans']?.reviewed).toBe('2026-12-05')
  })

  it('says a blank row’s review stands when another return reviewed it since, and asks again only for what still needs it', () => {
    const first = merge(register, 'zh-Hans', [answer('title', '标题')], '2026-12-05').register
    const { report } = merge(first, 'zh-Hans', [answer('title', '', { line: 3 }), answer('language.label', '', { line: 4 })], '2026-12-06')
    expect(report.pending).toEqual([
      { id: 'finisher:title', line: 3, reviewed: '2026-12-05', changed: null },
      { id: 'finisher:language.label', line: 4, reviewed: null, changed: null },
    ])
  })

  it('says a blank row’s English changed while out for translation, naming the English now', () => {
    const { report } = merge(register, 'zh-Hans', [answer('language.label', '', { fingerprint: fingerprint('Lang') })], '2026-12-05')
    expect(report.pending).toEqual([{ id: 'finisher:language.label', line: 2, reviewed: null, changed: 'Language' }])
  })

  it('takes a second answer to a reviewed row, reporting what it replaced', () => {
    const first = merge(register, 'zh-Hans', [answer('title', '标题')], '2026-12-05').register
    const { report, register: after } = merge(first, 'zh-Hans', [answer('title', '题目', { line: 7 })], '2026-12-06')
    expect(report.taken).toEqual([])
    expect(report.replaced).toEqual([{ id: 'finisher:title', line: 7, before: '标题' }])
    expect(after.rows[2]?.translations['zh-Hans']).toMatchObject({ text: '题目', status: 'reviewed', reviewed: '2026-12-06' })
  })

  it('refuses an answer a formula worked out, or an error, even one with no cached text, rather than leave it blank', () => {
    const { report, register: after } = merge(
      register,
      'ms-MY',
      [
        answer('title', 'Tajuk', { computed: { cell: 'your translation', why: 'is a formula' }, line: 3 }),
        answer('language.label', '', { computed: { cell: 'your translation', why: 'is a formula' }, line: 4 }),
      ],
      '2026-12-05',
    )
    expect(report.refused).toEqual([
      { id: 'finisher:title', line: 3, why: 'not typed text', detail: 'the "your translation" cell is a formula: type or paste the text itself, as values' },
      { id: 'finisher:language.label', line: 4, why: 'not typed text', detail: 'the "your translation" cell is a formula: type or paste the text itself, as values' },
    ])
    expect(report.pending).toEqual([])
    expect(after).toEqual(register)
  })

  it('says, refusing a worked-out answer, that its English changed while out for translation, only where the typed cells say which row it is', () => {
    const formula = { cell: 'your translation', why: 'is a formula' }
    const { report } = merge(
      register,
      'zh-Hans',
      [
        answer('language.label', '语言', { computed: formula, fingerprint: fingerprint('Lang') }),
        answer('title', '标题', { computed: { cell: 'fingerprint', why: 'is a formula' }, fingerprint: fingerprint('Heading'), line: 3 }),
        answer('trim.keeping', '保留', { computed: formula, fingerprint: fingerprint('Keeping'), language: 'ms-MY', line: 4 }),
        answer('gone', 'x', { computed: formula, line: 5 }),
        answer('title', '标题', { computed: formula, line: 6 }),
      ],
      '2026-12-05',
    )
    expect(report.refused.map(({ line, detail }) => [line, detail])).toEqual([
      [2, 'the "your translation" cell is a formula: type or paste the text itself, as values; changed while out for translation, the English now "Language"'],
      [3, 'the "fingerprint" cell is a formula: type or paste the text itself, as values'],
      [4, 'the "your translation" cell is a formula: type or paste the text itself, as values'],
      [5, 'the "your translation" cell is a formula: type or paste the text itself, as values'],
      [6, 'the "your translation" cell is a formula: type or paste the text itself, as values'],
    ])
  })

  it('reports nothing of another message’s as a returned row’s own, blank or worked out, when its join was moved to other messages while it was out', () => {
    const graphics = (key: string, english: string): SourceRow => ({ ...source(key, english), tool: 'name-graphics', products: ['name-graphics'] })
    const sources = [source('title', 'Title'), source('finish', 'Finish'), graphics('title', 'Title'), graphics('finish', 'Finish')]
    const before = refresh(emptyRegister(['zh-Hans']), sources, { 'shared:label': ['finisher:title', 'name-graphics:title'] }, '2026-12-01').register
    const moved = refresh(before, sources, { 'shared:label': ['finisher:finish', 'name-graphics:finish'] }, '2026-12-02').register
    const old = { key: 'shared:label', messages: 'finisher:title\nname-graphics:title', fingerprint: fingerprint('Title') }
    const reviewed = merge(moved, 'zh-Hans', [answer('', '完成', { key: 'shared:label', messages: 'finisher:finish\nname-graphics:finish', fingerprint: fingerprint('Finish') })], '2026-12-03')
    expect(reviewed.report.taken).toEqual(['shared:label'])
    const joined = 'it was asked for finisher:title name-graphics:title, and stands now for finisher:finish name-graphics:finish'
    const blank = merge(reviewed.register, 'zh-Hans', [answer('', '', { ...old, line: 3 })], '2026-12-04')
    expect(blank.report.pending).toEqual([])
    expect(blank.report.refused).toEqual([{ id: 'shared:label', line: 3, why: 'joined otherwise while out for translation', detail: joined }])
    const formula = merge(reviewed.register, 'zh-Hans', [answer('', '标题', { ...old, line: 4, computed: { cell: 'your translation', why: 'is a formula' } })], '2026-12-04')
    expect(formula.report.refused).toEqual([
      { id: 'shared:label', line: 4, why: 'not typed text', detail: 'the "your translation" cell is a formula: type or paste the text itself, as values' },
    ])
    expect(formula.register).toEqual(reviewed.register)
  })

  it('refuses an answer for another language: a .csv names its language only in its rows', () => {
    const { report, register: after } = merge(register, 'zh-Hans', [answer('title', 'Tajuk', { language: 'ms-MY', line: 6 }), answer('language.label', '语言', { language: '', line: 7 })], '2026-12-05')
    expect(report.refused).toEqual([
      { id: 'finisher:title', line: 6, why: 'for another language', detail: 'it was asked in ms-MY, not zh-Hans' },
      { id: 'finisher:language.label', line: 7, why: 'for another language', detail: 'it was asked in no language, not zh-Hans' },
    ])
    expect(after).toEqual(register)
  })

  it('marks a draft copied unchanged into the answer reviewed', () => {
    const draft = merge(register, 'ms-MY', [answer('title', 'Tajuk', { language: 'ms-MY' })], '2026-12-05').register
    const machine = {
      ...draft,
      rows: draft.rows.map((row) => (row.id === 'finisher:title' ? { ...row, translations: { 'ms-MY': { ...row.translations['ms-MY']!, reviewed: null, status: 'machine' as const } } } : row)),
    }
    const { report, register: after } = merge(machine, 'ms-MY', [answer('title', 'Tajuk', { language: 'ms-MY' })], '2026-12-06')
    expect(report.taken).toEqual(['finisher:title'])
    expect(after.rows[2]?.translations['ms-MY']).toMatchObject({ status: 'reviewed', reviewed: '2026-12-06' })
  })

  it('refuses a language the register does not translate into, and a day that is not one', () => {
    expect(() => merge(register, 'fr', [], '2026-12-05')).toThrow(ReturnError)
    expect(() => merge(register, 'zh-Hans', [], '2026-02-31')).toThrow(/not a day/)
  })
})

describe('answersOf', () => {
  it('finds each column by its heading, wherever it is, and skips wholly blank rows', () => {
    const rows = [
      ['comments', 'your translation', 'notes', 'key', 'fingerprint', 'messages', 'language'],
      ['nice', '语言', '', ' finisher:language.label ', 'abc', 'finisher:language.label', 'zh-Hans'],
      ['', '', '', '', ''],
      ['', '', 'x'],
    ]
    expect(answersOf(rows)).toEqual([
      { line: 2, key: 'finisher:language.label', language: 'zh-Hans', messages: 'finisher:language.label', fingerprint: 'abc', answer: '语言', comments: 'nice', computed: null },
      { line: 4, key: '', language: '', messages: '', fingerprint: '', answer: '', comments: '', computed: null },
    ])
  })

  it('names an untyped cell the merge reads, ignores one in a column it does not read, and skips a wholly blank row, which has no key to report by', () => {
    const rows = [
      ['key', 'messages', 'fingerprint', 'your translation', 'comments', 'notes', 'language'],
      ['finisher:title', 'finisher:title', 'abc', '', '', '', 'ms-MY'],
      ['finisher:sub', 'finisher:sub', '#REF!', 'x', '', '', 'ms-MY'],
      ['finisher:language.label', 'finisher:language.label', 'abc', 'Bahasa', 'see', 'x', 'ms-MY'],
      ['finisher:trim.keeping', 'finisher:trim.keeping', 'abc', '1', '', '', 'ms-MY'],
      ['', '', '', '', '', '', ''],
    ]
    const answers = answersOf(rows, [
      { row: 2, column: 1, why: 'is a formula' },
      { row: 2, column: 3, why: 'is a formula' },
      { row: 3, column: 3, why: 'is a formula' },
      { row: 3, column: 2, why: 'shows the error #REF!' },
      { row: 4, column: 4, why: 'is a formula' },
      { row: 4, column: 5, why: 'shows the error #N/A' },
      { row: 5, column: 3, why: 'is TRUE or FALSE' },
      { row: 6, column: 3, why: 'is a formula' },
    ])
    expect(answers.map(({ line, computed }) => [line, computed])).toEqual([
      [2, { cell: 'messages', why: 'is a formula' }],
      [3, { cell: 'fingerprint', why: 'shows the error #REF!' }],
      [4, null],
      [5, { cell: 'your translation', why: 'is TRUE or FALSE' }],
    ])
  })

  it('reads a .csv by whichever separator gives a request’s headings: a comma, a semicolon or a tab, quoted ones kept', () => {
    const rows = [
      ['key', 'language', 'messages', 'fingerprint', 'your translation'],
      ['finisher:title', 'ms-MY', 'finisher:title', 'abc', 'Tajuk_utama; atau "Judul", tab\there'],
    ]
    const comma = toCsv(rows)
    expect(csvRows(comma)).toEqual(rows)
    const quote = (cell: string) => (/[;\t"\n]/.test(cell) ? `"${cell.replaceAll('"', '""')}"` : cell)
    expect(csvRows(rows.map((row) => row.map(quote).join(';')).join('\r\n'))).toEqual(rows)
    expect(csvRows(rows.map((row) => row.map(quote).join('\t')).join('\n'))).toEqual(rows)
    const piped = (row: readonly string[]) => row.map((cell) => (/[|"\n]/.test(cell) ? `"${cell.replaceAll('"', '""')}"` : cell)).join('|')
    expect(csvRows(rows.map(piped).join('\n'))).toEqual(rows)
    expect(csvRows(`\uFEFF"key"|${piped(rows[0]!.slice(1))}\n${piped(rows[1]!)}\n`)).toEqual(rows)
    const underscored = (row: readonly string[]) => row.map((cell) => (/[_"\n]/.test(cell) ? `"${cell.replaceAll('"', '""')}"` : cell)).join('_')
    expect(csvRows(rows.map(underscored).join('\r\n'))).toEqual(rows)
    const moved = rows.map((row) => [row[1]!, row[0]!, ...row.slice(2)])
    expect(csvRows(moved.map(piped).join('\n'))).toEqual(moved)
    expect(csvRows('How to fill this request; Bahasa Melayu\n')).toEqual([['How to fill this request; Bahasa Melayu']])
  })

  it('refuses a sheet without the columns a request has', () => {
    expect(() => answersOf([['key', 'answer']])).toThrow(/no column "language", "messages", "fingerprint", "your translation"/)
  })
})
