// Tests for the translation register's commands (UVT-4), run by `node --test` in the root gate: the command line,
// a refresh writing and rewriting a register, a request refreshing first so a reviewed row whose English has changed
// is asked for, a merge taking a returned request's answers, a seed taking shipped drafts, the tables written with the
// register and checked against it, the Finisher's rows read from the Finisher, Name Graphics' from Name Graphics with its
// drafts from their frozen snapshot, and a message of each joined in one row (UVT-17), and each refusal writing nothing.
// Every run here names a register in a folder of its own: none writes the repository's.
import { Buffer } from 'node:buffer'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createHash, randomUUID } from 'node:crypto'
import { existsSync, linkSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, statSync, symlinkSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { crc32 } from 'node:zlib'
import { runnerImport } from 'vite'
import { commit, finisherDrafts, finisherRows, finisherSources, nameGraphicsDrafts, nameGraphicsRows, nameGraphicsSources, parseArgs, Refusal, ROOT, run, stage, UsageError, writeNew } from './translations.mjs'

const SCRIPT = join(ROOT, 'scripts', 'translations.mjs')

/**
 * A source row as a tool gives it: the Finisher's, both editions, unless `more` says otherwise.
 *
 * @param {string} key
 * @param {string} english
 * @param {Record<string, unknown>} [more]
 */
function source(key, english, more = {}) {
  return { tool: 'finisher', key, english, products: ['finisher-staff', 'finisher-student'], where: `where ${key} shows`, note: '', drawn: false, ...more }
}

const SOURCES = [source('language.label', 'Language'), source('form.name', 'Name', { tool: 'name-graphics', products: ['name-graphics'] })]

/**
 * A folder of its own holding the sources, removed after the test.
 *
 * @param {import('node:test').TestContext} t
 * @param {unknown[]} [sources]
 */
function folder(t, sources = SOURCES) {
  const dir = mkdtempSync(join(tmpdir(), 'uvt-translations-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  writeFileSync(join(dir, 'sources.json'), JSON.stringify(sources))
  return dir
}

/** @param {string} dir */
const register = (dir) => JSON.parse(readFileSync(join(dir, 'register.json'), 'utf8'))

/** @param {string} text */
const sha = (text) => createHash('sha256').update(text, 'utf8').digest('hex')

const ARGS = ['--sources', 'sources.json', '--register', 'register.json', '--joins', 'joins.json']

test('the command line: six commands, their arguments, and five options each given once, --drafts for seed alone', () => {
  assert.deepEqual(parseArgs(['refresh', '--sources', 's.json']), { command: 'refresh', positional: [], options: { sources: 's.json' } })
  assert.deepEqual(parseArgs(['request', 'zh-Hans', 'out', '--sources', 's.json', '--today', '2026-12-03']), {
    command: 'request',
    positional: ['zh-Hans', 'out'],
    options: { sources: 's.json', today: '2026-12-03' },
  })
  assert.throws(() => parseArgs([]), UsageError)
  assert.deepEqual(parseArgs(['merge', 'ms-MY', 'back.xlsx', '--sources', 's.json']).positional, ['ms-MY', 'back.xlsx'])
  assert.throws(() => parseArgs(['send', '--sources', 's']), /no command "send"/)
  assert.throws(() => parseArgs(['merge', 'ms-MY', '--sources', 's']), /merge takes 2 argument/)
  assert.throws(() => parseArgs(['refresh', 'x', '--sources', 's']), /refresh takes 0 argument/)
  assert.throws(() => parseArgs(['request', 'zh-Hans', '--sources', 's']), /request takes 2 argument/)
  assert.throws(() => parseArgs(['refresh', '--source', 's']), /unknown option --source/)
  assert.throws(() => parseArgs(['refresh', '--sources']), /--sources needs a value/)
  assert.throws(() => parseArgs(['refresh', '--sources', 'a', '--sources', 'b']), /--sources is given twice/)
  assert.deepEqual(parseArgs(['refresh']), { command: 'refresh', positional: [], options: {} })
  assert.deepEqual(parseArgs(['seed', '--drafts', 'd.json']).options, { drafts: 'd.json' })
  assert.equal(parseArgs(['check']).command, 'check')
  assert.throws(() => parseArgs(['check', 'x']), /check takes 0 argument/)
  assert.throws(() => parseArgs(['refresh', '--drafts', 'd.json']), /--drafts is for seed alone/)
  assert.deepEqual(parseArgs(['draft', 'later.json']).positional, ['later.json'])
  assert.throws(() => parseArgs(['draft']), /draft takes 1 argument/)
  assert.throws(() => parseArgs(['draft', 'later.json', '--drafts', 'd.json']), /--drafts is for seed alone/)
  assert.throws(() => parseArgs(['toString']), /no command "toString"/)
})

test('refresh makes a register where there is none, and a rerun leaves it as it is, not even rewritten', async (t) => {
  const dir = folder(t)
  const first = await run(['refresh', ...ARGS, '--today', '2026-12-03'], dir)
  assert.match(first[0] ?? '', /2 rows; 2 added, 0 carried, 0 changed, 0 dropped$/)
  const written = readFileSync(join(dir, 'register.json'), 'utf8')
  assert.equal(register(dir).rows[0].fingerprint, sha('Language'))
  assert.ok(written.endsWith('}\n'))
  const past = new Date('2026-01-01T00:00:00Z')
  utimesSync(join(dir, 'register.json'), past, past)
  const again = await run(['refresh', ...ARGS, '--today', '2026-12-09'], dir)
  assert.match(again[0] ?? '', /0 added, 0 carried, 0 changed, 0 dropped; unchanged$/)
  assert.equal(readFileSync(join(dir, 'register.json'), 'utf8'), written)
  assert.equal(statSync(join(dir, 'register.json')).mtimeMs, past.getTime())
})

test('refresh makes an empty register from no rows, then leaves it as it is', async (t) => {
  const dir = folder(t, [])
  const first = await run(['refresh', ...ARGS, '--today', '2026-12-03'], dir)
  assert.match(first[0] ?? '', /0 rows; 0 added, 0 carried, 0 changed, 0 dropped$/)
  assert.deepEqual(register(dir), { version: 1, languages: ['zh-Hans', 'ms-MY'], rows: [] })
  const again = await run(['refresh', ...ARGS, '--today', '2026-12-03'], dir)
  assert.match(again[0] ?? '', /; unchanged$/)
})

test('a request refreshes first, so a reviewed row whose English has changed is asked for', async (t) => {
  const dir = folder(t)
  await run(['refresh', ...ARGS, '--today', '2026-12-01'], dir)
  const reviewed = register(dir)
  reviewed.rows[0].translations = {
    'zh-Hans': { text: '语言', status: 'reviewed', reviewed: '2026-12-02', fingerprint: sha('Language'), english: 'Language' },
  }
  writeFileSync(join(dir, 'register.json'), JSON.stringify(reviewed))
  writeFileSync(join(dir, 'sources.json'), JSON.stringify([source('language.label', 'Page language'), SOURCES[1]]))
  const lines = await run(['request', 'zh-Hans', 'out', ...ARGS, '--today', '2026-12-05'], dir)
  assert.match(lines[0] ?? '', /1 changed/)
  assert.match(lines.at(-1) ?? '', /translations-zh-Hans-2026-12-05\.xlsx: 2 rows for zh-Hans$/)
  assert.equal(register(dir).rows[0].translations['zh-Hans'].status, 'outdated')
  const sheet = readFileSync(join(dir, 'out', 'translations-zh-Hans-2026-12-05.xlsx')).toString('utf8')
  assert.ok(sheet.includes('finisher:language.label'))
  assert.ok(sheet.includes('Page language'))
  assert.ok(sheet.includes('语言'))
  const table = JSON.parse(readFileSync(join(dir, 'tables', 'finisher-staff.zh-Hans.json'), 'utf8'))
  assert.deepEqual(table.messages, { 'language.label': { text: '语言', status: 'outdated' } })
  assert.equal((await run(['check', ...ARGS], dir))[1], "check: the register is in step with the tools' English")
})

test('each refusal writes nothing, though the English has changed: a language not translated, a request already there, a folder that is a file', async (t) => {
  const dir = folder(t)
  await run(['refresh', ...ARGS, '--today', '2026-12-01'], dir)
  await run(['request', 'ms-MY', 'out', ...ARGS, '--today', '2026-12-02'], dir)
  const made = readFileSync(join(dir, 'out', 'translations-ms-MY-2026-12-02.xlsx'))
  writeFileSync(join(dir, 'sources.json'), JSON.stringify([source('language.label', 'Page language'), SOURCES[1]]))
  writeFileSync(join(dir, 'a-file'), 'not a folder')
  const before = readFileSync(join(dir, 'register.json'), 'utf8')
  await assert.rejects(run(['request', 'fr', 'out', ...ARGS], dir), (error) => error instanceof Refusal && /does not translate into fr/.test(error.message))
  await assert.rejects(run(['request', 'ms-MY', 'out', ...ARGS, '--today', '2026-12-02'], dir), (error) => error instanceof Refusal && /exists already/.test(error.message))
  await assert.rejects(run(['request', 'ms-MY', 'a-file', ...ARGS], dir), (error) => error instanceof Refusal && /a-file is not a folder/.test(error.message))
  await assert.rejects(run(['request', 'ms-MY', 'a-file/deeper', ...ARGS], dir), (error) => error instanceof Refusal && /cannot be made a folder/.test(error.message))
  assert.equal(readFileSync(join(dir, 'register.json'), 'utf8'), before)
  assert.deepEqual(readFileSync(join(dir, 'out', 'translations-ms-MY-2026-12-02.xlsx')), made)
  assert.deepEqual(readdirSync(join(dir, 'out')), ['translations-ms-MY-2026-12-02.xlsx'])
})

test('each refusal writes nothing: a tool silent, a register unsound or not an object, a register absent for a request', async (t) => {
  const dir = folder(t)
  await run(['refresh', ...ARGS, '--today', '2026-12-01'], dir)
  const before = readFileSync(join(dir, 'register.json'), 'utf8')
  writeFileSync(join(dir, 'sources.json'), JSON.stringify([SOURCES[0]]))
  await assert.rejects(run(['refresh', ...ARGS], dir), /name-graphics gives no rows/)
  assert.equal(readFileSync(join(dir, 'register.json'), 'utf8'), before)
  writeFileSync(join(dir, 'register.json'), JSON.stringify({ ...JSON.parse(before), version: 2 }))
  await assert.rejects(run(['refresh', ...ARGS], dir), /register\.json is unsound: the version is 2, not 1/)
  writeFileSync(join(dir, 'register.json'), 'null')
  await assert.rejects(run(['request', 'zh-Hans', 'out', ...ARGS], dir), (error) => error instanceof Refusal && /is unsound: the register is not an object/.test(error.message))
  assert.equal(readFileSync(join(dir, 'register.json'), 'utf8'), 'null')
  const absent = ['request', 'zh-Hans', 'out', '--sources', 'sources.json', '--register', 'none.json', '--joins', 'joins.json']
  await assert.rejects(run(absent, dir), (error) => error instanceof Refusal && /none\.json does not exist/.test(error.message))
  assert.ok(!existsSync(join(dir, 'out')))
})

test('a new file is never written over one already there, and leaves no temporary file behind', (t) => {
  const dir = folder(t)
  const path = join(dir, 'made.xlsx')
  writeNew(path, Buffer.from('first'))
  assert.throws(() => writeNew(path, Buffer.from('second')), (error) => error instanceof Refusal && /exists already/.test(error.message))
  assert.equal(readFileSync(path, 'utf8'), 'first')
  assert.deepEqual(readdirSync(dir).sort(), ['made.xlsx', 'sources.json'])
})

/** An error as the file system gives one. */
const fault = (/** @type {string} */ code) => Object.assign(new Error(`${code}: the file system refused`), { code })

/** A removal that refuses a temporary file and removes any other. */
const stuck = (/** @type {string} */ path) => {
  if (path.endsWith('.tmp')) throw fault('EBUSY')
  rmSync(path, { force: true })
}

test('a write that fails after its file is made leaves neither the temporary file nor the destination', (t) => {
  const dir = folder(t)
  const full = () => {
    throw fault('ENOSPC')
  }
  assert.throws(() => stage(join(dir, 'register.json'), 'text', { write: full }), /ENOSPC/)
  assert.throws(() => writeNew(join(dir, 'made.xlsx'), Buffer.from('bytes'), { write: full }), /ENOSPC/)
  assert.deepEqual(readdirSync(dir), ['sources.json'])
})

test('a new file whose staged copy cannot be removed is taken back, and the same write then succeeds', (t) => {
  const dir = folder(t)
  const path = join(dir, 'made.xlsx')
  assert.throws(() => writeNew(path, Buffer.from('bytes'), { remove: stuck }), /EBUSY/)
  assert.ok(!existsSync(path))
  writeNew(path, Buffer.from('bytes'))
  assert.equal(readFileSync(path, 'utf8'), 'bytes')
})

test('a commit is all or none: a failure at any write takes back what it placed, and the same commit then succeeds', (t) => {
  const dir = folder(t)
  const registerPath = join(dir, 'register.json')
  const out = join(dir, 'out', 'translations-zh-Hans-2026-12-05.xlsx')
  writeFileSync(registerPath, 'old\n')
  mkdirSync(join(dir, 'out'))
  const writes = { registerPath, text: 'new\n', workbook: { out, bytes: Buffer.from('workbook') } }
  // A removal the test refuses leaves its temporary file; what matters is that nothing else stays.
  const tidy = (/** @type {string} */ at = dir) => readdirSync(at).filter((name) => !name.endsWith('.tmp')).sort()
  assert.throws(() => commit(writes, { rename: () => { throw fault('EACCES') } }), /EACCES/)
  assert.throws(() => commit(writes, { write: () => { throw fault('EACCES') } }), /EACCES/)
  assert.throws(() => commit(writes, { remove: stuck }), /EBUSY/)
  assert.equal(readFileSync(registerPath, 'utf8'), 'old\n')
  assert.deepEqual(tidy(join(dir, 'out')), [])
  assert.deepEqual(tidy(), ['out', 'register.json', 'sources.json'])
  commit(writes)
  assert.equal(readFileSync(registerPath, 'utf8'), 'new\n')
  assert.equal(readFileSync(out, 'utf8'), 'workbook')
})

test('a commit that fails last puts every table back as it was, its mode with it; one it cannot put back is named, with where it is kept', (t) => {
  const dir = folder(t)
  const registerPath = join(dir, 'register.json')
  const tables = join(dir, 'tables')
  mkdirSync(tables)
  writeFileSync(registerPath, 'old\n')
  const stale = join(tables, 'name-graphics.ms-MY.json')
  const replaced = join(tables, 'finisher-staff.ms-MY.json')
  const created = join(tables, 'finisher-student.ms-MY.json')
  writeFileSync(stale, 'stale\n', { mode: 0o600 })
  writeFileSync(replaced, 'before\n', { mode: 0o600 })
  const writes = { registerPath, text: 'new\n', tables: { write: [{ path: replaced, text: 'after\n' }, { path: created, text: 'made\n' }], remove: [stale] } }
  const state = () => Object.fromEntries(readdirSync(tables).sort().map((name) => [name, [readFileSync(join(tables, name), 'utf8'), statSync(join(tables, name)).mode & 0o777]]))
  const before = state()
  const last = (/** @type {string} */ from, /** @type {string} */ to) => {
    if (to === registerPath) throw fault('EACCES')
    renameSync(from, to)
  }
  assert.throws(() => commit(writes, { rename: last }), (error) => /** @type {NodeJS.ErrnoException} */ (error).code === 'EACCES' && !/could not be put back/.test(String(error)))
  assert.deepEqual(state(), before)
  assert.equal(readFileSync(registerPath, 'utf8'), 'old\n')

  const stuckBack = (/** @type {string} */ from, /** @type {string} */ to) => {
    if (to === registerPath || (from.endsWith('.before') && to === stale)) throw fault('EACCES')
    renameSync(from, to)
  }
  assert.throws(() => commit(writes, { rename: stuckBack }), (error) => error instanceof Error && /EACCES.*could not be put back: .*name-graphics\.ms-MY\.json, kept as .*\.name-graphics\.ms-MY\.json\.\d+-[0-9a-f]+\.before/.test(error.message))
  const keptAs = readdirSync(tables).find((name) => name.endsWith('.before'))
  assert.ok(keptAs)
  assert.equal(readFileSync(join(tables, keptAs), 'utf8'), 'stale\n')
  renameSync(join(tables, keptAs), stale)
  assert.deepEqual(state(), before)

  assert.deepEqual(commit(writes), { kept: [] })
  assert.deepEqual(readdirSync(tables).sort(), ['finisher-staff.ms-MY.json', 'finisher-student.ms-MY.json'])
  assert.equal(readFileSync(replaced, 'utf8'), 'after\n')
  assert.equal(readFileSync(created, 'utf8'), 'made\n')
  assert.equal(readFileSync(registerPath, 'utf8'), 'new\n')
})

test('a commit that fails takes back the folders it made, and only those', (t) => {
  const dir = folder(t)
  const registerPath = join(dir, 'fresh', 'register.json')
  const table = join(dir, 'fresh', 'tables', 'deep', 'name-graphics.ms-MY.json')
  let writes = 0
  const second = (/** @type {number} */ fd, /** @type {string | Uint8Array} */ data) => {
    writes += 1
    if (writes === 2) throw fault('ENOSPC')
    writeFileSync(fd, data)
  }
  assert.throws(() => commit({ registerPath, text: 'new\n', tables: { write: [{ path: table, text: 'made\n' }], remove: [] } }, { write: second }), /ENOSPC/)
  assert.deepEqual(readdirSync(dir).sort(), ['sources.json'])
  mkdirSync(join(dir, 'fresh', 'tables'), { recursive: true })
  writeFileSync(join(dir, 'fresh', 'tables', 'theirs.txt'), 'kept')
  writes = 0
  assert.throws(() => commit({ registerPath, text: 'new\n', tables: { write: [{ path: table, text: 'made\n' }], remove: [] } }, { write: second }), /ENOSPC/)
  assert.deepEqual(readdirSync(join(dir, 'fresh', 'tables')), ['theirs.txt'])
  // The workbook's folder too, made in the commit, not before it.
  const out = join(dir, 'asked', 'deep', 'translations-ms-MY-2026-12-05.xlsx')
  const placing = (/** @type {string} */ from, /** @type {string} */ to) => {
    if (to === registerPath) throw fault('EACCES')
    renameSync(from, to)
  }
  assert.throws(() => commit({ registerPath, text: 'new\n', workbook: { out, bytes: Buffer.from('workbook') } }, { rename: placing }), /EACCES/)
  assert.ok(!existsSync(join(dir, 'asked')))
})

test('a commit refuses a workbook without its bytes, and takes back only a workbook it placed', (t) => {
  const dir = folder(t)
  const registerPath = join(dir, 'register.json')
  const out = join(dir, 'theirs.xlsx')
  writeFileSync(registerPath, 'old\n')
  writeFileSync(out, 'not ours')
  const partial = /** @type {any} */ ({ registerPath, text: 'new\n', workbook: { out } })
  assert.throws(() => commit(partial), /needs both its path and its bytes/)
  assert.throws(() => commit({ registerPath, text: 'new\n', workbook: { out, bytes: Buffer.from('x') } }), (error) => error instanceof Refusal)
  assert.equal(readFileSync(out, 'utf8'), 'not ours')
  assert.equal(readFileSync(registerPath, 'utf8'), 'old\n')
  assert.deepEqual(readdirSync(dir).sort(), ['register.json', 'sources.json', 'theirs.xlsx'])
})

test('a fault in a clean-up never hides the fault that called for it', (t) => {
  const dir = folder(t)
  const registerPath = join(dir, 'register.json')
  writeFileSync(registerPath, 'old\n')
  const io = { rename: () => { throw fault('EACCES') }, remove: stuck }
  assert.throws(() => commit({ registerPath, text: 'new\n' }, io), (error) => /** @type {NodeJS.ErrnoException} */ (error).code === 'EACCES')
  const full = { write: () => { throw fault('ENOSPC') }, remove: stuck }
  assert.throws(() => stage(join(dir, 'x.json'), 'text', full), (error) => /** @type {NodeJS.ErrnoException} */ (error).code === 'ENOSPC')
  assert.equal(readFileSync(registerPath, 'utf8'), 'old\n')
})

test('a joins or sources path that cannot be read is refused, never taken for none', async (t) => {
  const dir = folder(t)
  await run(['refresh', ...ARGS, '--today', '2026-12-01'], dir)
  const before = readFileSync(join(dir, 'register.json'), 'utf8')
  const through = ['refresh', '--sources', 'sources.json', '--register', 'register.json', '--joins', 'sources.json/joins.json']
  await assert.rejects(run(through, dir), (error) => error instanceof Refusal && /joins\.json cannot be read: ENOTDIR/.test(error.message))
  await assert.rejects(run(['refresh', '--sources', 'sources.json/x', '--register', 'register.json'], dir), /cannot be read/)
  assert.equal(readFileSync(join(dir, 'register.json'), 'utf8'), before)
})

test('a joins file reached by a link to nothing, or in a folder not there, is refused, never taken for no joins', async (t) => {
  const both = [source('language.label', 'Language'), source('language.label', 'Language', { tool: 'name-graphics', products: ['name-graphics'] })]
  const dir = folder(t, both)
  writeFileSync(join(dir, 'real-joins.json'), JSON.stringify({ 'shared:language.label': ['finisher:language.label', 'name-graphics:language.label'] }))
  symlinkSync('real-joins.json', join(dir, 'joins.json'))
  await run(['refresh', ...ARGS, '--today', '2026-12-01'], dir)
  assert.deepEqual(register(dir).rows.map((/** @type {{ id: string }} */ row) => row.id), ['shared:language.label'])
  const before = readFileSync(join(dir, 'register.json'), 'utf8')
  rmSync(join(dir, 'real-joins.json'))
  await assert.rejects(run(['request', 'ms-MY', 'out', ...ARGS], dir), (error) => error instanceof Refusal && /joins\.json cannot be read: it is a link to nothing/.test(error.message))
  const elsewhere = ['refresh', '--sources', 'sources.json', '--register', 'register.json', '--joins', 'gone/joins.json']
  await assert.rejects(run(elsewhere, dir), (error) => error instanceof Refusal && /joins\.json cannot be read: .*gone cannot be reached/.test(error.message))
  assert.equal(readFileSync(join(dir, 'register.json'), 'utf8'), before)
  assert.ok(!existsSync(join(dir, 'out')))
})

test('text that is not well-formed, and a language too long to name a worksheet, are refused, nothing written', async (t) => {
  const dir = folder(t, [source('language.label', 'Lang\uD800uage')])
  await assert.rejects(run(['refresh', ...ARGS], dir), (error) => error instanceof Refusal && /not well-formed UTF-16/.test(error.message))
  assert.ok(!existsSync(join(dir, 'register.json')))
  const long = 'zh-Hans-CN-u-ca-chinese-nu-hanidec'
  writeFileSync(join(dir, 'sources.json'), JSON.stringify([source('language.label', 'Language')]))
  writeFileSync(join(dir, 'register.json'), JSON.stringify({ version: 1, languages: [long], rows: [] }))
  const before = readFileSync(join(dir, 'register.json'), 'utf8')
  await assert.rejects(run(['request', long, 'out', ...ARGS], dir), (error) => error instanceof Refusal && /is 34 characters, not 1 to 31/.test(error.message))
  assert.equal(readFileSync(join(dir, 'register.json'), 'utf8'), before)
  assert.ok(!existsSync(join(dir, 'out', `translations-${long}-${new Date().toISOString().slice(0, 10)}.xlsx`)))
})

test('bytes that are not UTF-8 are refused, never read as a replacement character', async (t) => {
  const dir = folder(t)
  await run(['refresh', ...ARGS, '--today', '2026-12-01'], dir)
  const before = readFileSync(join(dir, 'register.json'), 'utf8')
  const json = JSON.stringify([source('language.label', 'Lang#uage'), SOURCES[1]])
  const at = Buffer.from(json).indexOf('#')
  const bytes = Buffer.from(json)
  bytes[at] = 0xff
  writeFileSync(join(dir, 'sources.json'), bytes)
  await assert.rejects(run(['refresh', ...ARGS], dir), (error) => error instanceof Refusal && /sources\.json is not UTF-8 text/.test(error.message))
  assert.equal(readFileSync(join(dir, 'register.json'), 'utf8'), before)
})

test('a register reached by a symbolic link is read and written where the link points, the link kept', async (t) => {
  const dir = folder(t)
  await run(['refresh', ...ARGS, '--today', '2026-12-01'], dir)
  symlinkSync('register.json', join(dir, 'link.json'))
  writeFileSync(join(dir, 'sources.json'), JSON.stringify([source('language.label', 'Page language'), SOURCES[1]]))
  const lines = await run(['refresh', '--sources', 'sources.json', '--register', 'link.json', '--joins', 'joins.json', '--today', '2026-12-05'], dir)
  assert.match(lines[0] ?? '', /1 changed/)
  assert.ok(lstatSync(join(dir, 'link.json')).isSymbolicLink())
  assert.equal(register(dir).rows[0].english, 'Page language')
  symlinkSync('nowhere.json', join(dir, 'dangling.json'))
  await assert.rejects(run(['refresh', '--sources', 'sources.json', '--register', 'dangling.json'], dir), /is a link to nothing/)
  assert.ok(lstatSync(join(dir, 'dangling.json')).isSymbolicLink())
})

/**
 * shared/i18n's reader and writers, to make a colleague's return as a spreadsheet program would.
 *
 * @returns {Promise<{ reader: typeof import('../shared/i18n/read-workbook'), writer: typeof import('../shared/i18n/workbook'), csv: typeof import('../shared/i18n/csv') }>}
 */
async function modules() {
  const load = async (/** @type {string} */ name) => (await runnerImport(`/shared/i18n/${name}`, { root: ROOT, configFile: false, logLevel: 'error' })).module
  return {
    reader: /** @type {typeof import('../shared/i18n/read-workbook')} */ (await load('read-workbook.ts')),
    writer: /** @type {typeof import('../shared/i18n/workbook')} */ (await load('workbook.ts')),
    csv: /** @type {typeof import('../shared/i18n/csv')} */ (await load('csv.ts')),
  }
}

/**
 * A request's ms-MY sheet as a colleague returns it: each answer and comment written in by key.
 *
 * @param {string} path the request's workbook
 * @param {Record<string, readonly [string, string]>} answers by key, the answer and the comment
 * @returns {Promise<string[][]>}
 */
async function answered(path, answers) {
  const { reader } = await modules()
  const sheet = reader.readWorkbook(readFileSync(path)).find(({ name }) => name === 'ms-MY')
  const rows = (sheet?.rows ?? []).map((row) => [...row])
  const heading = rows[0] ?? []
  const [key = -1, answer = -1, comments = -1] = ['key', 'your translation', 'comments'].map((name) => heading.indexOf(name))
  for (const row of rows) {
    while (row.length < heading.length) row.push('')
    const given = answers[row[key] ?? '']
    if (given) [row[answer], row[comments]] = given
  }
  return rows
}

/**
 * A colleague's return saved as an `.xlsx`, its one sheet named by the language.
 *
 * @param {string} path
 * @param {string[][]} rows
 */
async function saveXlsx(path, rows) {
  const { writer } = await modules()
  writeFileSync(path, writer.workbook([{ name: 'ms-MY', rows, widths: (rows[0] ?? []).map(() => 20), header: true }]))
}

test('a merge takes a returned request’s answers, from an .xlsx or a .csv, and prints each comment, never storing one', async (t) => {
  const dir = folder(t)
  await run(['refresh', ...ARGS, '--today', '2026-12-01'], dir)
  await run(['request', 'ms-MY', 'out', ...ARGS, '--today', '2026-12-02'], dir)
  const request = join(dir, 'out', 'translations-ms-MY-2026-12-02.xlsx')
  await saveXlsx(join(dir, 'back.xlsx'), await answered(request, { 'finisher:language.label': ['Bahasa', 'Or "Bahasa antara muka"?'] }))
  const lines = await run(['merge', 'ms-MY', 'back.xlsx', ...ARGS, '--today', '2026-12-05'], dir)
  assert.match(lines[1] ?? '', /back\.xlsx: ms-MY: 1 taken, 0 replaced, 0 already so, 1 left blank, 0 refused; the register written$/)
  assert.equal(lines[2], '  left blank, row 3, name-graphics:form.name: asked again next time')
  assert.equal(lines[3], '  comment, row 2, finisher:language.label: "Or \\"Bahasa antara muka\\"?"')
  const once = register(dir)
  assert.deepEqual(once.rows[0].translations['ms-MY'], { text: 'Bahasa', status: 'reviewed', reviewed: '2026-12-05', fingerprint: sha('Language'), english: 'Language' })
  assert.ok(!readFileSync(join(dir, 'register.json'), 'utf8').includes('antara muka'))

  const { csv } = await modules()
  writeFileSync(join(dir, 'back.csv'), csv.toCsv(await answered(request, { 'finisher:language.label': ['Bahasa', ''], 'name-graphics:form.name': ['Nama', ''] })))
  const again = await run(['merge', 'ms-MY', 'back.csv', ...ARGS, '--today', '2026-12-06'], dir)
  assert.match(again[1] ?? '', /1 taken, 0 replaced, 1 already so, 0 left blank, 0 refused; the register written$/)
  assert.deepEqual(again.slice(2, -1), ['  already so, row 2, finisher:language.label: its review of 2026-12-05 kept'])
  assert.match(again.at(-1) ?? '', /^tables: .*tables: 1 written, 0 removed$/)
  assert.equal(register(dir).rows[0].translations['ms-MY'].reviewed, '2026-12-05')
  assert.equal(register(dir).rows[1].translations['ms-MY'].text, 'Nama')
  const settled = readFileSync(join(dir, 'register.json'), 'utf8')
  const last = await run(['merge', 'ms-MY', 'back.csv', ...ARGS, '--today', '2026-12-07'], dir)
  assert.match(last[1] ?? '', /0 taken, 0 replaced, 2 already so, 0 left blank, 0 refused; the register unchanged$/)
  assert.deepEqual(last.slice(2), [
    '  already so, row 2, finisher:language.label: its review of 2026-12-05 kept',
    '  already so, row 3, name-graphics:form.name: its review of 2026-12-06 kept',
  ])
  assert.equal(readFileSync(join(dir, 'register.json'), 'utf8'), settled)
})

/**
 * A stored zip of these entries, as a spreadsheet program might write a workbook back.
 *
 * @param {Map<string, Buffer>} entries
 * @returns {Buffer}
 */
function storedZip(entries) {
  /** @type {Buffer[]} */
  const locals = []
  /** @type {Buffer[]} */
  const central = []
  let offset = 0
  for (const [name, data] of entries) {
    const nameBytes = Buffer.from(name, 'utf8')
    const local = Buffer.alloc(30)
    local.writeUInt32LE(0x04034b50, 0)
    local.writeUInt16LE(20, 4)
    local.writeUInt32LE(crc32(data), 14)
    local.writeUInt32LE(data.length, 18)
    local.writeUInt32LE(data.length, 22)
    local.writeUInt16LE(nameBytes.length, 26)
    const record = Buffer.alloc(46)
    record.writeUInt32LE(0x02014b50, 0)
    record.writeUInt16LE(20, 4)
    record.writeUInt16LE(20, 6)
    record.writeUInt32LE(crc32(data), 16)
    record.writeUInt32LE(data.length, 20)
    record.writeUInt32LE(data.length, 24)
    record.writeUInt16LE(nameBytes.length, 28)
    record.writeUInt32LE(offset, 42)
    locals.push(local, nameBytes, data)
    central.push(record, nameBytes)
    offset += 30 + nameBytes.length + data.length
  }
  const directory = Buffer.concat(central)
  const end = Buffer.alloc(22)
  end.writeUInt32LE(0x06054b50, 0)
  end.writeUInt16LE(entries.size, 8)
  end.writeUInt16LE(entries.size, 10)
  end.writeUInt32LE(directory.length, 12)
  end.writeUInt32LE(offset, 16)
  return Buffer.concat([...locals, directory, end])
}

test('a merge refuses an answer a formula worked out, such as GOOGLETRANSLATE, and takes the typed ones', async (t) => {
  const dir = folder(t)
  await run(['refresh', ...ARGS, '--today', '2026-12-01'], dir)
  await run(['request', 'ms-MY', 'out', ...ARGS, '--today', '2026-12-02'], dir)
  await saveXlsx(join(dir, 'typed.xlsx'), await answered(join(dir, 'out', 'translations-ms-MY-2026-12-02.xlsx'), { 'finisher:language.label': ['Bahasa', ''], 'name-graphics:form.name': ['Nama', ''] }))
  const { reader } = await modules()
  const entries = reader.unzip(readFileSync(join(dir, 'typed.xlsx')))
  const sheet = entries.get('xl/worksheets/sheet1.xml')?.toString('utf8') ?? ''
  const computed = sheet.replace(/<c r="([A-Z]+2)" t="inlineStr" s="\d"><is><t xml:space="preserve">Bahasa<\/t><\/is><\/c>/, '<c r="$1" t="str"><f>GOOGLETRANSLATE(F2,"en","ms")</f><v>Bahasa</v></c>')
  assert.notEqual(computed, sheet)
  entries.set('xl/worksheets/sheet1.xml', Buffer.from(computed, 'utf8'))
  writeFileSync(join(dir, 'back.xlsx'), storedZip(entries))
  const lines = await run(['merge', 'ms-MY', 'back.xlsx', ...ARGS, '--today', '2026-12-05'], dir)
  assert.match(lines[1] ?? '', /1 taken, 0 replaced, 0 already so, 0 left blank, 1 refused; the register written$/)
  assert.equal(lines[2], '  refused, row 2, finisher:language.label: not typed text: the "your translation" cell is a formula: type or paste the text itself, as values')
  const after = register(dir)
  assert.deepEqual(after.rows[0].translations, {})
  assert.equal(after.rows[1].translations['ms-MY'].text, 'Nama')
})

test('a second colleague’s .csv, saved with semicolons, is merged, and its blank row says the first colleague’s review stands', async (t) => {
  const dir = folder(t)
  await run(['refresh', ...ARGS, '--today', '2026-12-01'], dir)
  await run(['request', 'ms-MY', 'out', ...ARGS, '--today', '2026-12-02'], dir)
  const request = join(dir, 'out', 'translations-ms-MY-2026-12-02.xlsx')
  await saveXlsx(join(dir, 'first.xlsx'), await answered(request, { 'finisher:language.label': ['Bahasa', ''] }))
  await run(['merge', 'ms-MY', 'first.xlsx', ...ARGS, '--today', '2026-12-05'], dir)
  const rows = await answered(request, { 'name-graphics:form.name': ['Nama; nama penuh', 'Or "Nama"?'] })
  const quote = (/** @type {string} */ cell) => (/[;"\n]/.test(cell) ? `"${cell.replaceAll('"', '""')}"` : cell)
  writeFileSync(join(dir, 'second.csv'), `\uFEFF${rows.map((row) => row.map(quote).join(';')).join('\r\n')}\r\n`)
  const lines = await run(['merge', 'ms-MY', 'second.csv', ...ARGS, '--today', '2026-12-06'], dir)
  assert.match(lines[1] ?? '', /1 taken, 0 replaced, 0 already so, 1 left blank, 0 refused; the register written$/)
  assert.equal(lines[2], '  left blank, row 2, finisher:language.label: its review of 2026-12-05 stands')
  assert.equal(register(dir).rows[1].translations['ms-MY'].text, 'Nama; nama penuh')
  assert.equal(register(dir).rows[0].translations['ms-MY'].text, 'Bahasa')
})

test('a blank row whose English changed while out for translation says so, naming the English now', async (t) => {
  const dir = folder(t)
  await run(['refresh', ...ARGS, '--today', '2026-12-01'], dir)
  await run(['request', 'ms-MY', 'out', ...ARGS, '--today', '2026-12-02'], dir)
  await saveXlsx(join(dir, 'back.xlsx'), await answered(join(dir, 'out', 'translations-ms-MY-2026-12-02.xlsx'), { 'name-graphics:form.name': ['Nama', ''] }))
  writeFileSync(join(dir, 'sources.json'), JSON.stringify([source('language.label', 'Page language'), SOURCES[1]]))
  const lines = await run(['merge', 'ms-MY', 'back.xlsx', ...ARGS, '--today', '2026-12-05'], dir)
  assert.match(lines[1] ?? '', /1 taken, 0 replaced, 0 already so, 1 left blank, 0 refused; the register written$/)
  assert.equal(lines[2], '  left blank, row 2, finisher:language.label: asked again next time; changed while out for translation, the English now "Page language"')
})

test('a .csv names its language only in its rows: a Malay return merged as Chinese is refused row by row, nothing taken', async (t) => {
  const dir = folder(t)
  await run(['refresh', ...ARGS, '--today', '2026-12-01'], dir)
  await run(['request', 'ms-MY', 'out', ...ARGS, '--today', '2026-12-02'], dir)
  const { csv } = await modules()
  writeFileSync(join(dir, 'back.csv'), csv.toCsv(await answered(join(dir, 'out', 'translations-ms-MY-2026-12-02.xlsx'), { 'finisher:language.label': ['Bahasa', ''], 'name-graphics:form.name': ['Nama', ''] })))
  const before = readFileSync(join(dir, 'register.json'), 'utf8')
  const lines = await run(['merge', 'zh-Hans', 'back.csv', ...ARGS, '--today', '2026-12-05'], dir)
  assert.match(lines[1] ?? '', /0 taken, 0 replaced, 0 already so, 0 left blank, 2 refused; the register unchanged$/)
  assert.equal(lines[2], '  refused, row 2, finisher:language.label: for another language: it was asked in ms-MY, not zh-Hans')
  assert.equal(readFileSync(join(dir, 'register.json'), 'utf8'), before)
})

test('a merge refreshes first: an answer to English changed since it was asked is refused, the rest taken, in one write', async (t) => {
  const dir = folder(t)
  await run(['refresh', ...ARGS, '--today', '2026-12-01'], dir)
  await run(['request', 'ms-MY', 'out', ...ARGS, '--today', '2026-12-02'], dir)
  const request = join(dir, 'out', 'translations-ms-MY-2026-12-02.xlsx')
  await saveXlsx(join(dir, 'back.xlsx'), await answered(request, { 'finisher:language.label': ['Bahasa', ''], 'name-graphics:form.name': ['Nama {who}', ''] }))
  writeFileSync(join(dir, 'sources.json'), JSON.stringify([source('language.label', 'Page language'), SOURCES[1]]))
  const lines = await run(['merge', 'ms-MY', 'back.xlsx', ...ARGS, '--today', '2026-12-05'], dir)
  assert.match(lines[0] ?? '', /1 changed/)
  assert.match(lines[1] ?? '', /0 taken, 0 replaced, 0 already so, 0 left blank, 2 refused; the register written$/)
  assert.match(lines[2] ?? '', /refused, row 2, finisher:language\.label: changed while out for translation: the English is now "Page language"/)
  assert.match(lines[3] ?? '', /refused, row 3, name-graphics:form\.name: placeholders differ/)
  const after = register(dir)
  assert.equal(after.rows[0].english, 'Page language')
  assert.deepEqual(after.rows[0].translations, {})
})

test('each merge refusal writes nothing, though the English has changed: a file of another kind, absent, not a workbook, without the sheet or the columns, or for a language not translated', async (t) => {
  const dir = folder(t)
  await run(['refresh', ...ARGS, '--today', '2026-12-01'], dir)
  await run(['request', 'ms-MY', 'out', ...ARGS, '--today', '2026-12-02'], dir)
  await saveXlsx(join(dir, 'back.xlsx'), await answered(join(dir, 'out', 'translations-ms-MY-2026-12-02.xlsx'), { 'finisher:language.label': ['Bahasa', ''] }))
  writeFileSync(join(dir, 'sources.json'), JSON.stringify([source('language.label', 'Page language'), SOURCES[1]]))
  writeFileSync(join(dir, 'back.txt'), 'key\n')
  writeFileSync(join(dir, 'broken.xlsx'), 'not a zip')
  writeFileSync(join(dir, 'instructions.csv'), 'How to fill this request: Bahasa Melayu\n')
  writeFileSync(join(dir, 'latin1.csv'), Buffer.from([0x6b, 0x65, 0x79, 0xe9, 0x0a]))
  const before = readFileSync(join(dir, 'register.json'), 'utf8')
  const refused = async (/** @type {string[]} */ args, /** @type {RegExp} */ why) =>
    assert.rejects(run(['merge', ...args, ...ARGS, '--today', '2026-12-05'], dir), (error) => error instanceof Refusal && why.test(error.message))
  await refused(['ms-MY', 'back.txt'], /neither an \.xlsx nor a \.csv/)
  await refused(['ms-MY', 'gone.xlsx'], /gone\.xlsx cannot be read: ENOENT/)
  await refused(['ms-MY', 'gone.csv'], /gone\.csv does not exist/)
  await refused(['ms-MY', 'broken.xlsx'], /cannot be read as a workbook: workbook: not a zip/)
  await refused(['zh-Hans', 'back.xlsx'], /has no sheet zh-Hans, only ms-MY: is it the zh-Hans request\?/)
  await refused(['ms-MY', 'instructions.csv'], /instructions\.csv: the sheet has no column "key", "language", "messages", "fingerprint", "your translation"/)
  await refused(['ms-MY', 'latin1.csv'], /latin1\.csv is not UTF-8 text/)
  await refused(['fr', 'back.xlsx'], /does not translate into fr/)
  assert.equal(readFileSync(join(dir, 'register.json'), 'utf8'), before)
})

test('the script exits 0 done, 1 refused and 2 for a usage error', (t) => {
  const dir = folder(t)
  const node = (/** @type {string[]} */ ...args) => spawnSync(process.execPath, [SCRIPT, ...args], { cwd: dir, encoding: 'utf8' })
  const done = node('refresh', ...ARGS, '--today', '2026-12-01')
  assert.equal(done.status, 0, done.stderr)
  assert.ok(existsSync(join(dir, 'register.json')))
  const refused = node('request', 'fr', 'out', ...ARGS)
  assert.equal(refused.status, 1)
  assert.match(refused.stderr, /translations: the register does not translate into fr/)
  const usage = node('refresh', 'extra')
  assert.equal(usage.status, 2)
  assert.match(usage.stderr, /refresh takes 0 argument[\s\S]*usage:/)
})

/**
 * Every file under a folder with its text, for a check that nothing was written.
 *
 * @param {string} dir
 * @returns {Record<string, string>}
 */
function snapshot(dir) {
  /** @type {Record<string, string>} */
  const files = {}
  for (const name of readdirSync(dir, { recursive: true, encoding: 'utf8' })) {
    const path = join(dir, name)
    if (statSync(path).isFile()) files[name] = readFileSync(path, 'utf8')
  }
  return files
}

test('a seed takes each row’s shipped draft as a machine translation and writes the tables; a second seed changes nothing; a draft missing writes nothing', async (t) => {
  const dir = folder(t)
  const drafts = (/** @type {string} */ english) => [
    { tool: 'finisher', tag: 'zh-Hans', texts: { 'language.label': '语言' }, madeFrom: { 'language.label': english } },
    { tool: 'finisher', tag: 'ms-MY', texts: { 'language.label': 'Bahasa' }, madeFrom: { 'language.label': 'Language' } },
  ]
  writeFileSync(join(dir, 'drafts.json'), JSON.stringify([{ ...drafts('Lang')[0], texts: {} }]))
  await assert.rejects(run(['seed', ...ARGS, '--drafts', 'drafts.json', '--today', '2026-12-03'], dir), (error) => error instanceof Refusal && /no draft for finisher:language.label/.test(error.message))
  assert.deepEqual(readdirSync(dir).sort(), ['drafts.json', 'sources.json'])

  writeFileSync(join(dir, 'drafts.json'), JSON.stringify(drafts('Lang')))
  const lines = await run(['seed', ...ARGS, '--drafts', 'drafts.json', '--today', '2026-12-03'], dir)
  assert.deepEqual(lines.slice(1), [
    'seed: finisher zh-Hans: 1 drafts taken, 1 of them made from English changed since; 0 rows already translated, kept',
    'seed: finisher ms-MY: 1 drafts taken, 0 of them made from English changed since; 0 rows already translated, kept',
    `tables: ${join(dir, 'tables')}: 6 written, 0 removed`,
  ])
  assert.deepEqual(register(dir).rows[0].translations['zh-Hans'], { text: '语言', status: 'outdated', reviewed: null, fingerprint: sha('Lang'), english: 'Lang' })
  const table = JSON.parse(readFileSync(join(dir, 'tables', 'finisher-student.ms-MY.json'), 'utf8'))
  assert.deepEqual([table.product, table.language, table.reviewed, table.messages], ['finisher-student', 'ms-MY', false, { 'language.label': { text: 'Bahasa', status: 'machine' } }])
  assert.deepEqual(JSON.parse(readFileSync(join(dir, 'tables', 'name-graphics.ms-MY.json'), 'utf8')).messages, {})

  const settled = snapshot(dir)
  writeFileSync(join(dir, 'drafts.json'), JSON.stringify(drafts('Language')))
  const again = await run(['seed', ...ARGS, '--drafts', 'drafts.json', '--today', '2026-12-04'], dir)
  assert.deepEqual(again.slice(1), [
    'seed: finisher zh-Hans: 0 drafts taken, 0 of them made from English changed since; 1 rows already translated, kept',
    'seed: finisher ms-MY: 0 drafts taken, 0 of them made from English changed since; 1 rows already translated, kept',
  ])
  assert.deepEqual({ ...snapshot(dir), 'drafts.json': '' }, { ...settled, 'drafts.json': '' })
})

test('draft gives machine drafts only to the rows its file names, unreviewed, writing the tables; a row translated is kept; a file out of step writes nothing (UVT-20)', async (t) => {
  const dir = folder(t)
  await assert.rejects(run(['draft', 'later.json', ...ARGS], dir), (error) => error instanceof Refusal && /does not exist: run refresh or seed/.test(error.message))
  await run(['refresh', ...ARGS, '--today', '2026-12-01'], dir)
  const before = snapshot(dir)

  await assert.rejects(run(['draft', 'later.json', ...ARGS], dir), (error) => error instanceof Refusal && /later\.json does not exist/.test(error.message))
  writeFileSync(join(dir, 'later.json'), JSON.stringify([]))
  await assert.rejects(run(['draft', 'later.json', ...ARGS], dir), (error) => error instanceof Refusal && /holds no drafts/.test(error.message))
  writeFileSync(join(dir, 'later.json'), JSON.stringify([{ tool: 'finisher', tag: 'zh-Hans', texts: { gone: '没了' }, madeFrom: { gone: 'Gone' } }]))
  await assert.rejects(run(['draft', 'later.json', ...ARGS], dir), (error) => error instanceof Refusal && /finisher:gone, which the register has no row for/.test(error.message))
  writeFileSync(join(dir, 'later.json'), JSON.stringify([{ tool: 'finisher', tag: 'zh-Hans', texts: { 'language.label': '语言', gone: null }, madeFrom: { 'language.label': 'Language' } }]))
  await assert.rejects(run(['draft', 'later.json', ...ARGS], dir), (error) => error instanceof Refusal && /has texts\.gone that is not text/.test(error.message))
  assert.deepEqual({ ...snapshot(dir), 'later.json': '' }, { ...before, 'later.json': '' })

  const later = [{ tool: 'finisher', tag: 'zh-Hans', texts: { 'language.label': '语言' }, madeFrom: { 'language.label': 'Language' } }]
  writeFileSync(join(dir, 'later.json'), JSON.stringify(later))
  const lines = await run(['draft', 'later.json', ...ARGS, '--today', '2026-12-11'], dir)
  assert.deepEqual(lines.slice(1), [
    'draft: finisher zh-Hans: 1 drafts taken, 0 of them made from English changed since; 0 rows already translated, kept',
    `tables: ${join(dir, 'tables')}: 2 written, 0 removed`,
  ])
  const row = register(dir).rows.find((/** @type {{ id: string }} */ each) => each.id === 'finisher:language.label')
  assert.deepEqual(row.translations, { 'zh-Hans': { text: '语言', status: 'machine', reviewed: null, fingerprint: sha('Language'), english: 'Language' } })
  const table = JSON.parse(readFileSync(join(dir, 'tables', 'finisher-student.zh-Hans.json'), 'utf8'))
  assert.equal(table.reviewed, false)

  const settled = snapshot(dir)
  writeFileSync(join(dir, 'later.json'), JSON.stringify([{ ...later[0], texts: { 'language.label': '另一个' } }]))
  const again = await run(['draft', 'later.json', ...ARGS, '--today', '2026-12-12'], dir)
  assert.deepEqual(again.slice(1), ['draft: finisher zh-Hans: 0 drafts taken, 0 of them made from English changed since; 1 rows already translated, kept'])
  assert.deepEqual({ ...snapshot(dir), 'later.json': '' }, { ...settled, 'later.json': '' })
})

test('draft replaces an unreviewed draft whose English the tool has since changed, in the register and its tables, and keeps a reviewed one (UVT-46)', async (t) => {
  const dir = folder(t)
  const drafts = (/** @type {string} */ text, /** @type {string} */ english) => JSON.stringify([{ tool: 'finisher', tag: 'zh-Hans', texts: { 'language.label': text }, madeFrom: { 'language.label': english } }])
  await run(['refresh', ...ARGS, '--today', '2026-12-01'], dir)
  writeFileSync(join(dir, 'later.json'), drafts('语言', 'Language'))
  await run(['draft', 'later.json', ...ARGS, '--today', '2026-12-11'], dir)

  writeFileSync(join(dir, 'sources.json'), JSON.stringify([source('language.label', 'Page language'), SOURCES[1]]))
  writeFileSync(join(dir, 'later.json'), drafts('页面语言', 'Page language'))
  const lines = await run(['draft', 'later.json', ...ARGS, '--today', '2026-12-24'], dir)
  assert.ok(lines.includes('draft: finisher zh-Hans: 1 drafts taken, 0 of them made from English changed since; 0 rows already translated, kept'))
  const row = () => register(dir).rows.find((/** @type {{ id: string }} */ each) => each.id === 'finisher:language.label')
  assert.deepEqual(row().translations, { 'zh-Hans': { text: '页面语言', status: 'machine', reviewed: null, fingerprint: sha('Page language'), english: 'Page language' } })
  const table = JSON.parse(readFileSync(join(dir, 'tables', 'finisher-student.zh-Hans.json'), 'utf8'))
  assert.equal(table.messages['language.label'].text, '页面语言')

  const reviewed = register(dir)
  reviewed.rows = reviewed.rows.map((/** @type {{ id: string, translations: Record<string, object> }} */ each) =>
    each.id === 'finisher:language.label' ? { ...each, translations: { 'zh-Hans': { ...each.translations['zh-Hans'], status: 'reviewed', reviewed: '2026-12-25' } } } : each)
  writeFileSync(join(dir, 'register.json'), JSON.stringify(reviewed))
  writeFileSync(join(dir, 'sources.json'), JSON.stringify([source('language.label', 'Language of the page'), SOURCES[1]]))
  writeFileSync(join(dir, 'later.json'), drafts('本页语言', 'Language of the page'))
  const kept = await run(['draft', 'later.json', ...ARGS, '--today', '2026-12-26'], dir)
  assert.ok(kept.includes('draft: finisher zh-Hans: 0 drafts taken, 0 of them made from English changed since; 1 rows already translated, kept'))
  assert.equal(row().translations['zh-Hans'].text, '页面语言')
  assert.equal(row().translations['zh-Hans'].reviewed, '2026-12-25')
})

test('check writes nothing: it passes tables as the register gives them, refuses one changed, missing or not the register’s, and reports the lag behind the tools without failing', async (t) => {
  const dir = folder(t)
  await run(['refresh', ...ARGS, '--today', '2026-12-01'], dir)
  assert.deepEqual(await run(['check', ...ARGS], dir), [
    `check: ${join(dir, 'register.json')}: sound, 2 rows; 6 tables, each as the register gives it`,
    "check: the register is in step with the tools' English",
  ])
  // Neither the register's layout nor the order of its members is lag: only its content is compared with the tools'.
  const laid = readFileSync(join(dir, 'register.json'), 'utf8')
  writeFileSync(join(dir, 'register.json'), JSON.stringify(Object.fromEntries(Object.entries(JSON.parse(laid)).reverse())))
  assert.equal((await run(['check', ...ARGS], dir))[1], "check: the register is in step with the tools' English")
  assert.match((await run(['refresh', ...ARGS, '--today', '2026-12-01'], dir))[0], /; unchanged$/)
  assert.equal(readFileSync(join(dir, 'register.json'), 'utf8'), laid)
  writeFileSync(join(dir, 'sources.json'), JSON.stringify([source('language.label', 'Page language'), SOURCES[1], source('title', 'Title')]))
  const before = snapshot(dir)
  const lag = await run(['check', ...ARGS, '--today', '2026-12-02'], dir)
  assert.equal(lag[1], "check: the register lags the tools' English: 1 to add, 0 to carry, 1 changed, 0 to drop; run refresh to take them in")
  assert.deepEqual(snapshot(dir), before)

  const table = join(dir, 'tables', 'name-graphics.zh-Hans.json')
  const text = readFileSync(table, 'utf8')
  writeFileSync(table, text.replace('"reviewed": false', '"reviewed": true'))
  const out = (/** @type {RegExp} */ why) => (/** @type {unknown} */ error) => error instanceof Refusal && /the tables are out of step with the register/.test(error.message) && why.test(error.message)
  await assert.rejects(run(['check', ...ARGS], dir), out(/name-graphics\.zh-Hans\.json differs from the register.*run refresh to write them$/))
  rmSync(table)
  await assert.rejects(run(['check', ...ARGS], dir), out(/name-graphics\.zh-Hans\.json is missing/))
  for (const name of ['.DS_Store', 'notes.txt', 'register.backup.json']) writeFileSync(join(dir, 'tables', name), 'mine')
  writeFileSync(join(dir, 'tables', 'name-graphics.fr.json'), '{}\n')
  await assert.rejects(run(['check', ...ARGS], dir), out(/is missing; .*name-graphics\.fr\.json is no table of the register: run refresh/))

  const mended = await run(['refresh', ...ARGS, '--today', '2026-12-02'], dir)
  assert.equal(mended.at(-1), `tables: ${join(dir, 'tables')}: 1 written, 1 removed`)
  assert.equal(readFileSync(table, 'utf8'), text)
  assert.ok(!existsSync(join(dir, 'tables', 'name-graphics.fr.json')))
  for (const name of ['.DS_Store', 'notes.txt', 'register.backup.json']) assert.equal(readFileSync(join(dir, 'tables', name), 'utf8'), 'mine')
  assert.equal((await run(['check', ...ARGS], dir))[1], "check: the register is in step with the tools' English")
})

test('check reports, without failing, a refresh the tools’ English now refuses, which every write still refuses', async (t) => {
  const dir = folder(t, [source('language.label', 'Language'), source('language.label', 'Language', { tool: 'name-graphics', products: ['name-graphics'] })])
  writeFileSync(join(dir, 'joins.json'), JSON.stringify({ 'shared:language.label': ['finisher:language.label', 'name-graphics:language.label'] }))
  await run(['refresh', ...ARGS, '--today', '2026-12-01'], dir)
  writeFileSync(join(dir, 'sources.json'), JSON.stringify([source('language.label', 'Page language'), source('language.label', 'Language', { tool: 'name-graphics', products: ['name-graphics'] })]))
  const before = snapshot(dir)
  const lines = await run(['check', ...ARGS], dir)
  assert.match(lines[1] ?? '', /^check: the register cannot be refreshed from the tools' English now, and every write refuses until it can: .*shared:language\.label holds two Englishes/)
  await assert.rejects(run(['refresh', ...ARGS], dir), (error) => error instanceof Refusal && /two Englishes/.test(error.message))
  assert.deepEqual(snapshot(dir), before)
})

test('a table whose file name differs only in case is replaced by the table, never removed after it', async (t) => {
  const dir = folder(t)
  await run(['refresh', ...ARGS, '--today', '2026-12-01'], dir)
  const right = join(dir, 'tables', 'finisher-staff.zh-Hans.json')
  const text = readFileSync(right, 'utf8')
  renameSync(right, join(dir, 'tables', 'finisher-staff.zh-hans.json'))
  await assert.rejects(run(['check', ...ARGS], dir), (error) => error instanceof Refusal && /finisher-staff\.zh-Hans\.json is missing.*finisher-staff\.zh-hans\.json is no table of the register/.test(error.message))
  await run(['refresh', ...ARGS, '--today', '2026-12-01'], dir)
  assert.ok(readdirSync(join(dir, 'tables')).includes('finisher-staff.zh-Hans.json'))
  assert.ok(!readdirSync(join(dir, 'tables')).includes('finisher-staff.zh-hans.json'))
  assert.equal(readFileSync(right, 'utf8'), text)
  assert.equal((await run(['check', ...ARGS], dir))[1], "check: the register is in step with the tools' English")
})

test('a request never goes into the register or its tables, nor a register where its tables go, whatever the spelling or link', async (t) => {
  const dir = folder(t)
  await run(['refresh', ...ARGS, '--today', '2026-12-01'], dir)
  const table = join(dir, 'tables', 'finisher-staff.zh-Hans.json')
  rmSync(table)
  symlinkSync(join(dir, 'tables'), join(dir, 'linked'))
  const before = snapshot(dir)
  const overlaps = (/** @type {string} */ what) => (/** @type {unknown} */ error) => error instanceof Refusal && error.message.includes(`is ${what} or inside it: ask into a folder of its own`)
  for (const into of [table, join(dir, 'linked', 'finisher-staff.zh-Hans.json'), join(dir, 'tables'), join(dir, 'linked')])
    await assert.rejects(run(['request', 'ms-MY', into, ...ARGS], dir), overlaps("the register's tables"))
  // Spellings the file system takes for the tables folder, where it takes them: on this Mac's, upper case and a long s.
  for (const spelling of ['TABLES', 'tableſ']) {
    if (!existsSync(join(dir, spelling))) {
      t.diagnostic(`this file system keeps "${spelling}" apart from "tables"`)
      continue
    }
    await assert.rejects(run(['request', 'ms-MY', join(dir, spelling, 'finisher-staff.zh-Hans.json'), ...ARGS], dir), overlaps("the register's tables"))
    await assert.rejects(run(['request', 'ms-MY', join(dir, spelling), ...ARGS], dir), overlaps("the register's tables"))
  }
  await assert.rejects(run(['request', 'ms-MY', join(dir, 'register.json', 'out'), ...ARGS], dir), overlaps('the register'))
  assert.deepEqual(snapshot(dir), before)
  assert.ok(!existsSync(table))

  // No tables folder yet: the names after the folder both share are compared in any case.
  const bare = folder(t)
  await run(['refresh', ...ARGS, '--today', '2026-12-01'], bare)
  rmSync(join(bare, 'tables'), { recursive: true })
  for (const into of [join(bare, 'Tables', 'out'), join(bare, 'tableſ', 'out')])
    await assert.rejects(run(['request', 'ms-MY', into, ...ARGS], bare), overlaps("the register's tables"))
  assert.deepEqual(readdirSync(bare).sort(), ['register.json', 'sources.json'])

  const empty = folder(t)
  for (const name of ['tables', 'Tables'])
    await assert.rejects(run(['refresh', '--sources', 'sources.json', '--register', name], empty), (error) => error instanceof Refusal && /is where its own tables go/.test(error.message))
  assert.deepEqual(readdirSync(empty), ['sources.json'])
})

test('a missing table whose name the file system takes for an entry that is no table is refused, never written over it', async (t) => {
  const dir = folder(t)
  await run(['refresh', ...ARGS, '--today', '2026-12-01'], dir)
  const right = join(dir, 'tables', 'finisher-staff.zh-Hans.json')
  const alias = join(dir, 'tables', 'finiſher-staff.zh-Hans.json')
  renameSync(right, alias)
  writeFileSync(alias, 'not a table\n')
  if (!existsSync(right)) {
    t.diagnostic('this file system keeps a long s apart from an s: nothing to refuse')
    return
  }
  const taken = (/** @type {unknown} */ error) => error instanceof Refusal && /finisher-staff\.zh-Hans\.json is missing, but the file system takes its name for .*no table of the register/.test(error.message)
  await assert.rejects(run(['check', ...ARGS], dir), taken)
  await assert.rejects(run(['refresh', ...ARGS, '--today', '2026-12-02'], dir), taken)
  assert.deepEqual(readdirSync(join(dir, 'tables')).filter((name) => name.startsWith('fini')).sort(), ['finisher-staff.ms-MY.json', 'finisher-student.ms-MY.json', 'finisher-student.zh-Hans.json', 'finiſher-staff.zh-Hans.json'])
  assert.equal(readFileSync(alias, 'utf8'), 'not a table\n')

  // The same entry under a second name, a stale table's: neither name nor its bytes may go.
  const second = join(dir, 'tables', 'finisher-staff.fr.json')
  linkSync(alias, second)
  const twice = (/** @type {unknown} */ error) => error instanceof Refusal && /finisher-staff\.zh-Hans\.json is missing, but the file system takes its name for .* an entry with more than one name/.test(error.message)
  await assert.rejects(run(['refresh', ...ARGS, '--today', '2026-12-02'], dir), twice)
  assert.equal(readFileSync(alias, 'utf8'), 'not a table\n')
  assert.equal(readFileSync(second, 'utf8'), 'not a table\n')
})

test('a table is compared byte for byte, and one that is a link is refused, never replaced by a file', async (t) => {
  const dir = folder(t)
  await run(['refresh', ...ARGS, '--today', '2026-12-01'], dir)
  const table = join(dir, 'tables', 'finisher-staff.zh-Hans.json')
  const text = readFileSync(table, 'utf8')
  writeFileSync(table, `\uFEFF${text}`)
  await assert.rejects(run(['check', ...ARGS], dir), (error) => error instanceof Refusal && /finisher-staff\.zh-Hans\.json differs from the register/.test(error.message))
  await run(['refresh', ...ARGS, '--today', '2026-12-01'], dir)
  assert.equal(readFileSync(table, 'utf8'), text)

  const elsewhere = join(dir, 'elsewhere.json')
  writeFileSync(elsewhere, 'not a table')
  rmSync(table)
  symlinkSync(elsewhere, table)
  const linked = (/** @type {unknown} */ error) => error instanceof Refusal && /finisher-staff\.zh-Hans\.json is named as a table but is a link/.test(error.message)
  await assert.rejects(run(['check', ...ARGS], dir), linked)
  await assert.rejects(run(['refresh', ...ARGS, '--today', '2026-12-02'], dir), linked)
  assert.ok(lstatSync(table).isSymbolicLink())
  assert.equal(readFileSync(elsewhere, 'utf8'), 'not a table')
})

test('no run writes inside a tool’s folder, by link, by a name in another case or by a name that starts with two dots', async (t) => {
  const dir = folder(t)
  /**
   * A path inside a tool's folder that nothing holds, removed after the test only if a run made it.
   *
   * @param {string} tool
   * @param {string} [prefix]
   */
  const fresh = (tool, prefix = '.uvt-never-written-') => {
    const name = `${prefix}${process.pid}-${randomUUID()}`
    const path = join(ROOT, tool, name)
    assert.ok(!existsSync(path))
    t.after(() => {
      if (existsSync(path)) rmSync(path, { recursive: true, force: true })
    })
    return path
  }
  const into = (/** @type {string} */ tool, /** @type {RegExp} */ what) => (/** @type {unknown} */ error) => error instanceof Refusal && what.test(error.message) && error.message.includes(`inside ${tool}/`)
  for (const tool of ['finisher', 'name-graphics']) {
    for (const inside of [fresh(tool), fresh(tool, '..')]) {
      await assert.rejects(run(['refresh', '--sources', 'sources.json', '--register', join(inside, 'register.json')], dir), into(tool, /the register would be written/))
      await assert.rejects(run(['seed', '--sources', 'sources.json', '--register', join(inside, 'register.json'), '--drafts', 'drafts.json'], dir), into(tool, /the register would be written/))
      assert.ok(!existsSync(inside))
    }
  }
  if (existsSync(join(ROOT, 'FINISHER'))) {
    const upper = fresh('finisher').replace(`${join(ROOT, 'finisher')}`, join(ROOT, 'FINISHER'))
    await assert.rejects(run(['refresh', '--sources', 'sources.json', '--register', join(upper, 'register.json')], dir), into('finisher', /the register would be written/))
    assert.ok(!existsSync(upper))
  }
  await run(['refresh', ...ARGS, '--today', '2026-12-01'], dir)
  const out = fresh('name-graphics')
  await assert.rejects(run(['request', 'ms-MY', out, ...ARGS], dir), into('name-graphics', /the request would be written/))
  assert.ok(!existsSync(out))
  symlinkSync(join(ROOT, 'finisher'), join(dir, 'linked'))
  const through = fresh('finisher')
  await assert.rejects(run(['request', 'ms-MY', join(dir, 'linked', through.slice(join(ROOT, 'finisher').length + 1)), ...ARGS], dir), into('finisher', /the request would be written/))
  assert.ok(!existsSync(through))
  // A link to a folder deep in a tool: its own parents are outside, the folder's are not.
  symlinkSync(join(ROOT, 'finisher', 'src'), join(dir, 'deep'))
  const deep = fresh(join('finisher', 'src'))
  const name = deep.slice(join(ROOT, 'finisher', 'src').length + 1)
  await assert.rejects(run(['request', 'ms-MY', join(dir, 'deep', name), ...ARGS], dir), into('finisher', /the request would be written/))
  await assert.rejects(run(['refresh', '--sources', 'sources.json', '--register', join(dir, 'deep', name, 'register.json')], dir), into('finisher', /the register would be written/))
  assert.ok(!existsSync(deep))
  // A link to nothing on the path: where it leads cannot be told.
  const nowhere = fresh('name-graphics')
  symlinkSync(nowhere, join(dir, 'nowhere'))
  await assert.rejects(run(['request', 'ms-MY', join(dir, 'nowhere', 'out'), ...ARGS], dir), (error) => error instanceof Refusal && /the request would be written in .*nowhere.*which leads nowhere/.test(error.message))
  assert.ok(!existsSync(nowhere))
})

test('the Finisher’s rows: the staff edition’s words in that edition alone, each row drawn into the video as it says, and a staff word or a row out of step named, not thrown', () => {
  const sheet = [
    { key: 'app.title.staff', where: 'heading', english: 'UoN Staff Video Finisher', notes: 'a name', drawn: false },
    // Each row as it says, never by its key: the flags here are not the old prefix list's.
    { key: 'titleCard.card.made', where: 'page', english: 'Made', notes: '', drawn: false },
    { key: 'titleCard.cardinal', where: 'drawn', english: 'Cardinal', notes: '', drawn: true },
    { key: 'closing.internalWords', where: 'drawn', english: 'Internal', notes: '', drawn: true },
  ]
  const { rows, notes } = finisherRows(sheet, ['app.title.staff'])
  assert.deepEqual(notes, [])
  assert.deepEqual(rows[0], { tool: 'finisher', key: 'app.title.staff', english: 'UoN Staff Video Finisher', products: ['finisher-staff'], where: 'heading', note: 'a name', drawn: false })
  assert.deepEqual(rows.map(({ products, drawn }) => [products.length, drawn]), [[1, false], [2, false], [2, true], [2, true]])
  const unsaid = sheet.map(({ drawn, ...row }, index) => (index === 0 ? row : { ...row, drawn: index === 1 ? 'yes' : drawn }))
  const out = finisherRows(unsaid, ['app.title.gone'])
  assert.deepEqual(out.notes, [
    "the Finisher's staff word app.title.gone is no message of its English table",
    "2 of the Finisher's rows, app.title.staff the first, do not say whether they are drawn into the video",
  ])
  assert.deepEqual(out.rows.map(({ drawn }) => drawn), [false, false, true, true])
})

/**
 * A Finisher of the test's own: four rows, and a filled sheet of three in two languages, `more` replacing any part.
 *
 * @param {Record<string, unknown>} [more]
 * @returns {import('./translations.mjs').Finisher}
 */
function fakeFinisher(more = {}) {
  const rows = [
    { key: 'app.title.staff', where: 'heading', english: 'Staff Finisher', notes: '', drawn: false },
    { key: 'language.label', where: 'switcher', english: 'Language', notes: '', drawn: false },
    { key: 'closing.internalWords', where: 'drawn', english: 'Internal', notes: '', drawn: true },
    { key: 'titleCard.card.made', where: 'drawn', english: 'Made', notes: '', drawn: true },
  ]
  const filled = [
    ['key', 'where it shows on the page', 'English', 'notes', 'Chinese (Simplified)', 'Bahasa Malaysia'],
    ['app.title.staff', 'heading', 'Staff Finisher', '', '教职员工', 'Kakitangan'],
    ['language.label', 'switcher', 'Lang', 'a "quoted", note', '语言', 'Bahasa'],
    ['closing.internalWords', 'drawn', 'Internal', '', '内部', 'Dalaman'],
  ]
  const cell = (/** @type {string} */ text) => (/[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text)
  return {
    sheet: async () => ({ sheetRows: () => rows }),
    staff: async () => ['app.title.staff'],
    filled: (/** @type {string} */ path) => (path === 'reviews/2026-10-18/VH-105-strings-filled.csv' ? `\uFEFF${filled.map((row) => row.map(cell).join(',')).join('\r\n')}\r\n` : null),
    ...more,
  }
}

test('the Finisher’s rows and drafts are read through one adapter: each filled-sheet row a draft in each language with the English it was made from, both from the frozen filled sheet, any fault in reading it a refusal', async () => {
  const { rows, notes } = await finisherSources(fakeFinisher())
  assert.deepEqual(notes, [])
  assert.deepEqual(rows.map(({ key, products, drawn }) => [key, products.length, drawn]), [['app.title.staff', 1, false], ['language.label', 2, false], ['closing.internalWords', 2, true], ['titleCard.card.made', 2, true]])
  const drafts = await finisherDrafts(['zh-Hans', 'ms-MY'], fakeFinisher())
  assert.deepEqual(drafts.map(({ tool, tag, texts }) => [tool, tag, Object.fromEntries(texts)]), [
    ['finisher', 'zh-Hans', { 'app.title.staff': '教职员工', 'language.label': '语言', 'closing.internalWords': '内部' }],
    ['finisher', 'ms-MY', { 'app.title.staff': 'Kakitangan', 'language.label': 'Bahasa', 'closing.internalWords': 'Dalaman' }],
  ])
  assert.deepEqual(Object.fromEntries(drafts[0]?.madeFrom ?? []), { 'app.title.staff': 'Staff Finisher', 'language.label': 'Lang', 'closing.internalWords': 'Internal' })

  const refused = (/** @type {RegExp} */ why) => (/** @type {unknown} */ error) => error instanceof Refusal && why.test(error.message)
  const broken = () => {
    throw new Error('the sheet broke')
  }
  const sheetText = /** @type {(path: string) => string} */ (fakeFinisher().filled)
  const withSheet = (/** @type {(text: string) => string} */ change) => fakeFinisher({ filled: (/** @type {string} */ path) => change(sheetText(path)) })
  await assert.rejects(finisherSources(fakeFinisher({ sheet: async () => ({ sheetRows: broken }) })), refused(/the Finisher's rows cannot be read: the sheet broke/))
  await assert.rejects(finisherSources(fakeFinisher({ sheet: async () => broken() })), refused(/the Finisher's rows cannot be read: the sheet broke/))
  await assert.rejects(finisherSources(fakeFinisher({ staff: async () => 'app.title.staff' })), refused(/STAFF_ONLY_KEYS is not a list of keys/))
  await assert.rejects(finisherDrafts(['fr'], fakeFinisher()), refused(/has no column for fr/))
  await assert.rejects(finisherDrafts(['zh-Hans'], fakeFinisher({ filled: () => null })), refused(/filled sheet reviews\/2026-10-18\/VH-105-strings-filled\.csv does not exist/))
  await assert.rejects(finisherDrafts(['ms-MY'], withSheet((text) => text.replace('Bahasa Malaysia', 'Malay'))), refused(/has no "key" or "Bahasa Malaysia" column/))
  await assert.rejects(finisherDrafts(['zh-Hans'], withSheet((text) => text.replace('English', 'Inggeris'))), refused(/has no "key" or "English" column/))
  await assert.rejects(finisherDrafts(['zh-Hans'], withSheet((text) => `${text}language.label,x,y,,z,w\r\n`)), refused(/holds language\.label twice/))
  await assert.rejects(finisherDrafts(['zh-Hans'], fakeFinisher({ filled: broken })), refused(/the Finisher's drafts cannot be read: the sheet broke/))
})

test('a seed from the filled sheet refuses, writing nothing, where the sheet has no draft for one of the Finisher’s rows', async (t) => {
  const dir = folder(t, (await finisherSources(fakeFinisher())).rows)
  const drafts = await finisherDrafts(['zh-Hans', 'ms-MY'], fakeFinisher())
  writeFileSync(join(dir, 'drafts.json'), JSON.stringify(drafts.map(({ texts, madeFrom, ...rest }) => ({ ...rest, texts: Object.fromEntries(texts), madeFrom: Object.fromEntries(madeFrom) }))))
  await assert.rejects(run(['seed', ...ARGS, '--drafts', 'drafts.json', '--today', '2026-12-03'], dir), (error) => error instanceof Refusal && /zh-Hans has no draft for finisher:titleCard\.card\.made/.test(error.message))
  assert.deepEqual(readdirSync(dir).sort(), ['drafts.json', 'sources.json'])
})

test('Name Graphics’ rows: each in its one product with its own drawn mark, and a row the register cannot take named, not thrown', () => {
  const sheet = [
    { key: 'app.title', where: 'heading', english: 'Video Name Graphics', notes: 'a name', drawn: false },
    { key: 'graphic.label', where: 'drawn', english: 'Speaker', notes: '', drawn: true },
  ]
  const { rows, notes } = nameGraphicsRows(sheet)
  assert.deepEqual(notes, [])
  assert.deepEqual(rows, [
    { tool: 'name-graphics', key: 'app.title', english: 'Video Name Graphics', products: ['name-graphics'], where: 'heading', note: 'a name', drawn: false },
    { tool: 'name-graphics', key: 'graphic.label', english: 'Speaker', products: ['name-graphics'], where: 'drawn', note: '', drawn: true },
  ])
  const broken = nameGraphicsRows([{ key: 'a', where: 'w', english: 'A', notes: '' }, { key: 'b', where: 'w', english: 2, notes: '', drawn: false }, null, ...sheet])
  assert.deepEqual(broken.notes, [
    "Name Graphics' row a in its src/i18n/sheet.ts has no drawn mark, true or false",
    "Name Graphics' row b in its src/i18n/sheet.ts is not { key, where, english, notes, drawn }",
    "Name Graphics' row 3 in its src/i18n/sheet.ts is not { key, where, english, notes, drawn }",
  ])
  assert.equal(broken.rows.length, 2)
  assert.deepEqual(nameGraphicsRows('rows').notes, ["Name Graphics' sheetRows() is not a list of rows"])
})

test('Name Graphics’ rows are read through one adapter, any fault in reading them a refusal; its own sheet gives every message of its English table', async () => {
  const { rows, notes } = await nameGraphicsSources({ rows: async () => [{ key: 'app.title', where: 'heading', english: 'Video Name Graphics', notes: '', drawn: false }] })
  assert.deepEqual([rows.map(({ key }) => key), notes], [['app.title'], []])
  await assert.rejects(nameGraphicsSources({ rows: async () => { throw new Error('the sheet broke') } }), (error) => error instanceof Refusal && /Name Graphics' rows cannot be read: the sheet broke/.test(error.message))
  const real = await nameGraphicsSources()
  assert.deepEqual(real.notes, [])
  const { module } = await runnerImport('/shared/i18n/messages.ts', { root: ROOT, configFile: false, logLevel: 'error' })
  const { enGB } = (await runnerImport('/src/i18n/en-GB.ts', { root: join(ROOT, 'name-graphics'), configFile: false, logLevel: 'error' })).module
  assert.deepEqual(real.rows.map(({ key, english }) => [key, english]), module.messagesOf(enGB).map((/** @type {{ key: string, english: string }} */ { key, english }) => [key, english]))
})

test('a join makes one row of a Finisher message and a Name Graphics one with the same English: the Finisher’s translation carried, written into both tools’ tables under each one’s key', async (t) => {
  const dir = folder(t, [source('language.label', 'Page language'), source('language.label', 'Page language', { tool: 'name-graphics', products: ['name-graphics'] })])
  writeFileSync(join(dir, 'drafts.json'), JSON.stringify([{ tool: 'finisher', tag: 'zh-Hans', texts: { 'language.label': '页面语言' }, madeFrom: { 'language.label': 'Page language' } }]))
  // Seeded apart first, as the register was before Name Graphics joined: the Finisher's row alone translated.
  writeFileSync(join(dir, 'apart.json'), JSON.stringify([source('language.label', 'Page language')]))
  await run(['seed', '--sources', 'apart.json', '--register', 'register.json', '--joins', 'joins.json', '--drafts', 'drafts.json', '--today', '2026-12-03'], dir)
  writeFileSync(join(dir, 'joins.json'), JSON.stringify({ 'shared:language.label': ['finisher:language.label', 'name-graphics:language.label'] }))
  const lines = await run(['refresh', ...ARGS, '--today', '2026-12-09'], dir)
  assert.match(lines[0] ?? '', /: 1 rows; 0 added, 1 carried, 0 changed, 0 dropped$/)
  const [row] = register(dir).rows
  assert.equal(register(dir).rows.length, 1)
  assert.equal(row.id, 'shared:language.label')
  assert.deepEqual(row.uses.map((/** @type {{ tool: string }} */ use) => use.tool), ['finisher', 'name-graphics'])
  assert.equal(row.changed, '2026-12-03')
  assert.equal(row.translations['zh-Hans'].text, '页面语言')
  const table = (/** @type {string} */ name) => JSON.parse(readFileSync(join(dir, 'tables', name), 'utf8')).messages
  assert.deepEqual(table('name-graphics.zh-Hans.json'), { 'language.label': { text: '页面语言', status: 'machine' } })
  assert.deepEqual(table('finisher-staff.zh-Hans.json'), table('name-graphics.zh-Hans.json'))
  // A join whose two Englishes differ is refused, nothing written.
  writeFileSync(join(dir, 'sources.json'), JSON.stringify([source('language.label', 'Page language'), source('language.label', 'Language', { tool: 'name-graphics', products: ['name-graphics'] })]))
  const before = readFileSync(join(dir, 'register.json'), 'utf8')
  await assert.rejects(run(['refresh', ...ARGS], dir), (error) => error instanceof Refusal && /holds two Englishes/.test(error.message))
  assert.equal(readFileSync(join(dir, 'register.json'), 'utf8'), before)
})

test('Name Graphics’ drafts come from the frozen snapshot of VNG-4’s tables, one set per language; a snapshot missing, of another tool’s or short of a language is refused', (t) => {
  const real = nameGraphicsDrafts(['zh-Hans', 'ms-MY'])
  assert.deepEqual(real.map(({ tool, tag, texts, madeFrom }) => [tool, tag, texts.size, madeFrom.size]), [['name-graphics', 'zh-Hans', 11, 11], ['name-graphics', 'ms-MY', 11, 11]])
  assert.equal(real[0]?.madeFrom.get('language.switched'), 'Page language: {name}.')
  const dir = mkdtempSync(join(tmpdir(), 'uvt-translations-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const at = (/** @type {string} */ name, /** @type {unknown} */ value) => {
    writeFileSync(join(dir, name), JSON.stringify(value))
    return join(dir, name)
  }
  const one = (/** @type {string} */ tool, /** @type {string} */ tag) => ({ tool, tag, texts: { 'app.title': 'x' }, madeFrom: { 'app.title': 'Video Name Graphics' } })
  const refused = (/** @type {RegExp} */ pattern) => (/** @type {unknown} */ error) => error instanceof Refusal && pattern.test(error.message)
  assert.throws(() => nameGraphicsDrafts(['zh-Hans'], join(dir, 'none.json')), refused(/drafts .*none\.json do not exist/))
  assert.throws(() => nameGraphicsDrafts(['zh-Hans'], at('other.json', [one('finisher', 'zh-Hans')])), refused(/holds finisher's drafts, not Name Graphics' alone/))
  assert.throws(() => nameGraphicsDrafts(['zh-Hans', 'ms-MY'], at('short.json', [one('name-graphics', 'zh-Hans')])), refused(/holds no drafts for ms-MY/))
  assert.throws(() => nameGraphicsDrafts(['zh-Hans'], at('twice.json', [one('name-graphics', 'zh-Hans'), one('name-graphics', 'zh-Hans')])), refused(/more than one set of drafts for zh-Hans/))
  assert.throws(() => nameGraphicsDrafts(['zh-Hans'], at('shape.json', { tool: 'name-graphics' })), refused(/is not a list of drafts/))
  assert.throws(() => nameGraphicsDrafts(['zh-Hans'], dir), refused(/cannot be read: .*EISDIR/))
})

test('a joined Name Graphics row the register cannot take is named where it is wrong: check says so and passes, every write refuses naming Name Graphics’ sheet', async (t) => {
  const dir = folder(t, [source('language.label', 'Language'), source('app.title.staff', 'Staff Finisher', { products: ['finisher-staff'] }), source('closing.internalWords', 'Internal', { drawn: true }), source('titleCard.card.made', 'Made', { drawn: true })])
  await run(['refresh', ...ARGS, '--today', '2026-12-03'], dir)
  writeFileSync(join(dir, 'joins.json'), JSON.stringify({ 'shared:language.label': ['finisher:language.label', 'name-graphics:language.label'] }))
  const tools = { finisher: fakeFinisher(), nameGraphics: { rows: async () => [{ key: 'language.label', where: 'w', english: 'Language', notes: '', drawn: 'no' }] } }
  const without = ['--register', 'register.json', '--joins', 'joins.json']
  const lines = await run(['check', ...without], dir, tools)
  assert.equal(lines[1], "check: Name Graphics' row language.label in its src/i18n/sheet.ts has no drawn mark, true or false: every write refuses until it is mended")
  assert.match(lines[2] ?? '', /cannot be refreshed .*the join shared:language\.label names name-graphics:language\.label, which no tool gives/)
  const before = readFileSync(join(dir, 'register.json'), 'utf8')
  await assert.rejects(run(['refresh', ...without], dir, tools), (error) => error instanceof Refusal && /row language\.label in its src\/i18n\/sheet\.ts has no drawn mark.*Name Graphics' rows in its src\/i18n\/sheet\.ts/.test(error.message))
  assert.equal(readFileSync(join(dir, 'register.json'), 'utf8'), before)
})

test('a seed reads both tools and Name Graphics’ snapshot: its own rows take the snapshot’s drafts, a joined row the Finisher’s, which was seeded first', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'uvt-translations-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  writeFileSync(join(dir, 'joins.json'), JSON.stringify({ 'shared:language.label': ['finisher:language.label', 'name-graphics:language.label'] }))
  // The fake Finisher, its filled sheet giving its fourth message a draft too, so each of its rows has one.
  const sheetText = /** @type {(path: string) => string | null} */ (fakeFinisher().filled)
  const finisher = fakeFinisher({
    filled: (/** @type {string} */ path) => {
      const text = sheetText(path)
      return text === null ? null : `${text}titleCard.card.made,drawn,Made,,制作,Dibuat\r\n`
    },
  })
  const nameGraphics = {
    rows: async () => [
      { key: 'language.label', where: 'buttons', english: 'Language', notes: '', drawn: false },
      { key: 'lede.empty', where: 'content', english: 'Empty', notes: '', drawn: false },
    ],
  }
  const drafts = (/** @type {string} */ label, /** @type {string} */ empty) => ({ 'language.label': label, 'lede.empty': empty })
  const madeFrom = { 'language.label': 'Language', 'lede.empty': 'Empty' }
  writeFileSync(join(dir, 'snapshot.json'), JSON.stringify([
    { tool: 'name-graphics', tag: 'zh-Hans', texts: drafts('名图语言', '空'), madeFrom },
    { tool: 'name-graphics', tag: 'ms-MY', texts: drafts('Bahasa NG', 'Kosong'), madeFrom },
  ]))
  const lines = await run(['seed', '--register', 'register.json', '--joins', 'joins.json', '--today', '2026-12-09'], dir, { finisher, nameGraphics, snapshot: join(dir, 'snapshot.json') })
  assert.ok(lines.includes('seed: name-graphics zh-Hans: 1 drafts taken, 0 of them made from English changed since; 1 rows already translated, kept'), lines.join('\n'))
  const made = /** @type {import('../shared/i18n/register').Register} */ (register(dir))
  const row = (/** @type {string} */ id) => made.rows.find((each) => each.id === id)
  assert.deepEqual(made.rows.map(({ id }) => id), ['finisher:app.title.staff', 'shared:language.label', 'finisher:closing.internalWords', 'finisher:titleCard.card.made', 'name-graphics:lede.empty'])
  assert.deepEqual([row('shared:language.label')?.translations['zh-Hans']?.text, row('shared:language.label')?.translations['ms-MY']?.text], ['语言', 'Bahasa'])
  assert.deepEqual([row('name-graphics:lede.empty')?.translations['zh-Hans']?.text, row('name-graphics:lede.empty')?.translations['ms-MY']?.text], ['空', 'Kosong'])
  const table = JSON.parse(readFileSync(join(dir, 'tables', 'name-graphics.zh-Hans.json'), 'utf8'))
  assert.deepEqual(Object.keys(table.messages), ['language.label', 'lede.empty'])
  // A snapshot of the wrong tool is refused, nothing written.
  const before = readFileSync(join(dir, 'register.json'), 'utf8')
  writeFileSync(join(dir, 'snapshot.json'), JSON.stringify([{ tool: 'finisher', tag: 'zh-Hans', texts: {}, madeFrom: {} }]))
  await assert.rejects(run(['seed', '--register', 'register.json', '--joins', 'joins.json'], dir, { finisher, nameGraphics, snapshot: join(dir, 'snapshot.json') }), (error) => error instanceof Refusal && /holds finisher's drafts/.test(error.message))
  assert.equal(readFileSync(join(dir, 'register.json'), 'utf8'), before)
})
