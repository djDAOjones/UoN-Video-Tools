/**
 * The translation register (UVT-4) on a two-tool fixture: built from every
 * tool's rows, a changed English turning each translation out of date with
 * its text kept, a rerun changing nothing, two tools sharing a row only by a
 * join, a file read back and judged, and the rows a request takes.
 */

import { describe, expect, it } from 'vitest'

import {
  day,
  emptyRegister,
  fingerprint,
  isDay,
  needs,
  problems,
  refresh,
  statusOf,
  type Joins,
  type Register,
  type Row,
  type SourceRow,
  type Translation,
} from './register'

const LANGUAGES = ['zh-Hans', 'ms-MY']

/** A source row with the fixture's defaults: the Finisher, both editions, shown, not drawn. */
function source(key: string, english: string, more: Partial<SourceRow> = {}): SourceRow {
  return {
    tool: 'finisher',
    key,
    english,
    products: ['finisher-staff', 'finisher-student'],
    where: `where ${key} shows`,
    note: '',
    drawn: false,
    ...more,
  }
}

const finisher = [
  source('language.label', 'Language'),
  source('app.title.staff', 'UoN Staff Video Finisher', { products: ['finisher-staff'] }),
  source('titleCard.card.title', 'Title', { drawn: true, note: 'Drawn on the card.' }),
]
const nameGraphics = [
  source('language.label', 'Language', { tool: 'name-graphics', products: ['name-graphics'] }),
  source('form.name', 'Name', { tool: 'name-graphics', products: ['name-graphics'] }),
]

/** A translation made from `english`, a draft unless `reviewed` is a day. */
function made(text: string, english: string, reviewed: string | null = null): Translation {
  const translation = { text, english, fingerprint: fingerprint(english), reviewed }
  return { ...translation, status: statusOf(translation, fingerprint(english)) }
}

/** The register with one row's translations replaced, as a merge would leave it. */
function translated(register: Register, id: string, translations: Row['translations']): Register {
  return { ...register, rows: register.rows.map((row) => (row.id === id ? { ...row, translations } : row)) }
}

const row = (register: Register, id: string): Row => {
  const found = register.rows.find((each) => each.id === id)
  if (!found) throw new Error(`no row ${id}`)
  return found
}

describe('fingerprint', () => {
  it('is the whole SHA-256 of the exact UTF-8, in hex', () => {
    expect(fingerprint('Language')).toBe('a4fe65264ef7dbb38d104b1e81eb3350f3142f3d16f32bdec39b1d9b42c1b8d1')
    expect(fingerprint('Language:')).toBe('8c16819a2bd49b959b95fa8e597066ab26d11d2860f661b9c175ffd8f733dcff')
    expect(fingerprint('语言')).toBe('9f6fee1aba17a56586bf16a77b07b1a76d8c4e867430c6ee6abfa3128b55fa98')
  })
})

describe('day', () => {
  it('writes the UTC day', () => {
    expect(day(new Date('2026-12-03T23:30:00-05:00'))).toBe('2026-12-04')
  })

  it('knows a day of the calendar from one that only looks like it', () => {
    expect(isDay('2024-02-29')).toBe(true)
    expect(isDay('2026-02-29')).toBe(false)
    expect(isDay('2026-02-31')).toBe(false)
    expect(isDay('2026-13-01')).toBe(false)
    expect(isDay('3 December')).toBe(false)
    expect(isDay(20261203)).toBe(false)
  })
})

