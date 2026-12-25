import { describe, expect, it } from 'vitest'

import { formatSize, formatTime, outputFileName, parseTime } from './text'

describe('outputFileName', () => {
  it('joins the title and subtitle and drops what a file name may not hold', () => {
    expect(outputFileName('Studying Nonreligion', '6. Interview with a Humanist:\nMark Salter, University Chaplain')).toBe(
      'Studying Nonreligion - 6. Interview with a Humanist Mark Salter, University Chaplain.mp4',
    )
    expect(outputFileName('What is "truth"?', '')).toBe('What is truth.mp4')
  })

  it('has a name when nothing is typed', () => {
    expect(outputFileName(' ', '')).toBe('RE in Schools video.mp4')
  })
})

describe('formatTime and parseTime', () => {
  it('shows minutes and seconds to a tenth', () => {
    expect(formatTime(0)).toBe('0:00.0')
    expect(formatTime(247.46)).toBe('4:07.5')
    expect(formatTime(59.97)).toBe('1:00.0')
  })

  it('reads seconds, and minutes and seconds', () => {
    expect(parseTime('75.5')).toBe(75.5)
    expect(parseTime(' 1:15.5 ')).toBe(75.5)
    expect(parseTime('4:07')).toBe(247)
  })

  it('reads minutes and seconds as the same time in seconds, to the last digit (UVT-57)', () => {
    // 60 + 40.02 is 100.02000000000001, and 60 + 8.04 is 68.03999999999999.
    expect(parseTime('1:40.02')).toBe(100.02)
    expect(parseTime('1:08.04')).toBe(68.04)
    expect(parseTime('1:07.067')).toBe(67.067)
    for (let hundredths = 0; hundredths < 60 * 60 * 100; hundredths++) {
      const whole = Math.floor(hundredths / 100)
      const fraction = String(hundredths % 100).padStart(2, '0')
      const inMinutes = parseTime(`${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}.${fraction}`)
      if (inMinutes !== parseTime(`${whole}.${fraction}`)) expect(inMinutes).toBe(Number(`${whole}.${fraction}`))
    }
  })

  it('reads a time far past any recording as a number, never as no number', () => {
    expect(parseTime(`${'9'.repeat(30)}:01.5`)).toBeGreaterThan(1e30)
    expect(parseTime('9'.repeat(400))).toBe(Number.POSITIVE_INFINITY)
  })

  it('refuses what is not a time', () => {
    expect(parseTime('')).toBeNull()
    expect(parseTime('1:75')).toBeNull()
    expect(parseTime('abc')).toBeNull()
    expect(parseTime('-3')).toBeNull()
  })
})

describe('formatSize', () => {
  it('shows megabytes', () => {
    expect(formatSize(412_300_000)).toBe('412 MB')
    expect(formatSize(4_250_000)).toBe('4.3 MB')
  })
})
