/**
 * The trim range's times (UVT-44), from the Finisher's `src/ui/trim.test.ts` at
 * `ca50fd31`: every case of the routines that moved, under the Finisher's own
 * settings, a problem read as its descriptor where the Finisher's sentence was.
 *
 * The invariants: a typed time is read exactly or refused, never guessed; and
 * the handles move by a known step and never past their reach.
 */

import { describe, expect, it } from 'vitest'

import {
  formatTrimTime,
  parseTrimTime,
  trimFieldTextOnLeave,
  trimFieldValue,
  trimKeyTarget,
  trimReach,
  trimRest,
  trimStatusOwed,
  type TrimKeySteps,
  type TrimTyping,
} from './trim-range-times'

/** The Finisher's settings, `src/config/trim.ts`. */
const TYPING: TrimTyping = { fold: 'NFKC', decimalPoint: '.', fullStops: ['\u3002', '\uFF61'], hasHours: true }
const STEPS: TrimKeySteps = { keyStepSeconds: 1, pageStepSeconds: 10, pageStepFraction: 0.01 }

describe('times in the fields', () => {
  it.each([
    [0, '0:00.0'],
    [5.04, '0:05.0'],
    [75.46, '1:15.5'],
    [599.96, '10:00.0'],
    [3723.4, '1:02:03.4'],
  ])('shows %s s as %s', (seconds, text) => {
    expect(formatTrimTime(seconds, TYPING)).toBe(text)
  })

  it.each([
    ['75', 75],
    [' 75.5 ', 75.5],
    ['1:15', 75],
    ['1:15.5', 75.5],
    ['1:02:03.4', 3723.4],
    ['0:00', 0],
  ])('reads %j as %s s', (text, seconds) => {
    expect(parseTrimTime(text, TYPING)).toBeCloseTo(seconds, 9)
  })

  it.each(['', 'abc', '1:75', '-5', '1.5:00', '1:2:3:4', '1:', ':30', '1,5'])(
    'refuses %j rather than guessing',
    (text) => {
      expect(parseTrimTime(text, TYPING)).toBeNull()
    },
  )

  it.each([
    ['３', 3],
    ['０：０５', 5],
    ['0：25', 25],
    ['1：05．5', 65.5],
    ['１：０２：０３．４', 3723.4],
    ['　７５　', 75],
  ])('reads %j, as a Chinese keyboard types it, as %s s (VH-243, E-03)', (text, seconds) => {
    // Full-width digits, colon and full stop read on screen as the form the
    // helper asks for; the student ID numbers' box already folds them.
    expect(parseTrimTime(text, TYPING)).toBeCloseTo(seconds, 9)
  })

  it.each([
    ['1：05。5', 65.5],
    ['１：０５。５', 65.5],
    ['５。５', 5.5],
    ['65。5', 65.5],
    ['1:05｡5', 65.5],
    ['１：０２：０３。４', 3723.4],
  ])('reads %j, its decimal point typed in Chinese punctuation, as %s s (VH-243)', (text, seconds) => {
    // The ideographic full stop is the key the full-width `．` is on, in the
    // keyboard's other punctuation mode, and NFKC folds only the latter:
    // `1：05．5` was read and `1：05。5` refused. Its half-width form too.
    expect(parseTrimTime(text, TYPING)).toBeCloseTo(seconds, 9)
  })

  it.each(['。', '｡', '1。2。3', '1。', '。5', '1。5：00', '1：05。', '1。.5', '1、5', '1·5'])(
    'still refuses %j: an ideographic full stop is a decimal point and nothing more (VH-243)',
    (text) => {
      // Read as `.`, so refused exactly where the Latin form is: `.`,
      // `1.2.3`, `1.`, `.5`, `1.5:00`. No other mark is taken for a point.
      expect(parseTrimTime(text, TYPING)).toBeNull()
      const latin = text.replaceAll('。', '.').replaceAll('｡', '.').replaceAll('：', ':')
      expect(parseTrimTime(latin, TYPING)).toBeNull()
    },
  )

  it.each([
    'ａｂｃ',
    '１：７５',
    '－５',
    '-５',
    '１．５：００',
    '１：２：３：４',
    '0：0：0：5',
    '１：',
    '：３０',
    '１，５',
    '1、5',
    '1。2。3',
    '٣',
    '三',
  ])('still refuses %j once folded (VH-243, E-03)', (text) => {
    // The fold changes the width of what was typed, never what counts as a
    // time: letters, a third colon, a minus, a comma, a second decimal point
    // and digits of another script are refused as their Latin forms are.
    // (`1：05。5` stood here, refused, with the same reasoning; its Latin
    // form `1:05.5` is the helper's own example, and it is now read.)
    expect(parseTrimTime(text, TYPING)).toBeNull()
  })

  it('accepts both examples the helper gives, as typed (VH-113)', () => {
    // The helper's examples are the parser's contract: a phone's decimal
    // keyboard can type the second, not the first.
    expect(parseTrimTime('1:05.5', TYPING)).toBeCloseTo(65.5, 9)
    expect(parseTrimTime('65.5', TYPING)).toBeCloseTo(65.5, 9)
  })

  it('reads back what it shows', () => {
    for (const seconds of [0, 12.3, 59.9, 61, 3599.9, 3600]) {
      expect(parseTrimTime(formatTrimTime(seconds, TYPING), TYPING)).toBeCloseTo(seconds, 6)
    }
  })
})

