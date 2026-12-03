// Tests for the translation register's commands (UVT-4), run by `node --test` in the root gate: the command line,
// a refresh writing and rewriting a register, a request refreshing first so a reviewed row whose English has changed
// is asked for, and each refusal writing nothing.
import { Buffer } from 'node:buffer'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, symlinkSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { commit, parseArgs, Refusal, ROOT, run, stage, UsageError, writeNew } from './translations.mjs'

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

test('the command line: two commands, their arguments, and four options each given once', () => {
  assert.deepEqual(parseArgs(['refresh', '--sources', 's.json']), { command: 'refresh', positional: [], options: { sources: 's.json' } })
  assert.deepEqual(parseArgs(['request', 'zh-Hans', 'out', '--sources', 's.json', '--today', '2026-12-03']), {
    command: 'request',
    positional: ['zh-Hans', 'out'],
    options: { sources: 's.json', today: '2026-12-03' },
  })
  assert.throws(() => parseArgs([]), UsageError)
  assert.throws(() => parseArgs(['merge', '--sources', 's']), /no command "merge"/)
  assert.throws(() => parseArgs(['refresh', 'x', '--sources', 's']), /refresh takes 0 argument/)
  assert.throws(() => parseArgs(['request', 'zh-Hans', '--sources', 's']), /request takes 2 argument/)
  assert.throws(() => parseArgs(['refresh', '--source', 's']), /unknown option --source/)
  assert.throws(() => parseArgs(['refresh', '--sources']), /--sources needs a value/)
  assert.throws(() => parseArgs(['refresh', '--sources', 'a', '--sources', 'b']), /--sources is given twice/)
  assert.throws(() => parseArgs(['refresh']), /needs --sources/)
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

test('the script exits 0 done, 1 refused and 2 for a usage error', (t) => {
  const dir = folder(t)
  const node = (/** @type {string[]} */ ...args) => spawnSync(process.execPath, [SCRIPT, ...args], { cwd: dir, encoding: 'utf8' })
  const done = node('refresh', ...ARGS, '--today', '2026-12-01')
  assert.equal(done.status, 0, done.stderr)
  assert.ok(existsSync(join(dir, 'register.json')))
  const refused = node('request', 'fr', 'out', ...ARGS)
  assert.equal(refused.status, 1)
  assert.match(refused.stderr, /translations: the register does not translate into fr/)
  const usage = node('refresh')
  assert.equal(usage.status, 2)
  assert.match(usage.stderr, /needs --sources[\s\S]*usage:/)
})
