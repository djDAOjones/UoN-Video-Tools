/**
 * The two editions at build time (VH-129): each mode builds one edition in one
 * hosting shape, an unknown mode is refused, and the student edition ships
 * every closing master but the four official tails.
 */

import { readdirSync } from 'node:fs'
import { resolve } from 'node:path'

import { describe, expect, it } from 'vitest'

import {
  brandingMastersFor,
  EDITION_BUILD_MODES,
  editionBuild,
  isOfficialClosingTail,
} from './edition-build'
import { isBrandingMaster } from '../offline/offline-cache'

const masters = readdirSync(resolve(import.meta.dirname, '../../public/branding')).filter(
  isBrandingMaster,
)

describe('editionBuild', () => {
  it('builds the staff edition in Vite’s and Vitest’s own modes, as the one app was', () => {
    for (const mode of ['development', 'production', 'test']) {
      expect(editionBuild(mode)).toEqual({ edition: 'staff', xerte: false, outDir: 'dist' })
    }
  })

  it('builds each edition’s Xerte package, the student’s beside the staff’s', () => {
    expect(editionBuild('xerte')).toEqual({ edition: 'staff', xerte: true, outDir: 'dist' })
    expect(editionBuild('student')).toEqual({
      edition: 'student',
      xerte: false,
      outDir: 'dist-student',
    })
    expect(editionBuild('xerte-student')).toEqual({
      edition: 'student',
      xerte: true,
      outDir: 'dist-student',
    })
  })

  it('refuses a mode it does not know, naming the ones it does', () => {
    for (const mode of ['students', 'Student', 'student-xerte', '', 'toString', '__proto__']) {
      expect(() => editionBuild(mode)).toThrow(/unknown build mode/)
    }
    expect(() => editionBuild('stuff')).toThrow(EDITION_BUILD_MODES.join(', '))
  })
})

describe('the closing masters each edition ships', () => {
  it('tells the four official tails from the Internal use only tails and the onsets', () => {
    const official = masters.filter(isOfficialClosingTail).sort()
    expect(official).toEqual([
      'closing-tail-blue-1080p.mp4',
      'closing-tail-blue-2160p.mp4',
      'closing-tail-white-1080p.mp4',
      'closing-tail-white-2160p.mp4',
    ])
  })

  it('ships every master to staff', () => {
    expect(brandingMastersFor('staff', masters)).toEqual(masters)
  })

  it('ships students the eight onsets and twelve Internal use only tails, and no official tail', () => {
    const student = brandingMastersFor('student', masters)
    expect(student.filter((name) => name.startsWith('closing-onset-'))).toHaveLength(8)
    expect(student.filter((name) => name.startsWith('closing-tail-internal-'))).toHaveLength(12)
    expect(student).toHaveLength(20)
    expect(student.some(isOfficialClosingTail)).toBe(false)
  })
})