describe('refresh', () => {
  const first = refresh(emptyRegister(LANGUAGES), [...finisher, ...nameGraphics], {}, '2026-12-03')

  it('makes one row per message, keyed by its tool, in the order the tools give them', () => {
    expect(first.register.rows.map(({ id }) => id)).toEqual([
      'finisher:language.label',
      'finisher:app.title.staff',
      'finisher:titleCard.card.title',
      'name-graphics:language.label',
      'name-graphics:form.name',
    ])
    expect(first.report).toEqual({ added: first.register.rows.map(({ id }) => id), carried: [], changed: [], dropped: [] })
  })

  it('holds each row’s English once with its fingerprint and day, its use, and no translation yet', () => {
    expect(row(first.register, 'finisher:titleCard.card.title')).toEqual({
      id: 'finisher:titleCard.card.title',
      uses: [
        {
          tool: 'finisher',
          key: 'titleCard.card.title',
          products: ['finisher-staff', 'finisher-student'],
          where: 'where titleCard.card.title shows',
          note: 'Drawn on the card.',
          drawn: true,
        },
      ],
      english: 'Title',
      fingerprint: fingerprint('Title'),
      changed: '2026-12-03',
      translations: {},
    })
  })

  it('changes nothing on a rerun of the same sources, whatever the day', () => {
    const again = refresh(first.register, [...finisher, ...nameGraphics], {}, '2026-12-09')
    expect(again.register).toEqual(first.register)
    expect(again.report).toEqual({ added: [], carried: [], changed: [], dropped: [] })
  })

  it('gives a changed English a new fingerprint and day, and turns each translation out of date, its text kept', () => {
    const before = translated(first.register, 'finisher:language.label', {
      'zh-Hans': made('语言', 'Language', '2026-12-01'),
      'ms-MY': made('Bahasa', 'Language'),
    })
    const sources = [source('language.label', 'Page language'), ...finisher.slice(1), ...nameGraphics]
    const after = refresh(before, sources, {}, '2026-12-05')
    const changed = row(after.register, 'finisher:language.label')
    expect(after.report.changed).toEqual(['finisher:language.label'])
    expect(changed.english).toBe('Page language')
    expect(changed.fingerprint).toBe(fingerprint('Page language'))
    expect(changed.changed).toBe('2026-12-05')
    expect(changed.translations).toEqual({
      'zh-Hans': { ...made('语言', 'Language', '2026-12-01'), status: 'outdated' },
      'ms-MY': { ...made('Bahasa', 'Language'), status: 'outdated' },
    })
    expect(problems(after.register)).toEqual([])
  })

  it('gives a translation its own status back when the English returns to what it was made from', () => {
    const before = translated(first.register, 'finisher:language.label', {
      'zh-Hans': made('语言', 'Language', '2026-12-01'),
      'ms-MY': made('Bahasa', 'Language'),
    })
    const away = refresh(before, [source('language.label', 'Page language'), ...finisher.slice(1)], {}, '2026-12-05')
    const back = refresh(away.register, finisher, {}, '2026-12-06')
    const translations = row(back.register, 'finisher:language.label').translations
    expect(translations['zh-Hans']?.status).toBe('reviewed')
    expect(translations['ms-MY']?.status).toBe('machine')
    expect(row(back.register, 'finisher:language.label').changed).toBe('2026-12-06')
  })

  it('takes a new place, note, product or drawn mark without touching the translations', () => {
    const before = translated(first.register, 'finisher:language.label', { 'zh-Hans': made('语言', 'Language') })
    const moved = source('language.label', 'Language', {
      where: 'somewhere else',
      note: 'A new note.',
      products: ['finisher-staff'],
      drawn: true,
    })
    const after = refresh(before, [moved, ...finisher.slice(1), ...nameGraphics], {}, '2026-12-05')
    const kept = row(after.register, 'finisher:language.label')
    expect(kept.uses[0]).toEqual({ tool: 'finisher', key: 'language.label', products: ['finisher-staff'], where: 'somewhere else', note: 'A new note.', drawn: true })
    expect(kept.changed).toBe('2026-12-03')
    expect(kept.translations).toEqual({ 'zh-Hans': made('语言', 'Language') })
    expect(after.report).toEqual({ added: [], carried: [], changed: [], dropped: [] })
  })

  it('drops a row no tool gives any more, and says so', () => {
    const after = refresh(first.register, [...finisher, nameGraphics[0]!], {}, '2026-12-05')
    expect(after.report.dropped).toEqual(['name-graphics:form.name'])
    expect(after.register.rows.map(({ id }) => id)).not.toContain('name-graphics:form.name')
  })

  it('refuses a day that is not one of the calendar’s, and a key given twice', () => {
    expect(() => refresh(first.register, finisher, {}, '3 December')).toThrow(/"3 December" is not a day/)
    expect(() => refresh(first.register, finisher, {}, '2026-02-31')).toThrow(/"2026-02-31" is not a day/)
    expect(() => refresh(first.register, [...finisher, finisher[0]!], {}, '2026-12-05')).toThrow(/finisher:language.label is given twice/)
  })

  it('refuses a product not exactly one of the tool’s own, none, or one twice', () => {
    const one = (more: object): SourceRow[] => [{ ...source('x', 'X'), ...more }]
    expect(() => refresh(first.register, one({ tool: 'name-graphics', products: ['finisher-staff'] }), {}, '2026-12-05')).toThrow(
      /name-graphics:x names "finisher-staff", not one of name-graphics's products, name-graphics/,
    )
    expect(() => refresh(first.register, one({ products: ['finisher-typo'] }), {}, '2026-12-05')).toThrow(
      /finisher:x names "finisher-typo", not one of finisher's products, finisher-staff, finisher-student/,
    )
    expect(() => refresh(first.register, one({ products: [] }), {}, '2026-12-05')).toThrow(/finisher:x names no product/)
    expect(() => refresh(first.register, one({ products: ['finisher-staff', 'finisher-staff'] }), {}, '2026-12-05')).toThrow(/finisher:x names a product twice/)
  })

  it('refuses a source row a JavaScript caller got wrong: an unknown tool, a bad key, English or fields not text', () => {
    const one = (more: object): SourceRow[] => [{ ...source('x', 'X'), ...more }]
    expect(() => refresh(first.register, one({ tool: 'lobby' }), {}, '2026-12-05')).toThrow(/lobby:x names the tool "lobby", not one of finisher, name-graphics/)
    expect(() => refresh(first.register, one({ key: 'a key' }), {}, '2026-12-05')).toThrow(/has the key "a key", not one without spaces or colons/)
    expect(() => refresh(first.register, one({ key: 'a:b' }), {}, '2026-12-05')).toThrow(/has the key "a:b"/)
    expect(() => refresh(first.register, one({ english: null }), {}, '2026-12-05')).toThrow(/finisher:x has English that is not text/)
    expect(() => refresh(first.register, one({ note: undefined }), {}, '2026-12-05')).toThrow(/finisher:x has a place or a note that is not text/)
    expect(() => refresh(first.register, one({ drawn: 'yes' }), {}, '2026-12-05')).toThrow(/finisher:x has a drawn mark that is not true or false/)
    expect(() => refresh(first.register, [null as unknown as SourceRow], {}, '2026-12-05')).toThrow(/source row 1 is not an object/)
    expect(() => refresh(first.register, {} as unknown as SourceRow[], {}, '2026-12-05')).toThrow(/the sources are not a list/)
  })

  it('refuses text that is not well-formed UTF-16 in a key, the English, a place or a note, and takes a surrogate pair', () => {
    const one = (more: object): SourceRow[] => [{ ...source('x', 'X'), ...more }]
    expect(() => refresh(first.register, one({ english: 'Lang\uD800uage' }), {}, '2026-12-05')).toThrow(/finisher:x has English that is not well-formed UTF-16/)
    expect(() => refresh(first.register, one({ key: 'x\uDC00' }), {}, '2026-12-05')).toThrow(/has the key .* not one without spaces or colons, well formed/)
    expect(() => refresh(first.register, one({ note: '\uD800' }), {}, '2026-12-05')).toThrow(/a place or a note that is not well-formed UTF-16/)
    expect(() => refresh(first.register, one({ english: 'Smile 😀' }), {}, '2026-12-05')).not.toThrow()
  })

  it('refuses to refresh a register that is unsound, rather than carry its faults on', () => {
    const broken = { ...first.register, version: 2 } as unknown as Register
    expect(() => refresh(broken, finisher, {}, '2026-12-05')).toThrow(/the register is unsound: the version is 2, not 1/)
  })

  it('writes a register it finds sound', () => {
    expect(problems(first.register)).toEqual([])
  })
})

