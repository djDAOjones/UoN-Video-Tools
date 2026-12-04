// The zip module (UVT-11, step 6): what it writes it reads back whole, the
// same entries and date giving the same bytes on any machine; it reads
// Info-ZIP's own zips, as the Finisher's packages are made, and an archive
// with data descriptors with or without their signature; and it refuses a
// name that would not unpack to a path of its own on every system, and an
// archive it cannot read whole within its limits, rather than reading part of
// it.
import assert from 'node:assert/strict'
import { Buffer } from 'node:buffer'
import { execFileSync } from 'node:child_process'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { crc32, deflateRawSync } from 'node:zlib'
import { clashingName, dosDateTime, readZip, safeName, writeZip } from './zip.mjs'

/** @typedef {import('./zip.mjs').ZipEntry} ZipEntry */

const ZIP_MODULE = fileURLToPath(new URL('./zip.mjs', import.meta.url))

/** A time in December 2026, as the packages are dated. */
const DATE = new Date(Date.UTC(2026, 11, 4, 13, 56, 31))

/** Files of every kind the packages carry: text, a name in Chinese, an empty file, bytes that are not text. */
const ENTRIES = [
  { name: 'README.txt', data: Buffer.from('UoN Video Tools\n', 'utf8') },
  { name: 'play_57302-uon-staff-video-tools/index.html', data: Buffer.from('<!doctype html>\n<p>中文</p>\n'.repeat(100), 'utf8') },
  { name: '文件/空.txt', data: Buffer.alloc(0) },
  { name: 'bytes.bin', data: Buffer.from([0, 1, 2, 127, 128, 254, 255]) },
]

/** The same as pairs of name and bytes in base64, for a deep comparison. */
const pairs = (/** @type {ZipEntry[]} */ entries) => entries.map(({ name, data }) => [name, data.toString('base64')])

/** a.txt and b.txt as the Info-ZIP fixtures below hold them. */
const AB = [
  { name: 'a.txt', data: Buffer.from('a\n') },
  { name: 'b.txt', data: Buffer.from(`${'b'.repeat(40)}\n`) },
]

/**
 * Info-ZIP's zips of AB: written to a file with `zip -X`, a.txt stored and
 * b.txt deflated; with its extra fields kept; and piped from `zip -`, each
 * deflated with a data descriptor after it, its signature included.
 */
const INFO_ZIP = {
  file: 'UEsDBAoAAAAAANB6hF0HoerdAgAAAAIAAAAFAAAAYS50eHRhClBLAwQUAAAACADQeoRdOaUauQcAAAApAAAABQAAAGIudHh0S0oiDnABAFBLAQIeAwoAAAAAANB6hF0HoerdAgAAAAIAAAAFAAAAAAAAAAEAAACkgQAAAABhLnR4dFBLAQIeAxQAAAAIANB6hF05pRq5BwAAACkAAAAFAAAAAAAAAAEAAACkgSUAAABiLnR4dFBLBQYAAAAAAgACAGYAAABPAAAAAAA=',
  extras:
    'UEsDBAoAAAAAANB6hF0HoerdAgAAAAIAAAAFABwAYS50eHRVVAkAA7faEmu32hJrdXgLAAEE9QEAAAQAAAAAYQpQSwMEFAAAAAgA0HqEXTmlGrkHAAAAKQAAAAUAHABiLnR4dFVUCQADt9oSa7faEmt1eAsAAQT1AQAABAAAAABLSiIOcAEAUEsBAh4DCgAAAAAA0HqEXQeh6t0CAAAAAgAAAAUAGAAAAAAAAQAAAKSBAAAAAGEudHh0VVQFAAO32hJrdXgLAAEE9QEAAAQAAAAAUEsBAh4DFAAAAAgA0HqEXTmlGrkHAAAAKQAAAAUAGAAAAAAAAQAAAKSBQQAAAGIudHh0VVQFAAO32hJrdXgLAAEE9QEAAAQAAAAAUEsFBgAAAAACAAIAlgAAAIcAAAAAAA==',
  piped:
    'UEsDBBQACAAIANB6hF0AAAAAAAAAAAIAAAAFABwAYS50eHRVVAkAA7faEmu32hJrdXgLAAEE9QEAAAQAAAAAS+QCAFBLBwgHoerdBAAAAAIAAABQSwMEFAAIAAgA0HqEXQAAAAAAAAAAKQAAAAUAHABiLnR4dFVUCQADt9oSa7faEmt1eAsAAQT1AQAABAAAAABLSiIOcAEAUEsHCDmlGrkHAAAAKQAAAFBLAQIeAxQACAAIANB6hF0HoerdBAAAAAIAAAAFABgAAAAAAAEAAACkgQAAAABhLnR4dFVUBQADt9oSa3V4CwABBPUBAAAEAAAAAFBLAQIeAxQACAAIANB6hF05pRq5BwAAACkAAAAFABgAAAAAAAEAAACkgVMAAABiLnR4dFVUBQADt9oSa3V4CwABBPUBAAAEAAAAAFBLBQYAAAAAAgACAJYAAACpAAAAAAA=',
}

