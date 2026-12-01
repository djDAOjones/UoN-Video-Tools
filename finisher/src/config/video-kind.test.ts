/**
 * The video type (VH-131, VH-129): each edition's sides, its default for
 * anything it does not have, and a student's closing, on either side, always
 * Internal use only — while None still asks for no closing at all.
 */

import { describe, expect, it } from 'vitest'

import {
  CLOSING_COLOURS,
  CLOSING_ONSETS,
  CLOSING_TYPES,
  brandingChoiceFor,
  type ClosingControls,
} from './branding'
import {
  closingControlsFor,
  defaultVideoKind,
  readVideoKind,
  VIDEO_KINDS,
  VIDEO_KINDS_BY_EDITION,
} from './video-kind'

const every: ClosingControls[] = CLOSING_TYPES.flatMap((type) =>
  CLOSING_ONSETS.flatMap((onset) =>
    CLOSING_COLOURS.flatMap((colour) =>
      [false, true].map((internal) => ({ type, onset, colour, internal })),
    ),
  ),
)

describe('the sides of each edition (VH-129)', () => {
  it('gives the staff edition staff videos only, and the student edition Coursework or Other', () => {
    expect(VIDEO_KINDS).toEqual(['staff', 'submission', 'other'])
    expect(VIDEO_KINDS_BY_EDITION).toEqual({ staff: ['staff'], student: ['submission', 'other'] })
    // Every side is some edition's, and no side is both's.
    expect([...VIDEO_KINDS_BY_EDITION.staff, ...VIDEO_KINDS_BY_EDITION.student].sort()).toEqual(
      [...VIDEO_KINDS].sort(),
    )
  })

  it('opens the staff edition on Staff video and the student edition on Coursework submission', () => {
    expect(defaultVideoKind('staff')).toBe('staff')
    expect(defaultVideoKind('student')).toBe('submission')
    // This test run is the staff edition's, by Vite's `test` mode.
    expect(defaultVideoKind()).toBe('staff')
  })

  it('reads each side its edition has', () => {
    expect(readVideoKind('staff', 'staff')).toBe('staff')
    expect(readVideoKind('submission', 'student')).toBe('submission')
    expect(readVideoKind('other', 'student')).toBe('other')
  })

  it('reads another edition’s side, or anything else, as the edition’s default', () => {
    for (const junk of [undefined, null, '', 'Staff', 'student', ' submission', 'other ', 1, {}]) {
      expect(readVideoKind(junk, 'staff'), JSON.stringify(junk) ?? 'undefined').toBe('staff')
      expect(readVideoKind(junk, 'student'), JSON.stringify(junk) ?? 'undefined').toBe('submission')
    }
    expect(readVideoKind('submission', 'staff')).toBe('staff')
    expect(readVideoKind('other', 'staff')).toBe('staff')
    expect(readVideoKind('staff', 'student')).toBe('submission')
  })
})

describe('the closing on each side', () => {
  it.each(every)(
    'marks every closing on a submission: $type / $onset / $colour / $internal',
    (controls) => {
      expect(closingControlsFor('submission', controls)).toEqual({ ...controls, internal: true })
    },
  )

  it.each(every)(
    'marks every closing on Other video too: $type / $onset / $colour / $internal',
    (controls) => {
      expect(closingControlsFor('other', controls)).toEqual({ ...controls, internal: true })
    },
  )

  it.each(every)('leaves a staff video’s as chosen: $type / $onset / $colour / $internal', (controls) => {
    expect(closingControlsFor('staff', controls)).toEqual(controls)
  })

  it('asks for no closing, and so no words, on a submission under None', () => {
    const none = closingControlsFor('submission', {
      type: 'none',
      onset: 'existing',
      colour: 'blue',
      internal: false,
    })
    const choice = brandingChoiceFor(none, 'en-GB')
    expect(choice.closing).toBe(false)
    expect(choice.internal).toBeUndefined()
  })

  it('asks for the internal tail on a submission whatever the box held', () => {
    const cut = closingControlsFor('submission', {
      type: 'cut',
      onset: 'existing',
      colour: 'white',
      internal: false,
    })
    expect(brandingChoiceFor(cut, 'zh-Hans').internal).toBe('zh-Hans')
  })
})
