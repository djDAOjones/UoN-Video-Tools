import { describe, expect, it } from 'vitest'

import { exactField, fieldSeconds, readTrim, typedField } from './trim'

describe('a time field', () => {
  it('keeps the exact time behind a field the page set, whatever its text shows', () => {
    // 10.04 s is shown as 0:10.0 and is still 10.04 s.
    const field = exactField(10.04)
    expect(field.text).toBe('0:10.0')
    expect(fieldSeconds(field)).toBe(10.04)
  })

  it('reads a typed field as typed', () => {
    expect(fieldSeconds(typedField('0:10.0'))).toBe(10)
    expect(fieldSeconds(typedField('9.96'))).toBe(9.96)
    expect(fieldSeconds(typedField('soon'))).toBeNull()
  })
})

describe('readTrim', () => {
  it('keeps the whole recording when its end field is left as the page set it', () => {
    for (const length of [10.04, 10.06, 307.963, 59.951]) {
      expect(readTrim(0, fieldSeconds(exactField(length)), length).trim).toEqual({ startSeconds: 0, endSeconds: length })
    }
  })

  it('keeps an end as typed, however near the recording’s end', () => {
    expect(readTrim(1.5, 9.9, 10).trim).toEqual({ startSeconds: 1.5, endSeconds: 9.9 })
    // A frame before the end, on purpose: not brought back to the end.
    expect(readTrim(0, 9.96, 10).trim).toEqual({ startSeconds: 0, endSeconds: 9.96 })
  })

  it('brings an end typed as the length is shown back to the length', () => {
    // A 10.06 s recording is shown as 0:10.1; typing that back means its end.
    expect(readTrim(0, 10.1, 10.06).trim).toEqual({ startSeconds: 0, endSeconds: 10.06 })
  })

  it('refuses an end past the recording, and a start at or after the end as kept', () => {
    expect(readTrim(0, 12, 10).endProblem).toContain('0:10.0 long')
    expect(readTrim(5, 5, 10).endProblem).toBe('The end must come after the start.')
    expect(readTrim(9.98, 9.96, 10).endProblem).toBe('The end must come after the start.')
    expect(readTrim(10.07, 10.1, 10.06).endProblem).toBe('The end must come after the start.')
  })

  it('keeps what the same end typed in seconds keeps, when it is typed as minutes and seconds (UVT-57)', () => {
    const readTyped = (start: string, end: string) =>
      readTrim(fieldSeconds(typedField(start)), fieldSeconds(typedField(end)), 120)
    expect(readTyped('0', '1:40.02')).toEqual(readTyped('0', '100.02'))
    expect(readTyped('0', '1:40.02').trim).toEqual({ startSeconds: 0, endSeconds: 100.02 })
    // A start a hair before a frame has the frame before it drawn first.
    expect(readTyped('1:08.04', '1:40.02')).toEqual(readTyped('68.04', '100.02'))
  })

  it('refuses a start and an end that are one time typed two ways (UVT-57)', () => {
    const refused = { trim: null, startProblem: null, endProblem: 'The end must come after the start.' }
    const [seconds, minutes] = [fieldSeconds(typedField('100.02')), fieldSeconds(typedField('1:40.02'))]
    expect(readTrim(seconds, minutes, 120)).toEqual(refused)
    expect(readTrim(minutes, seconds, 120)).toEqual(refused)
    // The start from the player's position there, the end typed.
    expect(readTrim(fieldSeconds(exactField(100.02)), minutes, 120)).toEqual(refused)
  })

  it('names the field that is not a time', () => {
    expect(readTrim(null, 5, 10)).toMatchObject({ trim: null, endProblem: null })
    expect(readTrim(null, 5, 10).startProblem).toContain('Type a time')
    expect(readTrim(0, null, 10).endProblem).toContain('Type a time')
  })
})