/**
 * A zip built by hand, field by field, for what the writer never makes: each
 * file stored or deflated, any bytes after its stream, an extra field, and a
 * data descriptor with its signature or without.
 *
 * @param {ZipEntry[]} files the files
 * @param {{ stored?: boolean, described?: boolean, signature?: boolean, extra?: Buffer, trailing?: Buffer }} [how] how each is written
 * @returns {Buffer} the archive
 */
const handMade = (files, { stored = false, described = false, signature = true, extra = Buffer.alloc(0), trailing = Buffer.alloc(0) } = {}) => {
  /** @type {Buffer[]} */
  const records = []
  /** @type {Buffer[]} */
  const centrals = []
  let offset = 0
  for (const { name, data } of files) {
    const path = Buffer.from(name, 'utf8')
    const packed = Buffer.concat([stored ? data : deflateRawSync(data), trailing])
    const crc = crc32(data)
    const flags = described ? 0x0808 : 0x0800
    const local = Buffer.alloc(30)
    local.writeUInt32LE(0x04034b50, 0)
    local.writeUInt16LE(20, 4)
    local.writeUInt16LE(flags, 6)
    local.writeUInt16LE(stored ? 0 : 8, 8)
    if (!described) {
      local.writeUInt32LE(crc, 14)
      local.writeUInt32LE(packed.length, 18)
      local.writeUInt32LE(data.length, 22)
    }
    local.writeUInt16LE(path.length, 26)
    local.writeUInt16LE(extra.length, 28)
    const descriptor = Buffer.alloc(signature ? 16 : 12)
    const d = signature ? 4 : 0
    if (signature) descriptor.writeUInt32LE(0x08074b50, 0)
    descriptor.writeUInt32LE(crc, d)
    descriptor.writeUInt32LE(packed.length, d + 4)
    descriptor.writeUInt32LE(data.length, d + 8)
    const record = Buffer.concat([local, path, extra, packed, ...(described ? [descriptor] : [])])
    const central = Buffer.alloc(46)
    central.writeUInt32LE(0x02014b50, 0)
    central.writeUInt16LE(20, 4)
    central.writeUInt16LE(20, 6)
    central.writeUInt16LE(flags, 8)
    central.writeUInt16LE(stored ? 0 : 8, 10)
    central.writeUInt32LE(crc, 16)
    central.writeUInt32LE(packed.length, 20)
    central.writeUInt32LE(data.length, 24)
    central.writeUInt16LE(path.length, 28)
    central.writeUInt16LE(extra.length, 30)
    central.writeUInt32LE(offset, 42)
    records.push(record)
    centrals.push(central, path, extra)
    offset += record.length
  }
  const directory = Buffer.concat(centrals)
  const end = Buffer.alloc(22)
  end.writeUInt32LE(0x06054b50, 0)
  end.writeUInt16LE(files.length, 8)
  end.writeUInt16LE(files.length, 10)
  end.writeUInt32LE(directory.length, 12)
  end.writeUInt32LE(offset, 16)
  return Buffer.concat([...records, directory, end])
}

/**
 * Where each entry's local and central header starts in a zip, and its end record.
 *
 * @param {Buffer} zip the archive
 * @returns {{ local: number[], central: number[], end: number }} the offsets
 */
const headers = (zip) => {
  const end = zip.length - 22
  const at = { local: /** @type {number[]} */ ([]), central: /** @type {number[]} */ ([]), end }
  for (let c = zip.readUInt32LE(end + 16); c < end; c += 46 + zip.readUInt16LE(c + 28) + zip.readUInt16LE(c + 30) + zip.readUInt16LE(c + 32)) {
    at.central.push(c)
    at.local.push(zip.readUInt32LE(c + 42))
  }
  return at
}

/**
 * A copy of a zip changed by `change`, given its bytes and its headers' offsets.
 *
 * @param {Buffer} zip the archive
 * @param {(zip: Buffer, at: { local: number[], central: number[], end: number }) => void} change the change
 * @returns {Buffer} the changed copy
 */
