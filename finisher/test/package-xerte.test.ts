/**
 * The Xerte package's two decisions that a mistake would ship silently
 * (VH-103): which build id names the zip, and what the README tells whoever
 * hosts it. Building and zipping need git, npm and `zip`, and were verified by
 * running the command.
 */

import { readFileSync } from 'node:fs'

import { describe, expect, it } from 'vitest'

import {
  editionFromArgs,
  hostingReadme,
  PACKAGES,
  readBuildId,
  zipName,
} from '../scripts/package-xerte.mjs'
import {
  EDITION_ADDRESSES,
  EDITION_NAMES,
  editionBuild,
  type Edition,
} from '../src/config/edition-build'

const scripts = (
  JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as {
    scripts: Record<string, string>
  }
).scripts

describe('readBuildId', () => {
  it('reads the one build id the bundle carries', () => {
    const scripts = ['const a=1', 'const BUILD_ID="v0.1.0+20261001.231c621";x(BUILD_ID)']
    expect(readBuildId(scripts, '0.1.0')).toBe('v0.1.0+20261001.231c621')
  })

  it('takes the same id appearing in several scripts as one', () => {
    // The page and the worker are separate bundles; both carry it.
    const id = 'v0.1.0+20261001.231c621'
    expect(readBuildId([`a("${id}")`, `b("${id}")`], '0.1.0')).toBe(id)
  })

  it('reads a build made outside git', () => {
    expect(readBuildId(['"v0.1.0+20261001.nogit"'], '0.1.0')).toBe('v0.1.0+20261001.nogit')
  })

  it('refuses a build that carries none, or another version', () => {
    expect(() => readBuildId(['const a=1'], '0.1.0')).toThrow(/no build id/)
    expect(() => readBuildId(['"v0.2.0+20261001.231c621"'], '0.1.0')).toThrow(/no build id/)
  })

  it('refuses a build that carries two, rather than pick one', () => {
    // A bundle from one build beside a chunk from another: either name lies.
    expect(() =>
      readBuildId(['"v0.1.0+20261001.231c621"', '"v0.1.0+20260930.18bc242"'], '0.1.0'),
    ).toThrow(/more than one/)
  })
})

describe('hostingReadme', () => {
  const readme = hostingReadme({
    appVersion: 'v0.1.0',
    buildId: 'v0.1.0+20261001.231c621',
    files: [
      { name: 'index.html', bytes: 5120 },
      { name: 'app-abc123.js', bytes: 204_800 },
    ],
  })

  it('names the build it describes, the staff edition by default', () => {
    expect(readme.split('\n')[0]).toBe(
      'UoN Staff Video Finisher v0.1.0 — build v0.1.0+20261001.231c621',
    )
    expect(readme).toContain('Hosted at https://xerte.nottingham.ac.uk/play_56624\n')
  })

  it('names the student edition, its page, and its own folder (VH-129)', () => {
    const student = hostingReadme({
      edition: 'student',
      appVersion: 'v0.1.0',
      buildId: 'v0.1.0+20261001.231c621',
      files: [{ name: 'index.html', bytes: 5120 }],
    })
    expect(student.split('\n')[0]).toBe(
      'UoN Student Video Finisher v0.1.0 — build v0.1.0+20261001.231c621',
    )
    expect(student).toContain('Hosted at https://xerte.nottingham.ac.uk/play_57300\n')
    expect(student).toContain('This edition needs a folder of its own.')
    expect(readme).toContain('This edition needs a folder of its own.')
    // The student side never names the staff side (the root's rules); neither names the other.
    expect(student).not.toMatch(/staff/i)
    expect(readme).not.toContain('Student')
    for (const text of [student, readme]) {
      expect(Math.max(...text.split('\n').map((line) => line.length))).toBeLessThanOrEqual(78)
    }
  })

  it('says what the server must do: HTTPS, one flat folder, old scripts kept', () => {
    expect(readme).toContain('HTTPS')
    expect(readme).toContain('There are no subfolders')
    expect(readme).toContain('leave the previous app-*.js and\n  job.worker-*.js in place')
  })

  it('says the offline pair travels in every upload (VH-161)', () => {
    expect(readme).toContain('sw.js and offline-files.json')
    expect(readme).toContain('Keep both\n  files, with the rest, in every upload.')
    expect(readme).toContain('.json as\n  application/json')
  })

  it('lists every file it travels with', () => {
    // Names padded to the longest, sizes right-aligned beneath each other.
    expect(readme).toMatch(/^ {2}index\.html {7}5,120 bytes$/m)
    expect(readme).toMatch(/^ {2}app-abc123\.js {2}204,800 bytes$/m)
  })
})

describe('each edition its own package (VH-129)', () => {
  const editions: readonly Edition[] = ['staff', 'student']

  it.each(editions)('names the %s edition and its page as the app does', (edition) => {
    expect(PACKAGES[edition].name).toBe(EDITION_NAMES[edition])
    expect(PACKAGES[edition].address).toBe(EDITION_ADDRESSES[edition])
  })

  it.each(editions)(
    'builds the %s edition with the script whose mode writes the folder it zips',
    (edition) => {
      const { script, dist } = PACKAGES[edition]
      const mode = /--mode (\S+)/.exec(scripts[script] ?? '')?.[1] ?? ''
      expect(editionBuild(mode)).toEqual({ edition, xerte: true, outDir: dist })
    },
  )

  it('gives each edition its own zip name', () => {
    const id = 'v0.1.0+20261001.231c621'
    expect(zipName('staff', id)).toBe(`uon-staff-video-finisher-${id}-site.zip`)
    expect(zipName('student', id)).toBe(`uon-student-video-finisher-${id}-site.zip`)
  })

  it('reads the edition from the command line, staff when none is given', () => {
    expect(editionFromArgs([])).toBe('staff')
    expect(editionFromArgs(['--edition', 'student'])).toBe('student')
    expect(editionFromArgs(['--edition=student'])).toBe('student')
    expect(editionFromArgs(['--edition', 'staff'])).toBe('staff')
  })

  it('refuses an unknown edition or argument rather than package the staff one', () => {
    expect(() => editionFromArgs(['--edition', 'students'])).toThrow(/unknown edition "students"/)
    expect(() => editionFromArgs(['--edition'])).toThrow(/unknown edition ""/)
    expect(() => editionFromArgs(['--edition', 'toString'])).toThrow(/unknown edition/)
    expect(() => editionFromArgs(['student'])).toThrow(/unknown argument "student"/)
  })
})
