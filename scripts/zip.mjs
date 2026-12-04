// Zip archives in Node's own zlib (UVT-11, step 6): the lobbies' Xerte
// packages are written here, and the Finisher's zips read, with no dependency
// and no system `zip`. Only what the packages need, by PKWARE's APPNOTE: files
// deflated, or stored when empty, names in UTF-8 with their flag set, dated in
// UTC; no folder entries written, no zip64, no encryption, no archive spanning
// disks. The reader takes what Info-ZIP's `zip` writes, the Finisher's
// packages among them: stored or deflated entries, extra fields, a data
// descriptor after the data with its signature or without. It reads an
// archive whole or not at all: each entry's two headers must agree, its data
// lie before the central directory and apart from every other entry's, its
// stream be used to its last byte and give the length and CRC-32 the
// directory states; and every name must unpack to a path of its own on macOS,
// Windows and Linux alike, and every stated size be within a limit on each
// entry and on the whole, before any entry is read.
import { Buffer } from 'node:buffer'
import { TextDecoder } from 'node:util'
import { crc32, deflateRawSync, inflateRawSync } from 'node:zlib'

/** One file in an archive: its path inside it, `/` between folders, and its bytes. */
/** @typedef {{ name: string, data: Buffer }} ZipEntry */

/** The most an archive read here may unpack to: each entry, and all of them together. */
export const READ_LIMITS = { entryBytes: 64 * 1024 * 1024, totalBytes: 256 * 1024 * 1024 }

