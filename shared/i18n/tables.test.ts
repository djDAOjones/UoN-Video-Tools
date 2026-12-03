/**
 * The tables the tools read (UVT-4): one per product shown and language, each
 * message under its tool's own key with its text and status, an untranslated
 * one left out, `reviewed` only where every message the product shows is.
 */

import { describe, expect, it } from 'vitest'

import { emptyRegister, refresh, type Register, type SourceRow, type Translation } from './register'
import { isTableName, TABLE_ABOUT, tablesOf, type Table } from './tables'

/** A source row with the fixture's defaults. */
function source(tool: SourceRow['tool'], key: string, english: string, products: SourceRow['products']): SourceRow {
  return { tool, key, english, products, where: '', note: '', drawn: false }
}

const both = ['finisher-staff', 'finisher-student'] as const
const base = refresh(
  emptyRegister(['zh-Hans', 'ms-MY']),
  [
    source('finisher', 'language.label', 'Language', both),
    source('finisher', 'app.title.staff', 'UoN Staff Video Finisher', ['finisher-staff']),
    source('finisher', '__proto__', 'Odd', both),
    source('name-graphics', 'language.label', 'Language', ['name-graphics']),
  ],
  { 'shared:language.label': ['finisher:language.label', 'name-graphics:language.label'] },
  '2026-12-01',
).register

/** `register` with `tag`'s translation of row `id` set to `text`, of the status given. */
function translated(register: Register, id: string, tag: string, text: string, status: Translation['status']): Register {
  return {
    ...register,
    rows: register.rows.map((row) =>
      row.id === id
        ? { ...row, translations: { ...row.translations, [tag]: { text, status, reviewed: status === 'reviewed' ? '2026-12-02' : null, fingerprint: row.fingerprint, english: row.english } } }
        : row,
    ),
  }
}

const read = (register: Register): Record<string, Table> => Object.fromEntries(tablesOf(register).map(({ name, text }) => [name, JSON.parse(text) as Table]))

describe('tablesOf', () => {
  it('writes one table per product shown and language, a joined row under each tool’s own key, the staff edition’s words only in its own', () => {
    let register = translated(base, 'shared:language.label', 'zh-Hans', '语言', 'reviewed')
    register = translated(register, 'finisher:app.title.staff', 'zh-Hans', 'UoN 教职员工视频成片工具', 'machine')
    register = translated(register, 'finisher:__proto__', 'zh-Hans', '奇', 'outdated')
    const tables = read(register)
    expect(Object.keys(tables)).toEqual([
      'finisher-staff.zh-Hans.json',
      'finisher-staff.ms-MY.json',
      'finisher-student.zh-Hans.json',
      'finisher-student.ms-MY.json',
      'name-graphics.zh-Hans.json',
      'name-graphics.ms-MY.json',
    ])
    expect(tables['finisher-staff.zh-Hans.json']).toEqual({
      about: TABLE_ABOUT,
      product: 'finisher-staff',
      language: 'zh-Hans',
      reviewed: false,
      messages: {
        'language.label': { text: '语言', status: 'reviewed' },
        'app.title.staff': { text: 'UoN 教职员工视频成片工具', status: 'machine' },
        ['__proto__']: { text: '奇', status: 'outdated' },
      },
    })
    expect(Object.keys(tables['finisher-student.zh-Hans.json']?.messages ?? {})).toEqual(['language.label', '__proto__'])
    expect(tables['name-graphics.zh-Hans.json']).toMatchObject({ reviewed: true, messages: { 'language.label': { text: '语言', status: 'reviewed' } } })
    expect(tables['finisher-staff.ms-MY.json']).toMatchObject({ reviewed: false, messages: {} })
  })

  it('says a table is reviewed only when every message its product shows is, whatever another product’s are', () => {
    let register = translated(base, 'shared:language.label', 'ms-MY', 'Bahasa', 'reviewed')
    register = translated(register, 'finisher:__proto__', 'ms-MY', 'Ganjil', 'reviewed')
    expect(read(register)['finisher-student.ms-MY.json']?.reviewed).toBe(true)
    expect(read(register)['finisher-staff.ms-MY.json']?.reviewed).toBe(false)
    expect(read(translated(register, 'finisher:__proto__', 'ms-MY', 'Ganjil', 'outdated'))['finisher-student.ms-MY.json']?.reviewed).toBe(false)
  })

  it('writes no table for a product no row is shown in, and each as two-space JSON with a final newline', () => {
    const finisherOnly = { ...base, rows: base.rows.filter((row) => row.uses.every((use) => use.tool === 'finisher')) }
    const files = tablesOf(finisherOnly)
    expect(files.map(({ name }) => name).filter((name) => name.startsWith('name-graphics'))).toEqual([])
    expect(files[0]?.text).toMatch(/^\{\n {2}"about": .*\n\}\n$/s)
  })
})

describe('isTableName', () => {
  it('takes a product the register knows and a language tag it reads, in any case, and nothing else', () => {
    for (const name of ['finisher-staff.zh-Hans.json', 'name-graphics.ms-MY.json', 'Finisher-Student.zh-hans.json', 'name-graphics.fr.json']) expect(isTableName(name), name).toBe(true)
    for (const name of ['.DS_Store', 'register.backup.json', 'finisher.zh-Hans.json', 'finisher-staff.zh-Hans.json.tmp', 'notes.txt', 'name-graphics.ms-12.json', 'name-graphics..json'])
      expect(isTableName(name), name).toBe(false)
  })
})