describe('a row two tools share', () => {
  const joins: Joins = { 'shared:language.label': ['finisher:language.label', 'name-graphics:language.label'] }
  const joined = refresh(emptyRegister(LANGUAGES), [...finisher, ...nameGraphics], joins, '2026-12-03')

  it('is one row, named by its join, where its first message falls, holding each tool’s use', () => {
    expect(joined.register.rows.map(({ id }) => id)).toEqual([
      'shared:language.label',
      'finisher:app.title.staff',
      'finisher:titleCard.card.title',
      'name-graphics:form.name',
    ])
    expect(row(joined.register, 'shared:language.label').uses.map(({ tool, key }) => `${tool}:${key}`)).toEqual([
      'finisher:language.label',
      'name-graphics:language.label',
    ])
    expect(problems(joined.register)).toEqual([])
  })

  it('exists only by a join: the same key and English in two tools are two rows without one', () => {
    const apart = refresh(emptyRegister(LANGUAGES), [...finisher, ...nameGraphics], {}, '2026-12-03')
    expect(apart.register.rows.filter(({ english }) => english === 'Language')).toHaveLength(2)
  })

  it('refuses joined messages whose English differs, naming both', () => {
    const differs = [source('language.label', 'Language:'), ...nameGraphics]
    expect(() => refresh(emptyRegister(LANGUAGES), differs, joins, '2026-12-03')).toThrow(
      /shared:language.label holds two Englishes: finisher:language.label and name-graphics:language.label/,
    )
  })

  it('refuses a join that is misnamed, joins one message, names one twice or names a message no tool gives', () => {
    const empty = emptyRegister(LANGUAGES)
    const all = [...finisher, ...nameGraphics]
    const both = ['finisher:language.label', 'name-graphics:language.label']
    expect(() => refresh(empty, all, { language: both }, '2026-12-03')).toThrow(/"language" is not named shared:<name>/)
    expect(() => refresh(empty, all, { 'shared:': both }, '2026-12-03')).toThrow(/"shared:" is not named shared:<name>/)
    expect(() => refresh(empty, all, { 'shared: ': both }, '2026-12-03')).toThrow(/"shared: " is not named shared:<name>/)
    expect(() => refresh(empty, all, { 'shared:x': 'finisher:language.label' } as unknown as Joins, '2026-12-03')).toThrow(/shared:x is not a list of ids/)
    expect(() => refresh(empty, all, [] as unknown as Joins, '2026-12-03')).toThrow(/the joins are not an object/)
    expect(() => refresh(empty, all, new Map(Object.entries(joins)) as unknown as Joins, '2026-12-03')).toThrow(/the joins are not an object/)
    expect(() => refresh(empty, all, { 'shared:x': ['finisher:language.label', 'lobby:language.label'] }, '2026-12-03')).toThrow(
      /names "lobby:language.label", not <tool>:<key>/,
    )
    expect(() => refresh(empty, all, { 'shared:x': ['finisher:language.label'] }, '2026-12-03')).toThrow(/fewer than two/)
    expect(() =>
      refresh(
        empty,
        all,
        { 'shared:a': ['finisher:language.label', 'name-graphics:language.label'], 'shared:b': ['finisher:language.label', 'name-graphics:form.name'] },
        '2026-12-03',
      ),
    ).toThrow(/in two joins/)
    expect(() => refresh(empty, finisher, joins, '2026-12-03')).toThrow(/names name-graphics:language.label, which no tool gives/)
  })

  it('refuses a join of two messages of one tool, even with the same English: a join is between tools', () => {
    const twins = [...finisher, source('settings.language', 'Language')]
    expect(() => refresh(emptyRegister(LANGUAGES), twins, { 'shared:language': ['finisher:language.label', 'finisher:settings.language'] }, '2026-12-03')).toThrow(
      /shared:language joins two of finisher's messages; a join is between tools/,
    )
  })
})