const LOCAL = 0x04034b50
const CENTRAL = 0x02014b50
const DESCRIPTOR = 0x08074b50
const END = 0x06054b50
/** General-purpose flags: bit 0, encrypted; bit 3, the CRC and sizes in a descriptor after the data; bit 11, the name in UTF-8. */
const ENCRYPTED = 0x0001
const DESCRIBED = 0x0008
const UTF8 = 0x0800
const STORED = 0
const DEFLATED = 8
/** Extra fields that would make an entry mean something its headers do not say: zip64's sizes, and Info-ZIP's other name. */
const REFUSED_EXTRAS = new Map([
  [0x0001, 'zip64'],
  [0x7075, 'a second name'],
])
/** The most a field of the plain format holds; an archive that needs more is zip64, which this module refuses. */
const MAX_16 = 0xffff
const MAX_32 = 0xffffffff
/** The years an MS-DOS date holds. */
const DOS_YEARS = { first: 1980, last: 2107 }
/** Characters no part of a path may hold on Windows, besides the separators. */
const NOT_PORTABLE = /[<>:"|?*\\]/
/** Windows' device names, which a file there cannot take, with or without an extension. */
const DEVICE = /^(con|prn|aux|nul|com[0-9¹²³]|lpt[0-9¹²³])(\..*)?$/i

/**
 * A name safe to unpack on macOS, Windows and Linux: relative, `/` between
 * its parts (a folder's name ends with one), none of them empty, `.` or `..`,
 * a Windows device name, or ending in a dot or a space, and none holding a
 * control character or any of `<>:"|?*\`.
 *
 * @param {string} name the entry's name
 * @returns {boolean} whether it is safe
 */
export function safeName(name) {
  const parts = (name.endsWith('/') ? name.slice(0, -1) : name).split('/')
  return parts.every(
    (part) =>
      part !== '' &&
      part !== '.' &&
      part !== '..' &&
      ![...part].some((c) => c.charCodeAt(0) < 0x20 || c.charCodeAt(0) === 0x7f) &&
      !NOT_PORTABLE.test(part) &&
      !/[. ]$/.test(part) &&
      !DEVICE.test(part),
  )
}

/** A part of a path in the tree `clashingName` walks: a file, a folder named by an entry of its own, and what is in it. */
/** @typedef {{ file: boolean, named: boolean, parts: Map<string, PathPart> }} PathPart */

/**
 * The first of the names that would unpack onto another, onto one of its
 * folders, or that names a folder twice, where case is not told apart and
 * Unicode is normalised, as on macOS and Windows; null when each has a path
 * of its own. Names are matched as Unicode's canonical caseless match does,
 * decomposed, folded and decomposed again; the fold is to lower case, upper
 * and lower again, so letters with more than one form in either case fold
 * together, as ß, ẞ and ss do, or σ and ς, as a file system that ignores
 * case may, and a little more: ı with i. They are
 * walked as a tree of their parts, so the work grows with the names' length,
 * not its square.
 *
 * @param {readonly string[]} names the entries' names, a folder's ending `/`
 * @returns {string | null} a name that clashes, or null
 */
export function clashingName(names) {
  /** @type {() => PathPart} */
  const part = () => ({ file: false, named: false, parts: new Map() })
  const root = part()
  for (const name of names) {
    const folder = name.endsWith('/')
    const keys = (folder ? name.slice(0, -1) : name).normalize('NFD').toLowerCase().toUpperCase().toLowerCase().normalize('NFD').split('/')
    let at = root
    for (const [i, key] of keys.entries()) {
      let next = at.parts.get(key)
      if (!next) {
        next = part()
        at.parts.set(key, next)
      }
      at = next
      if (i < keys.length - 1 && at.file) return name
    }
    if (folder) {
      if (at.file || at.named) return name
      at.named = true
    } else {
      if (at.file || at.named || at.parts.size > 0) return name
      at.file = true
    }
  }
  return null
}

/**
 * The date and time as MS-DOS stores them, to the even second, in UTC so a
 * commit's time gives the same bytes on every machine; a date before 1980,
 * the format's first year, is stored as its first day.
 *
 * @param {Date} date the time
 * @returns {{ time: number, day: number }} the two 16-bit fields
 * @throws {Error} for a date that is not one, or after 2107, the format's last year
 */
export function dosDateTime(date) {
  if (Number.isNaN(date.getTime())) throw new Error('the date is not a date')
  const year = date.getUTCFullYear()
  if (year > DOS_YEARS.last) throw new Error(`${year} is after ${DOS_YEARS.last}, the last year a zip's date holds`)
  if (year < DOS_YEARS.first) return { time: 0, day: (1 << 5) | 1 }
  const time = (date.getUTCHours() << 11) | (date.getUTCMinutes() << 5) | Math.floor(date.getUTCSeconds() / 2)
  const day = ((year - DOS_YEARS.first) << 9) | ((date.getUTCMonth() + 1) << 5) | date.getUTCDate()
  return { time, day }
}

/**
 * A zip of the entries, in their order, each deflated (stored when empty)
 * and dated `date`: the same entries and date give the same bytes.
 *
 * @param {readonly ZipEntry[]} entries the files
 * @param {Date} [date] the time each is dated
 * @returns {Buffer} the archive
 * @throws {Error} for a name that is not safe to unpack or clashes with another, or an archive too large for the plain format
 */
export function writeZip(entries, date = new Date()) {
  if (entries.length >= MAX_16) throw new Error(`${entries.length} entries is more than a zip without zip64 holds`)
  const { time, day } = dosDateTime(date)
  for (const { name } of entries) if (!safeName(name) || name.endsWith('/')) throw new Error(`"${name}" is not a file's name safe to unpack`)
  const clash = clashingName(entries.map((entry) => entry.name))
  if (clash !== null) throw new Error(`"${clash}" would unpack onto another entry`)
  /** @type {Buffer[]} */
  const locals = []
  /** @type {Buffer[]} */
  const centrals = []
  let offset = 0
  for (const { name, data } of entries) {
    const path = Buffer.from(name, 'utf8')
    const method = data.length === 0 ? STORED : DEFLATED
    const packed = method === STORED ? data : deflateRawSync(data, { level: 9 })
    const crc = crc32(data)
    if (path.length > MAX_16 || data.length >= MAX_32 || packed.length >= MAX_32) throw new Error(`"${name}" is too large for a zip without zip64`)
    const local = Buffer.alloc(30)
    local.writeUInt32LE(LOCAL, 0)
    local.writeUInt16LE(20, 4)
    local.writeUInt16LE(UTF8, 6)
    local.writeUInt16LE(method, 8)
    local.writeUInt16LE(time, 10)
    local.writeUInt16LE(day, 12)
    local.writeUInt32LE(crc, 14)
    local.writeUInt32LE(packed.length, 18)
    local.writeUInt32LE(data.length, 22)
    local.writeUInt16LE(path.length, 26)
    const central = Buffer.alloc(46)
    central.writeUInt32LE(CENTRAL, 0)
    central.writeUInt16LE(20, 4)
    central.writeUInt16LE(20, 6)
    central.writeUInt16LE(UTF8, 8)
    central.writeUInt16LE(method, 10)
    central.writeUInt16LE(time, 12)
    central.writeUInt16LE(day, 14)
    central.writeUInt32LE(crc, 16)
    central.writeUInt32LE(packed.length, 20)
    central.writeUInt32LE(data.length, 24)
    central.writeUInt16LE(path.length, 28)
    central.writeUInt32LE(offset, 42)
    locals.push(local, path, packed)
    centrals.push(central, path)
    offset += local.length + path.length + packed.length
    if (offset >= MAX_32) throw new Error('the archive is too large for a zip without zip64')
  }
  const directory = Buffer.concat(centrals)
  if (offset + directory.length >= MAX_32) throw new Error('the archive is too large for a zip without zip64')
  const end = Buffer.alloc(22)
  end.writeUInt32LE(END, 0)
  end.writeUInt16LE(entries.length, 8)
  end.writeUInt16LE(entries.length, 10)
  end.writeUInt32LE(directory.length, 12)
  end.writeUInt32LE(offset, 16)
  return Buffer.concat([...locals, directory, end])
}

/**
 * The entries of a zip, in the central directory's order, read whole or not
 * at all: each entry's two headers agree, its data and any descriptor lie
 * before the directory and apart from every other entry's, its stream is used
 * to its last byte and inflates to the length and CRC-32 the directory gives,
 * within `limits`, and every name is safe to unpack and has a path of its own.
 * A folder's entry, its name ending `/`, is returned empty.
 *
 * @param {Buffer} zip the archive
 * @param {{ entryBytes: number, totalBytes: number }} [limits] the most it may unpack to, each entry and all
 * @returns {ZipEntry[]} its entries
 * @throws {Error} for an archive that is not a plain zip read whole within the limits
 */
export function readZip(zip, limits = READ_LIMITS) {
  /** @returns {never} */
  const fail = (/** @type {string} */ why) => {
    throw new Error(`not a zip this reader takes: ${why}`)
  }
  const at = (/** @type {number} */ offset, /** @type {number} */ length) => {
    if (offset < 0 || length < 0 || offset + length > zip.length) fail('it ends early')
    return offset
  }
  /** The extra fields from `start`, each well formed, none of those refused. */
  const extras = (/** @type {number} */ start, /** @type {number} */ length, /** @type {string} */ name) => {
    for (let i = at(start, length); i < start + length; ) {
      if (i + 4 > start + length) fail(`"${name}" has a broken extra field`)
      const id = zip.readUInt16LE(i)
      const size = zip.readUInt16LE(i + 2)
      if (i + 4 + size > start + length) fail(`"${name}" has a broken extra field`)
      const refused = REFUSED_EXTRAS.get(id)
      if (refused) fail(`"${name}" carries ${refused}`)
      i += 4 + size
    }
  }
  let end = -1
  for (let i = zip.length - 22; i >= Math.max(0, zip.length - 22 - MAX_16); i -= 1) {
    if (zip.readUInt32LE(i) === END && i + 22 + zip.readUInt16LE(i + 20) === zip.length) {
      end = i
      break
    }
  }
  if (end === -1) fail('no end of central directory')
  if (zip.readUInt16LE(end + 4) !== 0 || zip.readUInt16LE(end + 6) !== 0) fail('it spans disks')
  const count = zip.readUInt16LE(end + 10)
  const size = zip.readUInt32LE(end + 12)
  const directory = zip.readUInt32LE(end + 16)
  if (zip.readUInt16LE(end + 8) !== count || count === MAX_16 || size === MAX_32 || directory === MAX_32) fail('zip64')
  if (directory + size !== end) fail('the central directory is not where its end says')
  /** @type {{ name: string, rawName: Buffer, flags: number, method: number, crc: number, packedBytes: number, bytes: number, offset: number }[]} */
  const listed = []
  const utf8 = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true })
  let total = 0
  let next = directory
  // First the central directory, whole: every name and stated size checked before any entry is read.
  for (let n = 0; n < count; n += 1) {
    const c = at(next, 46)
    if (zip.readUInt32LE(c) !== CENTRAL) fail(`entry ${n + 1} has no central header`)
    const flags = zip.readUInt16LE(c + 8)
    const method = zip.readUInt16LE(c + 10)
    const crc = zip.readUInt32LE(c + 16)
    const packedBytes = zip.readUInt32LE(c + 20)
    const bytes = zip.readUInt32LE(c + 24)
    const nameLength = zip.readUInt16LE(c + 28)
    const extraLength = zip.readUInt16LE(c + 30)
    const commentLength = zip.readUInt16LE(c + 32)
    const offset = zip.readUInt32LE(c + 42)
    const rawName = zip.subarray(at(c + 46, nameLength), c + 46 + nameLength)
    /** @type {string} */
    let name = ''
    try {
      name = utf8.decode(rawName)
    } catch {
      fail(`entry ${n + 1}'s name is not UTF-8`)
    }
    next = at(c + 46 + nameLength, extraLength + commentLength) + extraLength + commentLength
    if (next > end) fail('the central directory runs past its end')
    extras(c + 46 + nameLength, extraLength, name)
    if (flags & ENCRYPTED) fail(`"${name}" is encrypted`)
    if (method !== STORED && method !== DEFLATED) fail(`"${name}" is stored by method ${method}`)
    if (packedBytes === MAX_32 || bytes === MAX_32 || offset === MAX_32) fail(`"${name}" is zip64`)
    if (zip.readUInt16LE(c + 34) !== 0) fail(`"${name}" starts on another disk`)
    if (!safeName(name)) fail(`"${name}" is not safe to unpack`)
    if (bytes > limits.entryBytes) fail(`"${name}" would unpack to ${bytes} bytes, more than ${limits.entryBytes}`)
    total += bytes
    if (total > limits.totalBytes) fail(`the archive would unpack to more than ${limits.totalBytes} bytes`)
    listed.push({ name, rawName, flags, method, crc, packedBytes, bytes, offset })
  }
  if (next !== end) fail('the central directory does not end where its end says')
  const clash = clashingName(listed.map((entry) => entry.name))
  if (clash !== null) fail(`"${clash}" would unpack onto another entry`)
  /** @type {ZipEntry[]} */
  const entries = []
  /** @type {[number, number][]} */
  const spans = []
  // Then each entry, its local header saying what the central one says.
  for (const { name, rawName, flags, method, crc, packedBytes, bytes, offset } of listed) {
    const l = at(offset, 30)
    if (zip.readUInt32LE(l) !== LOCAL) fail(`"${name}" has no local header`)
    if (zip.readUInt16LE(l + 6) !== flags || zip.readUInt16LE(l + 8) !== method) fail(`"${name}"'s two headers disagree on its flags or method`)
    const local = [zip.readUInt32LE(l + 14), zip.readUInt32LE(l + 18), zip.readUInt32LE(l + 22)]
    const stated = [crc, packedBytes, bytes]
    const agrees = flags & DESCRIBED ? local.every((v, i) => v === 0 || v === stated[i]) : local.every((v, i) => v === stated[i])
    if (!agrees) fail(`"${name}"'s two headers disagree on its CRC-32 or sizes`)
    const localNameLength = zip.readUInt16LE(l + 26)
    const localExtraLength = zip.readUInt16LE(l + 28)
    if (!zip.subarray(at(l + 30, localNameLength), l + 30 + localNameLength).equals(rawName)) fail(`"${name}"'s two headers name it differently`)
    extras(l + 30 + localNameLength, localExtraLength, name)
    const start = at(l + 30 + localNameLength + localExtraLength, packedBytes)
    let stop = start + packedBytes
    if (flags & DESCRIBED) {
      // The descriptor after the data, with its signature or without, must repeat the directory's CRC-32 and sizes.
      const repeats = (/** @type {number} */ from) =>
        from + 12 <= zip.length && zip.readUInt32LE(from) === crc && zip.readUInt32LE(from + 4) === packedBytes && zip.readUInt32LE(from + 8) === bytes
      if (stop + 16 <= zip.length && zip.readUInt32LE(stop) === DESCRIPTOR && repeats(stop + 4)) stop += 16
      else if (repeats(stop)) stop += 12
      else fail(`"${name}"'s data descriptor is missing or disagrees`)
    }
    if (stop > directory) fail(`"${name}" runs into the central directory`)
    spans.push([l, stop])
    const packed = zip.subarray(start, start + packedBytes)
    /** @type {Buffer} */
    let data = Buffer.alloc(0)
    if (method === STORED) {
      if (packedBytes !== bytes) fail(`"${name}" is stored, yet its two sizes differ`)
      data = Buffer.from(packed)
    } else {
      try {
        const { buffer, engine } = /** @type {{ buffer: Buffer, engine: { bytesWritten: number } }} */ (
          /** @type {unknown} */ (inflateRawSync(packed, { info: true, maxOutputLength: Math.max(1, bytes) }))
        )
        if (engine.bytesWritten !== packedBytes) fail(`"${name}"'s stream ends before its data does`)
        data = buffer
      } catch (error) {
        if (error instanceof Error && error.message.startsWith('not a zip this reader takes')) throw error
        fail(`"${name}" does not inflate to its stated length`)
      }
    }
    if (data.length !== bytes || crc32(data) !== crc) fail(`"${name}" is damaged: its length or CRC-32 is not the directory's`)
    if (name.endsWith('/') && data.length !== 0) fail(`the folder "${name}" holds data`)
    entries.push({ name, data })
  }
  spans.sort((a, b) => a[0] - b[0])
  for (let i = 1; i < spans.length; i += 1) if (spans[i][0] < spans[i - 1][1]) fail('two entries overlap')
  return entries
}