const changed = (zip, change) => {
  const copy = Buffer.from(zip)
  change(copy, headers(copy))
  return copy
}

test('what it writes it reads back whole, in order, and the same entries and date give the same bytes', () => {
  const zip = writeZip(ENTRIES, DATE)
  assert.deepEqual(pairs(readZip(zip)), pairs(ENTRIES))
  assert.ok(writeZip(ENTRIES, DATE).equals(zip))
  assert.ok(!writeZip(ENTRIES, new Date(Date.UTC(2026, 11, 5))).equals(zip), 'the date is in the bytes')
  assert.deepEqual(readZip(writeZip([], DATE)), [])
  // A name is read as written, a leading U+FEFF kept.
  assert.deepEqual(pairs(readZip(writeZip([{ name: '\ufeffa.txt', data: Buffer.from('x') }], DATE))), [['\ufeffa.txt', 'eA==']])
  // Each name is flagged UTF-8 and each file deflated, but an empty one stored, its data no bytes at all.
  const at = headers(zip)
  assert.deepEqual(
    at.local.map((l) => [zip.readUInt16LE(l + 6), zip.readUInt16LE(l + 8)]),
    [
      [0x0800, 8],
      [0x0800, 8],
      [0x0800, 0],
      [0x0800, 8],
    ],
  )
  assert.equal(zip.readUInt32LE(at.central[2] + 20), 0)
  assert.throws(() => writeZip(/** @type {ZipEntry[]} */ (new Array(0xffff)), DATE), /65535 entries is more than a zip without zip64 holds/)
})

test('each entry is dated in UTC to the even second, so the same commit packs to the same bytes in any time zone', () => {
  const { time, day } = dosDateTime(DATE)
  assert.equal(time, (13 << 11) | (56 << 5) | 15)
  assert.equal(day, ((2026 - 1980) << 9) | (12 << 5) | 4)
  const zip = writeZip(ENTRIES.slice(0, 1), DATE)
  assert.equal(zip.readUInt16LE(10), time)
  assert.equal(zip.readUInt16LE(12), day)
  const script = `import { writeZip } from ${JSON.stringify(ZIP_MODULE)}; process.stdout.write(writeZip([{ name: 'a.txt', data: Buffer.from('a') }], new Date(${DATE.getTime()})).toString('hex'))`
  const bytes = ['UTC', 'America/New_York', 'Asia/Shanghai'].map((TZ) =>
    execFileSync(process.execPath, ['--input-type=module', '-e', script], { env: { ...process.env, TZ }, encoding: 'utf8' }),
  )
  assert.equal(new Set(bytes).size, 1, 'the same bytes in three time zones')
  assert.deepEqual(dosDateTime(new Date(Date.UTC(1970, 0, 1))), { time: 0, day: (1 << 5) | 1 })
  assert.throws(() => dosDateTime(new Date(Date.UTC(2108, 0, 1))), /2108 is after 2107/)
  assert.throws(() => dosDateTime(new Date(Number.NaN)), /not a date/)
})

test("it reads Info-ZIP's zips, stored and deflated, extra fields or none, and data descriptors with their signature or without", () => {
  for (const [kind, base64] of Object.entries(INFO_ZIP)) assert.deepEqual(pairs(readZip(Buffer.from(base64, 'base64'))), pairs(AB), kind)
  // Info-ZIP's piped zip really has the descriptors it is here for.
  const piped = Buffer.from(INFO_ZIP.piped, 'base64')
  assert.ok(headers(piped).local.every((l) => (piped.readUInt16LE(l + 6) & 0x0008) !== 0))
  for (const signature of [true, false]) assert.deepEqual(pairs(readZip(handMade(AB, { described: true, signature }))), pairs(AB), `signature ${signature}`)
  assert.deepEqual(pairs(readZip(handMade(AB, { stored: true }))), pairs(AB), 'stored')
})

