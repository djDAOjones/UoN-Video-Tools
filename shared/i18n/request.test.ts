/**
 * A change-only request (UVT-4): one language's new, draft and out-of-date
 * rows and nothing reviewed, each with what a colleague needs, written as a
 * workbook whose sheet is named by the language and protected but for the
 * answer and the comments.
 */

import { describe, expect, it } from 'vitest'

import { emptyRegister, fingerprint, refresh, statusOf, type Register, type Row, type SourceRow, type Translation } from './register'
import { instructions, REQUEST_HEADINGS, requestRows, requestWorkbook } from './request'

/** A source row with the fixture's defaults: the Finisher, both editions, shown, not drawn. */
function source(key: string, english: string, more: Partial<SourceRow> = {}): SourceRow {
  return { tool: 'finisher', key, english, products: ['finisher-staff', 'finisher-student'], where: `where ${key} shows`, note: '', drawn: false, ...more }
}

/** A translation made from `english`, a draft unless `reviewed` is a day. */
function made(text: string, english: string, reviewed: string | null = null): Translation {
  const translation = { text, english, fingerprint: fingerprint(english), reviewed }
  return { ...translation, status: statusOf(translation, fingerprint(english)) }
}

/** The register with these rows' translations set, as merges would leave them. */
function translated(register: Register, translations: Readonly<Record<string, Row['translations']>>): Register {
  return { ...register, rows: register.rows.map((row) => ({ ...row, translations: translations[row.id] ?? row.translations })) }
}

const sources = [
  source('language.label', 'Language'),
  source('app.title.staff', 'UoN Staff Video Finisher', { products: ['finisher-staff'], note: 'A product name.' }),
  source('titleCard.card.title', 'Title', { drawn: true, note: 'Drawn on the card.' }),
  source('trim.keeping', 'Keeping {kept} of {duration}'),
  source('language.label', 'Language', { tool: 'name-graphics', products: ['name-graphics'], where: 'Above the switcher' }),
]
const joins = { 'shared:language.label': ['finisher:language.label', 'name-graphics:language.label'] }
/** The sources as they were when the staff title read "UoN Video Finisher". */
const earlier = sources.map((row) => (row.key === 'app.title.staff' ? { ...row, english: 'UoN Video Finisher' } : row))
const fresh = refresh(emptyRegister(['zh-Hans', 'ms-MY']), earlier, joins, '2026-12-01').register
const before = translated(fresh, {
  'shared:language.label': { 'zh-Hans': made('语言', 'Language', '2026-12-02'), 'ms-MY': made('Bahasa', 'Language') },
  'finisher:app.title.staff': { 'zh-Hans': made('UoN 视频成片工具', 'UoN Video Finisher', '2026-11-01') },
  'finisher:trim.keeping': { 'zh-Hans': made('保留 {duration} 中的 {kept}', 'Keeping {kept} of {duration}') },
})
// The staff title's English changes: a refresh turns its reviewed translation out of date.
const register = refresh(before, sources, joins, '2026-12-03').register

const column = (name: (typeof REQUEST_HEADINGS)[number]) => REQUEST_HEADINGS.indexOf(name)