describe('a join made or undone', () => {
  const all = [...finisher, ...nameGraphics]
  const joins: Joins = { 'shared:language.label': ['finisher:language.label', 'name-graphics:language.label'] }
  const apart = refresh(emptyRegister(LANGUAGES), all, {}, '2026-12-01').register

  it('carries a reviewed translation and its day into the joined row, the rows it replaces not dropped', () => {
    const reviewed = translated(apart, 'finisher:language.label', { 'zh-Hans': made('语言', 'Language', '2026-12-02') })
    const after = refresh(reviewed, all, joins, '2026-12-05')
    const joined = row(after.register, 'shared:language.label')
    expect(joined.translations).toEqual({ 'zh-Hans': made('语言', 'Language', '2026-12-02') })
    expect(joined.changed).toBe('2026-12-01')
    expect(after.report).toEqual({ added: [], carried: ['shared:language.label'], changed: [], dropped: [] })
    expect(problems(after.register)).toEqual([])
  })

  it('takes, of two translations alike in words and English, the one reviewed latest', () => {
    const both = translated(
      translated(apart, 'finisher:language.label', { 'zh-Hans': made('语言', 'Language'), 'ms-MY': made('Bahasa', 'Language', '2026-11-01') }),
      'name-graphics:language.label',
      { 'zh-Hans': made('语言', 'Language', '2026-12-02'), 'ms-MY': made('Bahasa', 'Language', '2026-10-01') },
    )
    const joined = row(refresh(both, all, joins, '2026-12-05').register, 'shared:language.label')
    expect(joined.translations).toEqual({ 'zh-Hans': made('语言', 'Language', '2026-12-02'), 'ms-MY': made('Bahasa', 'Language', '2026-11-01') })
  })

  it('stops, writing nothing, before a join would discard one of two translations that differ', () => {
    const differ = translated(
      translated(apart, 'finisher:language.label', { 'zh-Hans': made('语言', 'Language', '2026-12-02') }),
      'name-graphics:language.label',
      { 'zh-Hans': made('语种', 'Language', '2026-12-02') },
    )
    expect(() => refresh(differ, all, joins, '2026-12-05')).toThrow(
      /shared:language.label takes the place of finisher:language.label and name-graphics:language.label, whose zh-Hans translations differ/,
    )
  })

  it('gives each tool’s row the joined row’s translations when the join is undone', () => {
    const joined = translated(refresh(apart, all, joins, '2026-12-03').register, 'shared:language.label', {
      'zh-Hans': made('语言', 'Language', '2026-12-02'),
    })
    const after = refresh(joined, all, {}, '2026-12-05')
    expect(row(after.register, 'finisher:language.label').translations).toEqual({ 'zh-Hans': made('语言', 'Language', '2026-12-02') })
    expect(row(after.register, 'name-graphics:language.label').translations).toEqual({ 'zh-Hans': made('语言', 'Language', '2026-12-02') })
    expect(after.report).toEqual({ added: [], carried: ['finisher:language.label', 'name-graphics:language.label'], changed: [], dropped: [] })
    expect(problems(after.register)).toEqual([])
  })

  it('makes a new row of a join’s id given to other messages, alike in English but not in meaning, the old row dropped', () => {
    const actions = [source('open.action', 'Open'), source('open.action', 'Open', { tool: 'name-graphics', products: ['name-graphics'] })]
    const states = [source('open.state', 'Open'), source('open.state', 'Open', { tool: 'name-graphics', products: ['name-graphics'] })]
    const before = translated(
      refresh(emptyRegister(LANGUAGES), actions, { 'shared:open': ['finisher:open.action', 'name-graphics:open.action'] }, '2026-12-01').register,
      'shared:open',
      { 'zh-Hans': made('打开', 'Open', '2026-12-02') },
    )
    const after = refresh(before, states, { 'shared:open': ['finisher:open.state', 'name-graphics:open.state'] }, '2026-12-05')
    expect(row(after.register, 'shared:open').translations).toEqual({})
    expect(row(after.register, 'shared:open').changed).toBe('2026-12-05')
    expect(after.report).toEqual({ added: ['shared:open'], carried: [], changed: [], dropped: ['shared:open'] })
    expect(needs(after.register, 'zh-Hans').map(({ row: { id }, need }) => [id, need])).toEqual([['shared:open', 'new']])
  })

  it('turns a carried translation out of date, with today’s day, where the English changes as the join is made', () => {
    const reviewed = translated(apart, 'finisher:language.label', { 'zh-Hans': made('语言', 'Language', '2026-12-02') })
    const changed = [source('language.label', 'Page language'), ...finisher.slice(1), source('language.label', 'Page language', { tool: 'name-graphics', products: ['name-graphics'] }), nameGraphics[1]!]
    const after = refresh(reviewed, changed, joins, '2026-12-05')
    const joined = row(after.register, 'shared:language.label')
    expect(joined.translations['zh-Hans']?.status).toBe('outdated')
    expect(joined.changed).toBe('2026-12-05')
    expect(after.report.changed).toEqual(['shared:language.label'])
    expect(after.report.carried).toEqual(['shared:language.label'])
  })
})