describe('a typed time for one end', () => {
  it('is the time when it is one, inside the video', () => {
    expect(trimFieldValue('1:40', 'end', 130, TYPING)).toEqual({ seconds: 100 })
  })

  it('refuses what is not a time', () => {
    expect(trimFieldValue('abc', 'start', 130, TYPING)).toEqual({
      problem: { kind: 'not-a-time', which: 'start' },
    })
  })

  it('takes back the end exactly as the field showed it', () => {
    // Codex review: a 130.46 s video's end reads "2:10.5", and typing that
    // back was refused as past the end.
    expect(formatTrimTime(130.46, TYPING)).toBe('2:10.5')
    expect(trimFieldValue('2:10.5', 'end', 130.46, TYPING)).toEqual({ seconds: 130.46 })
  })

  it.each([
    // The end itself, with a colon and in seconds alone: 60 + 40.02 is 100.02000000000001.
    ['1:40.02', 100.02, 100.02],
    ['１：４０．０２', 100.02, 100.02],
    ['100.02', 100.02, 100.02],
    // A Matroska clock of 300,000 ns puts this end at 101.00999999999999.
    ['1:41.01', 336_700 / (1e9 / 300_000), 336_700 / (1e9 / 300_000)],
    ['101.01', 336_700 / (1e9 / 300_000), 336_700 / (1e9 / 300_000)],
    // The last hundredth that fits, in a length that is no whole number of them.
    ['100.02', 100.0233, 100.02],
    ['100.01', 100.0199, 100.01],
  ])('takes %j as an end inside a video of %s s (VH-266.1)', (text, durationSeconds, seconds) => {
    expect(trimFieldValue(text, 'end', durationSeconds, TYPING)).toEqual({ seconds })
  })

  it.each([
    ['1:40.03', 100.02],
    ['1:40.021', 100.02],
    ['1:40.020001', 100.02],
    ['100.03', 100.02],
    ['1:40.03', 100.0233],
    ['1:40.02', 100.0199],
  ])('refuses %j, past the end of a video of %s s (VH-266.1)', (text, durationSeconds) => {
    expect(trimFieldValue(text, 'end', durationSeconds, TYPING)).toEqual({
      problem: { kind: 'after-end', which: 'end', durationSeconds },
    })
  })

  it('takes the end of a video of any whole number of hundredths, and nothing a thousandth past it (VH-266.1)', () => {
    const typed = (thousandths: number) => {
      const whole = Math.floor(thousandths / 1000)
      return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}.${String(thousandths % 1000).padStart(3, '0')}`
    }
    const wrong: string[] = []
    // Every hundredth from three seconds to a quarter of an hour.
    for (let hundredths = 300; hundredths < 90_000; hundredths++) {
      const durationSeconds = hundredths / 100
      const end = trimFieldValue(typed(hundredths * 10), 'end', durationSeconds, TYPING)
      const past = trimFieldValue(typed(hundredths * 10 + 1), 'end', durationSeconds, TYPING)
      const isEnd = 'seconds' in end && end.seconds <= durationSeconds && durationSeconds - end.seconds < 1e-9
      if (!isEnd || !('problem' in past) || past.problem.kind !== 'after-end') wrong.push(typed(hundredths * 10))
    }
    expect(wrong).toEqual([])
  })

  it('refuses a time past the end that is not the end as shown', () => {
    // Codex review: a rounding allowance let "2:10.44" through on a 130.4 s
    // video, and moved it to the end.
    expect(trimFieldValue('2:10.44', 'end', 130.4, TYPING)).toEqual({
      problem: { kind: 'after-end', which: 'end', durationSeconds: 130.4 },
    })
  })

  it('refuses a time past the end of the video rather than quietly moving it', () => {
    // Codex review of VH-96: "3:00" on a 2:10 video became the file's end,
    // and the page said the whole video was kept beside a field saying 3:00.
    expect(trimFieldValue('3:00', 'end', 130.4, TYPING)).toEqual({
      problem: { kind: 'after-end', which: 'end', durationSeconds: 130.4 },
    })
  })
})

describe('the handles on the keyboard', () => {
  const bounds = { min: 0, max: 127 }
  const duration = 130

  it('moves one second per arrow and ten per page on a short video', () => {
    expect(trimKeyTarget('ArrowRight', 10, bounds, duration, STEPS)).toBe(11)
    expect(trimKeyTarget('ArrowUp', 10, bounds, duration, STEPS)).toBe(11)
    expect(trimKeyTarget('ArrowLeft', 10, bounds, duration, STEPS)).toBe(9)
    expect(trimKeyTarget('ArrowDown', 10, bounds, duration, STEPS)).toBe(9)
    expect(trimKeyTarget('PageUp', 10, bounds, duration, STEPS)).toBe(20)
    expect(trimKeyTarget('PageDown', 10, bounds, duration, STEPS)).toBe(0)
  })

  it('pages by 1% of a long video, and still one second per arrow', () => {
    const hour = { min: 0, max: 3597 }
    expect(trimKeyTarget('PageUp', 1800, hour, 3600, STEPS)).toBe(1836)
    expect(trimKeyTarget('PageDown', 1800, hour, 3600, STEPS)).toBe(1764)
    expect(trimKeyTarget('ArrowRight', 1800, hour, 3600, STEPS)).toBe(1801)
    expect(trimKeyTarget('ArrowLeft', 1800, hour, 3600, STEPS)).toBe(1799)
  })

  it('pages by ten seconds up to a video of a thousand, then by 1%', () => {
    const wide = { min: 0, max: 5000 }
    expect(trimKeyTarget('PageUp', 100, wide, 999, STEPS)).toBe(110)
    expect(trimKeyTarget('PageUp', 100, wide, 1000, STEPS)).toBe(110)
    expect(trimKeyTarget('PageUp', 100, wide, 2000, STEPS)).toBe(120)
  })

  it('goes to either limit on Home and End, and never past one', () => {
    expect(trimKeyTarget('Home', 50, bounds, duration, STEPS)).toBe(0)
    expect(trimKeyTarget('End', 50, bounds, duration, STEPS)).toBe(127)
    expect(trimKeyTarget('ArrowRight', 126.5, bounds, duration, STEPS)).toBe(127)
    expect(trimKeyTarget('PageDown', 3, bounds, duration, STEPS)).toBe(0)
  })

  it("stops a long video's page at either limit", () => {
    const end = { min: 3, max: 3600 }
    expect(trimKeyTarget('PageUp', 3580, end, 3600, STEPS)).toBe(3600)
    expect(trimKeyTarget('PageDown', 20, end, 3600, STEPS)).toBe(3)
    expect(trimKeyTarget('Home', 1800, end, 3600, STEPS)).toBe(3)
    expect(trimKeyTarget('End', 1800, end, 3600, STEPS)).toBe(3600)
  })

  it('leaves every other key to the browser', () => {
    expect(trimKeyTarget('Tab', 10, bounds, duration, STEPS)).toBeNull()
    expect(trimKeyTarget('a', 10, bounds, duration, STEPS)).toBeNull()
  })
})

describe('whether a commit says its status sentence (VH-243)', () => {
  const correct = 'Correct the start and end times in step 2 to continue.'
  const checking = 'Checking this video against your device…'

  it('says a new sentence, whatever committed the change', () => {
    expect(trimStatusOwed('handle', '', correct)).toBe(true)
    expect(trimStatusOwed('handle', checking, correct)).toBe(true)
    expect(trimStatusOwed('given', '', correct)).toBe(true)
    expect(trimStatusOwed('given', checking, correct)).toBe(true)
  })

  it('does not say again, for a handle’s key or drag, the sentence the line holds (regression: C-06)', () => {
    expect(trimStatusOwed('handle', correct, correct)).toBe(false)
    expect(trimStatusOwed('handle', checking, checking)).toBe(false)
  })

  it('says again, for a time given outright, the sentence the line holds (regression: the review of VH-239)', () => {
    // Start and End both refused, End put right: the sentence is unchanged,
    // and Create is still withheld.
    expect(trimStatusOwed('given', correct, correct)).toBe(true)
    expect(trimStatusOwed('given', checking, checking)).toBe(true)
  })

  it('says a sentence into a line that holds no text at all', () => {
    expect(trimStatusOwed('handle', null, correct)).toBe(true)
    expect(trimStatusOwed('given', null, correct)).toBe(true)
  })
})

describe('trimFieldTextOnLeave (VH-246, F-04)', () => {
  it.each([
    ['０：２０', 'end', 20, '0:20.0'],
    ['３', 'start', 3, '0:03.0'],
    ['2', 'start', 2, '0:02.0'],
    ['1:05.5', 'end', 65.5, '1:05.5'],
  ] as const)('rewrites %j, taken as %s %s s, as %j', (text, which, taken, shown) => {
    const expected = shown === text ? null : shown
    expect(trimFieldTextOnLeave(text, which, 90, taken, TYPING)).toBe(expected)
  })

  it('leaves a refused time for the person to correct', () => {
    expect(trimFieldTextOnLeave('abc', 'start', 30, 0, TYPING)).toBeNull()
    expect(trimFieldTextOnLeave('0:45', 'end', 30, 30, TYPING)).toBeNull()
  })

  it('never replaces a draft that is not the time taken', () => {
    expect(trimFieldTextOnLeave('0:07', 'start', 30, 3, TYPING)).toBeNull()
  })
})

describe('each setting is the tool’s own', () => {
  const comma: TrimTyping = { fold: 'NFKC', decimalPoint: ',', fullStops: [], hasHours: true }

  it('writes and reads a time with the decimal point it is given, and no other', () => {
    expect(formatTrimTime(75.46, comma)).toBe('1:15,5')
    expect(parseTrimTime('1:15,5', comma)).toBeCloseTo(75.5, 9)
    expect(parseTrimTime('1:15.5', comma)).toBeNull()
    expect(parseTrimTime('1:15。5', comma)).toBeNull()
  })

  it('writes an hour as minutes where it is told to, and reads both', () => {
    expect(formatTrimTime(3723.4, { ...TYPING, hasHours: false })).toBe('62:03.4')
    expect(parseTrimTime('62:03.4', TYPING)).toBeCloseTo(3723.4, 9)
  })

  it('folds as it is told to', () => {
    expect(parseTrimTime('７５', { ...TYPING, fold: 'NFC' })).toBeNull()
  })

  it('moves by the steps it is given', () => {
    const reach = { min: 0, max: 100 }
    const steps: TrimKeySteps = { keyStepSeconds: 0.5, pageStepSeconds: 5, pageStepFraction: 0.1 }
    expect(trimKeyTarget('ArrowRight', 10, reach, 40, steps)).toBe(10.5)
    expect(trimKeyTarget('PageUp', 10, reach, 40, steps)).toBe(15)
    expect(trimKeyTarget('PageUp', 10, reach, 100, steps)).toBe(20)
  })
})

describe('how far a handle may go', () => {
  const kept = { startSeconds: 12.3, endSeconds: 40 }

  it('is its own side of the other, the shortest keep apart', () => {
    expect(trimReach('start', kept, 130, 3)).toEqual({ min: 0, max: 37 })
    const end = trimReach('end', kept, 130, 3)
    expect(end.min).toBeCloseTo(15.3, 12)
    expect(end.max).toBe(130)
  })

  it('stops at 37 on End with the end at 40 and a shortest keep of 3', () => {
    expect(trimKeyTarget('End', 12.3, trimReach('start', kept, 130, 3), 130, STEPS)).toBe(37)
  })

  it('leaves a part no shorter than the shortest keep by the last digit of a number', () => {
    // 4.1 − 1.1 is 2.9999999999999996, which the Finisher's worker refused as under three seconds until UVT-53.
    expect(4.1 - 1.1).toBeLessThan(3)
    for (let tenths = 0; tenths <= 1270; tenths += 1) {
      const at = tenths / 10
      const { min } = trimReach('end', { startSeconds: at, endSeconds: 130 }, 130, 3)
      expect(min - at).toBeGreaterThanOrEqual(3)
      expect(min).toBeCloseTo(at + 3, 12)
      const end = at + 3
      const { max } = trimReach('start', { startSeconds: 0, endSeconds: end }, 130, 3)
      expect(max === 0 || end - max >= 3).toBe(true)
      expect(max).toBeCloseTo(at, 12)
    }
  })

  it('gives way at the start too, where the shortest keep is a fraction', () => {
    expect(1 - (1 - 0.1)).toBeLessThan(0.1)
    const { max } = trimReach('start', { startSeconds: 0, endSeconds: 1 }, 130, 0.1)
    expect(1 - max).toBeGreaterThanOrEqual(0.1)
    expect(max).toBeCloseTo(0.9, 12)
  })

  it('is found for a start before the video begins, however near nought the reach falls', () => {
    for (const [startSeconds, keep] of [[-5, 0.1], [-5, 5.0000001], [-0.1, 0.3]] as const) {
      const { min } = trimReach('end', { startSeconds, endSeconds: 40 }, 130, keep)
      expect(min - startSeconds).toBeGreaterThanOrEqual(keep)
      expect(min).toBeCloseTo(startSeconds + keep, 12)
    }
  })

  it('is one place where the video is no longer than the shortest keep', () => {
    const whole = { startSeconds: 0, endSeconds: 2 }
    expect(trimReach('start', whole, 2, 3)).toEqual({ min: 0, max: 0 })
    expect(trimReach('end', whole, 2, 3)).toEqual({ min: 2, max: 2 })
  })

  it('holds a handle taken past it at its end, and leaves an exact time within it alone', () => {
    expect(trimRest(88, { min: 0, max: 37 })).toBe(37)
    expect(trimRest(-1, { min: 0, max: 37 })).toBe(0)
    expect(trimRest(12.3456, { min: 0, max: 37 })).toBe(12.3456)
  })
})