describe('requestRows', () => {
  const rows = requestRows(register, 'zh-Hans')

  it('heads the sheet with its columns: the key first, then the answer and comments, the messages and fingerprint last', () => {
    expect(rows[0]).toEqual([...REQUEST_HEADINGS])
    expect(REQUEST_HEADINGS[0]).toBe('key')
    expect(REQUEST_HEADINGS.slice(-5)).toEqual(['your translation', 'comments', 'language', 'messages', 'fingerprint'])
  })

  it('asks for the new, the drafted and the out of date, never the reviewed, in the register’s order', () => {
    expect(rows.slice(1).map((row) => [row[0], row[column('why it is asked')]])).toEqual([
      ['finisher:app.title.staff', 'The English changed: please check the translation against it'],
      ['finisher:titleCard.card.title', 'New: no translation yet'],
      ['finisher:trim.keeping', 'A computer’s draft: please check it'],
    ])
  })

  it('carries the fingerprint, the English now and before, and the current translation of a changed row', () => {
    const changed = rows.find((row) => row[0] === 'finisher:app.title.staff')!
    expect(changed[column('fingerprint')]).toBe(fingerprint('UoN Staff Video Finisher'))
    expect(changed[column('English now')]).toBe('UoN Staff Video Finisher')
    expect(changed[column('English before')]).toBe('UoN Video Finisher')
    expect(changed[column('current translation')]).toBe('UoN 视频成片工具')
    expect(changed[column('used in')]).toBe('Video Finisher, staff edition')
    expect(changed[column('messages')]).toBe('finisher:app.title.staff')
    expect(changed[column('your translation')]).toBe('')
    expect(changed[column('comments')]).toBe('')
  })

  it('leaves the English before empty where the English has not changed, and the translation where there is none', () => {
    const draft = rows.find((row) => row[0] === 'finisher:trim.keeping')!
    expect(draft[column('English before')]).toBe('')
    const fresh = rows.find((row) => row[0] === 'finisher:titleCard.card.title')!
    expect(fresh[column('current translation')]).toBe('')
  })

  it('says a drawn row is drawn into what is made', () => {
    const drawn = rows.find((row) => row[0] === 'finisher:titleCard.card.title')!
    expect(drawn[column('notes')]).toBe('Drawn on the card. Drawn into the finished video or graphic itself: a change here changes what is made.')
  })

  it('names each tool’s place and products for a row two tools share', () => {
    const shared = requestRows(register, 'ms-MY').find((row) => row[0] === 'shared:language.label')!
    expect(shared[column('used in')]).toBe('Video Finisher, staff edition; Video Finisher, student edition; Name Graphics')
    expect(shared[column('where it shows')]).toBe('Video Finisher: where language.label shows\nName Graphics: Above the switcher')
    expect(shared[column('messages')]).toBe('finisher:language.label\nname-graphics:language.label')
  })

  it('refuses a language the register does not translate into', () => {
    expect(() => requestRows(register, 'fr')).toThrow(/fr is not one of its languages/)
  })
})

/** Each entry of the house writer's zip by name, stored, read by its central directory. */
function unzip(bytes: Buffer): Map<string, string> {
  const end = bytes.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]))
  const count = bytes.readUInt16LE(end + 10)
  let record = bytes.readUInt32LE(end + 16)
  const found = new Map<string, string>()
  for (let i = 0; i < count; i += 1) {
    const size = bytes.readUInt32LE(record + 20)
    const nameLength = bytes.readUInt16LE(record + 28)
    const name = bytes.toString('utf8', record + 46, record + 46 + nameLength)
    const local = bytes.readUInt32LE(record + 42)
    const start = local + 30 + bytes.readUInt16LE(local + 26) + bytes.readUInt16LE(local + 28)
    const data = bytes.subarray(start, start + size)
    found.set(name, data.toString('utf8'))
    record += 46 + nameLength + bytes.readUInt16LE(record + 30) + bytes.readUInt16LE(record + 32)
  }
  return found
}

describe('requestWorkbook', () => {
  const parts = unzip(requestWorkbook(register, 'zh-Hans'))
  const sheet = parts.get('xl/worksheets/sheet1.xml')!

  it('names its sheet by the language and adds the instructions', () => {
    expect(parts.get('xl/workbook.xml')).toContain('<sheet name="zh-Hans" sheetId="1" r:id="rId1"/><sheet name="Instructions" sheetId="2" r:id="rId2"/>')
    expect(parts.get('xl/worksheets/sheet2.xml')).toContain('How to fill this request: Chinese (Simplified)')
    expect(parts.get('xl/worksheets/sheet2.xml')).toContain('There are 3 rows')
  })

  it('is protected, every cell locked but the answer’s and the comments’', () => {
    expect(sheet).toContain('<sheetProtection sheet="1"')
    const answer = `${String.fromCharCode(65 + column('your translation'))}2`
    const comments = `${String.fromCharCode(65 + column('comments'))}2`
    expect(sheet).toContain(`<c r="${answer}" t="inlineStr" s="3">`)
    expect(sheet).toContain(`<c r="${comments}" t="inlineStr" s="3">`)
    expect(sheet).toContain('<c r="A2" t="inlineStr" s="2">')
    expect(sheet).toContain('<c r="B2" t="inlineStr" s="2">')
    expect(sheet).toContain(`<c r="${answer.slice(0, -1)}1" t="inlineStr" s="1">`)
    expect(parts.get('xl/styles.xml')).toMatch(/<cellXfs count="4">.*<protection locked="0"\/><\/xf><\/cellXfs>/)
  })
})

describe('instructions', () => {
  it('say how to approve a draft unchanged, that a blank row is asked again, and that comments are not stored', () => {
    const text = instructions('Bahasa Malaysia', 2).join('\n')
    expect(text).toContain('copy it into "your translation" unchanged')
    expect(text).toContain('A row left blank stays as it is, and is asked again next time if it still needs your eye.')
    expect(text).toContain('never stored with the translations')
    expect(text).toContain('There are 2 rows')
  })
})