describe('problems', () => {
  const sound = translated(
    refresh(emptyRegister(LANGUAGES), finisher, {}, '2026-12-03').register,
    'finisher:language.label',
    { 'zh-Hans': made('语言', 'Language', '2026-12-01') },
  )
  const label = row(sound, 'finisher:language.label')
  const zh = label.translations['zh-Hans']!

  /** The sound register with its first row replaced by `first` and any rows after it: a hand edit. */
  const edited = (first: unknown, ...more: unknown[]): unknown => ({ ...sound, rows: [first, ...sound.rows.slice(1), ...more] })

  it('finds none in a register a refresh and a merge wrote', () => {
    expect(problems(sound)).toEqual([])
  })

  it('names a version it does not read', () => {
    expect(problems({ ...sound, version: 2 })).toEqual(['the version is 2, not 1'])
  })

  it('reads a file of the wrong shape without throwing', () => {
    expect(problems(null)).toEqual(['the register is not an object'])
    expect(problems([])).toEqual(['the register is not an object'])
    expect(problems({ ...sound, languages: 'zh-Hans' })).toEqual([
      'the languages are not a list',
      'finisher:language.label: a translation into zh-Hans, which the register does not list',
    ])
    expect(problems({ ...sound, rows: {} })).toEqual(['the rows are not a list'])
    expect(problems(edited(null))).toEqual(['row 1 is not a row with an id'])
    expect(problems(edited({ ...label, id: 7 }))).toEqual(['row 1 is not a row with an id'])
    expect(problems(edited({ ...label, uses: null }))).toEqual(['finisher:language.label has no use'])
    expect(problems(edited({ ...label, uses: [null] }))).toEqual(['finisher:language.label: a use is not an object'])
    expect(problems(edited({ ...label, english: null }))).toEqual([
      'finisher:language.label: the fingerprint is not its English’s',
    ])
    expect(problems(edited({ ...label, translations: null }))).toEqual(['finisher:language.label: the translations are not an object by language'])
    expect(problems(edited({ ...label, translations: { 'zh-Hans': 'x' } }))).toEqual(['finisher:language.label zh-Hans: the translation is not an object'])
  })

  it('names a language listed twice, in any case, not a tag, not written canonically, or English, which is the source', () => {
    expect(problems({ ...sound, languages: ['zh-Hans', 'zh-Hans'] })).toEqual(['the language zh-Hans is listed twice'])
    expect(problems({ ...sound, languages: ['zh-Hans', 'zh-hans'] })).toEqual([
      'the language "zh-hans" is not written as BCP 47 writes it, zh-Hans',
      'the language zh-Hans is listed twice',
    ])
    expect(problems({ ...sound, languages: ['ZH-hans', 'zh-Hans'] })).toEqual([
      'the language "ZH-hans" is not written as BCP 47 writes it, zh-Hans',
      'the language zh-Hans is listed twice',
    ])
    expect(problems({ ...sound, languages: ['zh-Hans', 'EN-gb'] })).toEqual([
      'the language "EN-gb" is not written as BCP 47 writes it, en-GB',
      'the language en-GB is listed, but English is the source, never a translation',
    ])
    expect(problems({ ...sound, languages: ['zh-Hans', 'en'] })).toEqual(['the language en is listed, but English is the source, never a translation'])
    expect(problems({ ...sound, languages: ['zh-Hans', 'en-GB'] })).toEqual(['the language en-GB is listed, but English is the source, never a translation'])
    expect(problems({ ...sound, languages: ['zh-Hans', 'Chinese'] })).toEqual(['the language "Chinese" is not a BCP 47 tag'])
    expect(problems({ ...sound, languages: ['zh-Hans', 'fr-a'] })).toEqual(['the language "fr-a" is not a BCP 47 tag'])
    expect(problems({ ...sound, languages: ['zh-Hans', 7] })).toEqual(['the language 7 is not a BCP 47 tag'])
  })

  it('names a field the register does not keep, wherever a hand edit puts it: a reviewer’s name is never kept', () => {
    expect(problems({ ...sound, owner: 'x' })).toEqual(['the register holds fields the register does not keep: owner'])
    expect(problems(edited({ ...label, reviewer: 'A. Colleague' }))).toEqual(['finisher:language.label holds fields the register does not keep: reviewer'])
    expect(problems(edited({ ...label, uses: [{ ...label.uses[0]!, reviewer: 'A. Colleague' }] }))).toEqual([
      'finisher:language.label: a use holds fields the register does not keep: reviewer',
    ])
    expect(problems(edited({ ...label, translations: { 'zh-Hans': { ...zh, reviewer: 'A. Colleague' } } }))).toEqual([
      'finisher:language.label zh-Hans: the translation holds fields the register does not keep: reviewer',
    ])
    const named = { ...sound, rows: [{ ...label, translations: { 'zh-Hans': { ...zh, reviewer: 'A. Colleague' } } }, ...sound.rows.slice(1)] } as Register
    expect(() => refresh(named, finisher, {}, '2026-12-05')).toThrow(/the register is unsound: .*reviewer/)
    expect(() => refresh(sound, [{ ...finisher[0]!, reviewer: 'x' } as SourceRow], {}, '2026-12-05')).toThrow(
      /finisher:language.label holds fields the register does not keep: reviewer/,
    )
  })

  it('names a translation whose placeholders are not those of the English it was made from, not the English now', () => {
    const saved = translated(refresh(emptyRegister(LANGUAGES), [source('saved', 'Saved {count} of {total}')], {}, '2026-12-03').register, 'finisher:saved', {
      'zh-Hans': made('已保存 {total} 中的 {count} 个', 'Saved {count} of {total}', '2026-12-02'),
      'ms-MY': made('Disimpan', 'Saved {count} of {total}', '2026-12-02'),
    })
    expect(problems(saved)).toEqual([
      "finisher:saved ms-MY: the translation's placeholders, none, are not those of the English it was made from, {count} {total}",
    ])
    const outdated = refresh(
      translated(saved, 'finisher:saved', { 'zh-Hans': made('已保存 {total} 中的 {count} 个', 'Saved {count} of {total}', '2026-12-02') }),
      [source('saved', 'Saved {count} files')],
      {},
      '2026-12-05',
    ).register
    expect(problems(outdated)).toEqual([])
  })

  it('names a use with no product, a product not exactly its tool’s, or an unknown tool', () => {
    const use = label.uses[0]!
    expect(problems(edited({ ...label, uses: [{ ...use, products: [] }] }))).toEqual(['finisher:language.label: a use names no product'])
    expect(problems(edited({ ...label, uses: [{ ...use, products: ['finisher-typo'] }] }))).toEqual([
      'finisher:language.label: a use names "finisher-typo", not one of finisher\'s products, finisher-staff, finisher-student',
    ])
    expect(problems(edited({ ...label, uses: [{ ...use, tool: 'lobby' }] }))).toEqual([
      'finisher:language.label: a use names the tool "lobby", not one of finisher, name-graphics',
    ])
  })

  it('names a message used by two rows, a joined row and its own', () => {
    const ng = { tool: 'name-graphics', key: 'language.label', products: ['name-graphics'], where: '', note: '', drawn: false }
    const joined = { ...label, id: 'shared:language.label', uses: [label.uses[0]!, ng], translations: {} }
    expect(problems(edited(label, joined))).toEqual(['finisher:language.label is used by two rows, finisher:language.label and shared:language.label'])
  })

  it('names a row of several uses that is no join, and a join of two of one tool’s messages', () => {
    const other = { ...label.uses[0]!, key: 'settings.language' }
    expect(problems(edited({ ...label, uses: [label.uses[0]!, other] }))).toEqual(['finisher:language.label has 2 uses but is not a join, shared:<name>'])
    expect(problems(edited({ ...label, id: 'shared:language', uses: [label.uses[0]!, other] }))).toEqual(['shared:language joins two of finisher\'s messages'])
  })

  it('names a row with one use under another id, and a row twice', () => {
    expect(problems(edited({ ...label, id: 'finisher:other' }))).toEqual(['finisher:other has one use, finisher:language.label, but another id'])
    expect(problems(edited(label, label))).toEqual([
      'finisher:language.label is a row twice',
    ])
  })

  it('names a fingerprint or day that is wrong, a day the calendar lacks included', () => {
    expect(problems(edited({ ...label, fingerprint: 'beef' }))).toEqual([
      'finisher:language.label: the fingerprint is not its English’s',
      'finisher:language.label zh-Hans: the status is "reviewed", not outdated',
    ])
    expect(problems(edited({ ...label, changed: '2026-02-31' }))).toEqual(['finisher:language.label: the day its English changed is not a day, YYYY-MM-DD'])
  })

  it('names each way a translation can be wrong', () => {
    const one = (translation: object) => problems(edited({ ...label, translations: { 'zh-Hans': translation } }))
    expect(problems(edited({ ...label, translations: { fr: zh } }))).toEqual(['finisher:language.label: a translation into fr, which the register does not list'])
    expect(one({ ...zh, text: ' ' })).toEqual(['finisher:language.label zh-Hans: the translation is blank'])
    expect(one({ ...zh, fingerprint: 'beef' })).toEqual([
      'finisher:language.label zh-Hans: the fingerprint is not that of the English it was made from',
      'finisher:language.label zh-Hans: the status is "reviewed", not outdated',
    ])
    expect(one({ ...zh, reviewed: '2026-02-31' })).toEqual(['finisher:language.label zh-Hans: the review day is not a day, YYYY-MM-DD'])
    expect(one({ ...zh, status: 'machine' })).toEqual(['finisher:language.label zh-Hans: the status is "machine", not reviewed'])
    expect(one({ ...zh, text: '语\uD800' })).toEqual([
      'finisher:language.label zh-Hans: the translation or the English it was made from is not well-formed UTF-16',
    ])
  })
})

describe('needs', () => {
  const base = refresh(emptyRegister(LANGUAGES), finisher, {}, '2026-12-03').register
  const mixed = translated(
    translated(base, 'finisher:language.label', { 'zh-Hans': made('语言', 'Language', '2026-12-01'), 'ms-MY': made('Bahasa', 'Language') }),
    'finisher:app.title.staff',
    { 'zh-Hans': { ...made('旧', 'UoN Video Finisher', '2026-11-01'), status: 'outdated' } },
  )

  it('asks for a new row, an unreviewed draft and an out-of-date translation, never a reviewed one', () => {
    expect(needs(mixed, 'zh-Hans').map(({ row: { id }, need }) => [id, need])).toEqual([
      ['finisher:app.title.staff', 'outdated'],
      ['finisher:titleCard.card.title', 'new'],
    ])
    expect(needs(mixed, 'ms-MY').map(({ row: { id }, need }) => [id, need])).toEqual([
      ['finisher:language.label', 'machine'],
      ['finisher:app.title.staff', 'new'],
      ['finisher:titleCard.card.title', 'new'],
    ])
  })

  it('refuses a language the register does not translate into', () => {
    expect(() => needs(mixed, 'fr')).toThrow(/fr is not one of its languages/)
  })
})