test('a name that would not unpack to a path of its own, on every system, is refused before anything is written', () => {
  for (const name of [
    '',
    '/etc/x',
    '../x',
    'a/../b',
    'a/./b',
    'a//b',
    'a\\b',
    'C:x',
    'a:stream',
    'a\u0000b',
    'a\nb',
    'CON',
    'con.txt',
    'a/NUL.html',
    'lpt1',
    'a.',
    'a /b',
    'a?b',
    'a*b',
    'a"b',
    'a<b',
    'a|b',
    'dir/',
  ]) {
    assert.equal(safeName(name) && !name.endsWith('/'), false, JSON.stringify(name))
    assert.throws(() => writeZip([{ name, data: Buffer.alloc(1) }], DATE), /not a file's name safe to unpack/, JSON.stringify(name))
  }
  for (const name of ['index.html', 'play_57302-uon-staff-video-tools/index.html', '文件/空.txt', 'dir/', '..x/y', 'console.txt', 'com10']) assert.ok(safeName(name), name)
  /** @type {[string[], string | null][]} */
  const clashes = [
    [['index.html', 'INDEX.HTML'], 'INDEX.HTML'],
    [['a', 'a/b'], 'a/b'],
    [['a/b', 'A'], 'A'],
    [['café.txt', 'café.txt'], 'café.txt'],
    [['a/', 'a'], 'a'],
    [['a/b', 'a/c', 'a/'], null],
    [['Σ.txt', 'ς.txt'], 'ς.txt'],
    [['ẞ.txt', 'ß.txt'], 'ß.txt'],
    [['ss.txt', 'ẞ.txt'], 'ẞ.txt'],
    [['\u1F80\u0323.txt', '\u1F00\u0323\u03B9.txt'], '\u1F00\u0323\u03B9.txt'],
    [['STRASSE/a', 'straße/b'], null],
    [['a/', 'A/'], 'A/'],
    [['a/b/', 'a/b/c', 'a/b'], 'a/b'],
  ]
  for (const [names, clash] of clashes) assert.equal(clashingName(names), clash, names.join(' '))
  assert.throws(() => writeZip([ENTRIES[0], ENTRIES[0]], DATE), /"README\.txt" would unpack onto another entry/)
  assert.throws(
    () =>
      writeZip(
        [
          { name: 'Index.html', data: Buffer.from('a') },
          { name: 'index.html', data: Buffer.from('b') },
        ],
        DATE,
      ),
    /would unpack onto another entry/,
  )
})

test('an archive it cannot read whole is refused, never read in part', () => {
  const zip = writeZip(ENTRIES, DATE)
  const ab = handMade(AB)
  const described = handMade(AB, { described: true, signature: false })
  // An entry hidden inside another's stored data: each reads well alone, but they overlap.
  const inner = handMade([{ name: 'b.txt', data: Buffer.from('b') }], { stored: true })
  const record = inner.subarray(0, headers(inner).central[0])
  const nested = changed(
    handMade(
      [
        { name: 'a.txt', data: record },
        { name: 'b.txt', data: Buffer.from('b') },
      ],
      { stored: true },
    ),
    (z, at) => z.writeUInt32LE(at.local[0] + 30 + 'a.txt'.length, at.central[1] + 42),
  )
  /** An extra field of the given ID, four bytes of data. */
  const extra = (/** @type {number} */ id) => Buffer.from([id & 0xff, id >> 8, 4, 0, 1, 2, 3, 4])
  /** @type {Record<string, [Buffer, RegExp]>} */
  const cases = {
    'not a zip': [Buffer.from('not a zip at all, but long enough to be searched for one'), /no end of central directory/],
    'empty': [Buffer.alloc(0), /no end of central directory/],
    'cut short': [zip.subarray(0, zip.length - 1), /no end of central directory/],
    'its data cut out': [Buffer.concat([zip.subarray(0, 40), zip.subarray(60)]), /not where its end says/],
    'a byte of a file changed': [
      changed(zip, (z, at) => {
        const data = at.local[1] + 30 + z.readUInt16LE(at.local[1] + 26) + 2
        z.writeUInt8(z.readUInt8(data) ^ 0xff, data)
      }),
      /does not inflate|damaged|stream ends/,
    ],
    'both its CRCs changed': [
      changed(zip, (z, at) => {
        for (const offset of [at.local[0] + 14, at.central[0] + 16]) z.writeUInt32LE((z.readUInt32LE(offset) ^ 1) >>> 0, offset)
      }),
      /"README\.txt" is damaged/,
    ],
    'its headers disagreeing on its CRC': [changed(zip, (z, at) => z.writeUInt32LE((z.readUInt32LE(at.central[0] + 16) ^ 1) >>> 0, at.central[0] + 16)), /disagree on its CRC-32 or sizes/],
    'its headers disagreeing on its flags': [changed(zip, (z, at) => z.writeUInt16LE(0x0808, at.local[0] + 6)), /disagree on its flags or method/],
    'its headers disagreeing on its method': [changed(zip, (z, at) => z.writeUInt16LE(0, at.local[0] + 8)), /disagree on its flags or method/],
    'its headers naming it differently': [changed(zip, (z, at) => z.write('X', at.local[0] + 30)), /two headers name it differently/],
    'encrypted': [changed(zip, (z, at) => z.writeUInt16LE(0x0801, at.central[0] + 8)), /"README\.txt" is encrypted/],
    'another method': [changed(zip, (z, at) => z.writeUInt16LE(12, at.central[0] + 10)), /stored by method 12/],
    'zip64 sizes': [changed(zip, (z, at) => z.writeUInt32LE(0xffffffff, at.central[0] + 20)), /zip64/],
    'a zip64 extra field': [handMade(AB, { extra: extra(0x0001) }), /carries zip64/],
    'a second name in an extra field': [handMade(AB, { extra: extra(0x7075) }), /carries a second name/],
    'a broken extra field': [handMade(AB, { extra: Buffer.from([0x55, 0x54, 9, 0, 1]) }), /broken extra field/],
    'spanning disks': [changed(zip, (z, at) => z.writeUInt16LE(1, at.end + 4)), /spans disks/],
    'an entry on another disk': [changed(zip, (z, at) => z.writeUInt16LE(1, at.central[0] + 34)), /starts on another disk/],
    'a stored entry whose two sizes differ': [
      changed(handMade(AB, { stored: true }), (z, at) => {
        for (const offset of [at.local[0] + 22, at.central[0] + 24]) z.writeUInt32LE(1, offset)
      }),
      /two sizes differ/,
    ],
    'more than it says it unpacks to': [
      changed(ab, (z, at) => {
        for (const offset of [at.local[1] + 22, at.central[1] + 24]) z.writeUInt32LE(5, offset)
      }),
      /"b\.txt" does not inflate to its stated length/,
    ],
    'bytes after its stream': [handMade(AB, { trailing: Buffer.from('XX') }), /stream ends before its data does/],
    'its descriptor missing': [changed(described, (z, at) => z.writeUInt32LE(0, at.local[1] - 12)), /data descriptor is missing or disagrees/],
    'its descriptor disagreeing': [changed(described, (z, at) => z.writeUInt32LE(1, at.local[1] - 4)), /data descriptor is missing or disagrees/],
    'two entries overlapping': [nested, /two entries overlap/],
    'a name unsafe to unpack': [
      changed(zip, (z, at) => {
        for (const offset of [at.local[0] + 30, at.central[0] + 46]) z.write('../', offset)
      }),
      /"\.\.\/DME\.txt" is not safe to unpack/,
    ],
    'a name given twice, in another case': [
      changed(ab, (z, at) => {
        for (const offset of [at.local[1] + 30, at.central[1] + 46]) z.write('A', offset)
      }),
      /"A\.txt" would unpack onto another entry/,
    ],
  }
  for (const [name, [bytes, message]] of Object.entries(cases)) assert.throws(() => readZip(bytes), message, name)
  // The overlapping archive is otherwise well formed: its outer entry reads alone.
  assert.equal(readZip(handMade([{ name: 'a.txt', data: record }], { stored: true }))[0].data.length, record.length)
})

test('it unpacks no more than its limits, each entry and all of them, before inflating anything', () => {
  const ab = handMade(AB)
  assert.deepEqual(pairs(readZip(ab, { entryBytes: 41, totalBytes: 43 })), pairs(AB))
  assert.throws(() => readZip(ab, { entryBytes: 40, totalBytes: 1000 }), /"b\.txt" would unpack to 41 bytes, more than 40/)
  assert.throws(() => readZip(ab, { entryBytes: 1000, totalBytes: 42 }), /would unpack to more than 42 bytes/)
  // Every stated size is checked before any entry is read: a damaged first entry is not reached.
  const damaged = changed(ab, (z, at) => {
    z[at.local[0] + 30 + 'a.txt'.length] ^= 0xff
  })
  assert.throws(() => readZip(damaged), /a\.txt/)
  assert.throws(() => readZip(damaged, { entryBytes: 40, totalBytes: 1000 }), /"b\.txt" would unpack to 41 bytes, more than 40/)
  // A small archive that states a small size and inflates to far more is stopped at the size it states.
  const bomb = handMade([{ name: 'big.bin', data: Buffer.alloc(8 * 1024 * 1024) }])
  assert.ok(bomb.length < 16 * 1024)
  const small = changed(bomb, (z, at) => {
    for (const offset of [at.local[0] + 22, at.central[0] + 24]) z.writeUInt32LE(10, offset)
  })
  assert.throws(() => readZip(small), /"big\.bin" does not inflate to its stated length/)
})
