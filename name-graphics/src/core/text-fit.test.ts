/**
 * VNG-5: whether the words fit, over ink this file makes up, so each rule is
 * held apart from any machine's fonts. Real ink is measured in Chromium
 * (`scripts/check-build.mjs`). The style is the neutral pack's own.
 */

import { describe, expect, it } from 'vitest'

import { NEUTRAL_STYLES } from '../../../shared/brand/neutral/styles'
import { directionOf, fitForm, type Fit, type Ink, type TextRuler } from './text-fit'

const [STYLE] = NEUTRAL_STYLES
if (STYLE === undefined) throw new Error('the neutral pack has no style')

/** How far letters reach above and below the baseline, as shares of the size: capitals, and the worst Arial draws (VNG-7's settings note). */
const CAPITAL = 0.716
const TALL: Readonly<Record<string, readonly [above: number, below: number]>> = {
  Ǻ: [1.006, 0],
  Ț: [CAPITAL, 0.283],
  g: [0.53, 0.211],
}
/** The next even whole number at or below a length. */
const evenDown = (px: number): number => 2 * Math.floor(px / 2)
/** Each character is this share of the size wide. */
const ADVANCE = 0.5

/** Made-up ink: every whole character as wide as the last, as tall as its tallest. */
const measure: TextRuler['inkOf'] = (text, { sizePx }): Ink => {
  const characters = [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(text)].map((c) => c.segment)
  const reach = characters.map((c) => TALL[c] ?? [CAPITAL, 0])
  return {
    leftPx: 0,
    rightPx: characters.length * ADVANCE * sizePx,
    abovePx: Math.max(...reach.map(([above]) => above)) * sizePx,
    belowPx: Math.max(...reach.map(([, below]) => below)) * sizePx,
  }
}

/** A ruler that measures so, on a device with every letter. */
const ruler = (inkOf: TextRuler['inkOf']): TextRuler => ({ inkOf, canDraw: () => true })

const fit = (name: string, ...lines: string[]): Fit =>
  fitForm({ name, lines: [lines[0] ?? '', lines[1] ?? '', lines[2] ?? ''] }, STYLE, ruler(measure))

/** The rows' baselines down from the bar's top. */
const baselines = (result: Fit): number[] => {
  if (!result.fits) throw new Error(`does not fit: ${JSON.stringify(result.problems)}`)
  return result.rows.map((row) => row.baselinePx - STYLE.bar.topPx)
}

/** The clear ink from the bar's top, between rows and to the bar's bottom. */
const clearances = (result: Fit): number[] => {
  if (!result.fits) throw new Error('does not fit')
  const inks = result.rows.map((row) => ({ ...measure(row.text, row.face, '', row.direction), at: row.baselinePx - STYLE.bar.topPx }))
  return [...inks, null].map((ink, index) => {
    const before = inks[index - 1]
    const from = before === undefined ? 0 : before.at + before.belowPx
    return (ink === null ? STYLE.bar.heightPx : ink.at - ink.abovePx) - from
  })
}

const NAME_ROOM = Math.floor((STYLE.inkRightPx - STYLE.textStartPx) / (STYLE.name.sizePx * ADVANCE))
const LINE_ROOM = Math.floor((STYLE.inkRightPx - STYLE.textStartPx) / (STYLE.line.sizePx * ADVANCE))

describe('text that clears', () => {
  it('sits on the style’s own baselines for each number of lines', () => {
    expect(baselines(fit('Jo'))).toEqual(STYLE.baselinesPx[0])
    expect(baselines(fit('Jo', 'a'))).toEqual(STYLE.baselinesPx[1])
    expect(baselines(fit('Jo', 'a', 'b'))).toEqual(STYLE.baselinesPx[2])
    expect(baselines(fit('Jo', 'a', 'b', 'c'))).toEqual(STYLE.baselinesPx[3])
  })

  it('takes its place from what is drawn, not from the row it was typed in', () => {
    const result = fit('Jo', '', '', 'Lecturer')
    expect(baselines(result)).toEqual(STYLE.baselinesPx[1])
    expect(result.fits && result.rows.map(({ row, text }) => [row, text])).toEqual([['name', 'Jo'], [2, 'Lecturer']])
  })

  it('is set in the name’s face or the line’s, from the text’s start', () => {
    const result = fit('Jo', 'Lecturer')
    expect(result.fits && result.rows.map(({ face, xPx }) => [face, xPx])).toEqual([
      [STYLE.name, STYLE.textStartPx],
      [STYLE.line, STYLE.textStartPx],
    ])
  })
})

describe('letters that would meet', () => {
  it('move apart until each keeps the clear ink, on even pixels', () => {
    const result = fit('Jo', 'Lecturer', 'IȚ', 'iǺ')
    expect(baselines(result)).not.toEqual(STYLE.baselinesPx[3])
    for (const clear of clearances(result)) expect(clear).toBeGreaterThanOrEqual(STYLE.clearInkPx)
    for (const baseline of baselines(result)) expect(baseline % 2).toBe(0)
  })

  it('move only the rows that must: the name and the first line stay where two rows below it meet', () => {
    const [name, first] = baselines(fit('Jo', 'Lecturer', 'IȚ', 'iǺȚ'))
    expect([name, first]).toEqual(STYLE.baselinesPx[3].slice(0, 2))
  })

  it('fit up to the last pixel of the bar with each number of rows, and not one more', () => {
    for (const count of [1, 2, 3, 4]) {
      const room = STYLE.bar.heightPx - (count + 1) * STYLE.clearInkPx
      const each = evenDown(room / count)
      const inkOf = (spare: number): TextRuler['inkOf'] => (text) => ({ leftPx: 0, rightPx: 1, abovePx: text === 'a' ? room - each * (count - 1) + spare : each, belowPx: 0 })
      const lineAt = (row: number): string => (row < count ? 'b' : '')
      const form = { name: 'a', lines: [lineAt(1), lineAt(2), lineAt(3)] as const }
      const full = fitForm(form, STYLE, ruler(inkOf(0)))
      expect(full.fits && full.rows.at(-1)?.baselinePx).toBe(STYLE.bar.topPx + STYLE.bar.heightPx - STYLE.clearInkPx)
      expect(fitForm(form, STYLE, ruler(inkOf(1))).fits).toBe(false)
    }
  })

  it('are named at the row that is too tall by itself, not at one that would not help', () => {
    const stacked: TextRuler['inkOf'] = (text, ...rest) => (text === 'A' ? { leftPx: 0, rightPx: 90, abovePx: 596, belowPx: 0 } : measure(text, ...rest))
    expect(fitForm({ name: 'A', lines: ['Lecturer', '', ''] }, STYLE, ruler(stacked))).toEqual({ fits: false, problems: [{ kind: 'too-tall', row: 'name', canGo: false }] })
    expect(fitForm({ name: 'A', lines: ['', '', ''] }, STYLE, ruler(stacked))).toEqual({ fits: false, problems: [{ kind: 'too-tall', row: 'name', canGo: false }] })
  })

  it('are named at the last row that would help where the bar cannot hold them clear', () => {
    expect(fit('ǺȚ', 'ǺȚ', 'ǺȚ', 'ǺȚ')).toEqual({ fits: false, problems: [{ kind: 'too-tall', row: 2, canGo: true }] })
    expect(fit('ǺȚ', 'ǺȚ', 'ǺȚ').fits).toBe(true)
  })
})

describe('text too long for the style', () => {
  it('fits to the last letter, and is refused by one more', () => {
    expect(fit('a'.repeat(NAME_ROOM), 'b'.repeat(LINE_ROOM)).fits).toBe(true)
    expect(fit('a'.repeat(NAME_ROOM + 1))).toEqual({ fits: false, problems: [{ kind: 'too-long', row: 'name', over: 'a' }] })
    expect(fit('Jo', '', 'b'.repeat(LINE_ROOM + 1))).toEqual({ fits: false, problems: [{ kind: 'too-long', row: 1, over: 'b' }] })
  })

  it('says the words that do not fit, from a word’s start', () => {
    const start = 'b'.repeat(LINE_ROOM - 4)
    expect(fit('Jo', `${start} School of Art`)).toMatchObject({ problems: [{ over: 'School of Art' }] })
  })

  it('says them from the space where the row breaks exactly at a word’s end', () => {
    expect(fit('Jo', `${'b'.repeat(LINE_ROOM)} Art`)).toMatchObject({ problems: [{ over: 'Art' }] })
  })

  it('never cuts inside what a reader sees as one character', () => {
    const scientist = '👩\u200d🔬'
    expect(fit('Jo', scientist.repeat(LINE_ROOM + 2))).toMatchObject({ problems: [{ over: scientist.repeat(2) }] })
    const accented = 'e\u0301'
    expect(fit('Jo', accented.repeat(LINE_ROOM + 1))).toMatchObject({ problems: [{ over: accented }] })
  })

  it('measures whole words, since an unfinished one can be wider', () => {
    const joining: TextRuler['inkOf'] = (text, face, ...rest) => {
      const ink = measure(text, face, ...rest)
      return { ...ink, rightPx: ink.rightPx + (text.endsWith('cd') ? 4 * face.sizePx : 0) }
    }
    const form = { name: 'Jo', lines: [`${'b'.repeat(LINE_ROOM - 5)} cdef x`, '', ''] as const }
    expect(fitForm(form, STYLE, ruler(joining))).toMatchObject({ problems: [{ kind: 'too-long', row: 0, over: 'x' }] })
  })

  it('finds the longest start of a first word that is itself too long, though a shorter one is wider', () => {
    // Codex's case of 2026-12-23, in Arial at 96 px: the ink through the word's last letters, against 3,200 px.
    const start = 'م'.repeat(81)
    const widths: Readonly<Record<string, number>> = { بدلت: 3208.27, بدلتا: 3185.25, 'بدلتا!': 3211.92 }
    const arabic: TextRuler['inkOf'] = (text) => {
      const rest = text.slice(start.length)
      const rightPx = widths[rest] ?? (rest.length > 6 ? 3300 : 3100 + rest.length)
      return { leftPx: 0, rightPx, abovePx: 70, belowPx: 20 }
    }
    const form = { name: 'Jo', lines: [`${start}بدلتا! أ`, '', ''] as const }
    expect(fitForm(form, STYLE, ruler(arabic))).toMatchObject({ problems: [{ kind: 'too-long', row: 0, over: '! أ' }] })
  })

  it('finds it past a run of characters drawn as nothing, and does not measure each (Codex’s cases of 2026-12-24)', () => {
    const start = 'م'.repeat(81) + 'بدلت'
    const joiners = '\u2060'.repeat(90)
    const arabic: TextRuler['inkOf'] = (text) => {
      const drawn = text.replaceAll('\u2060', '')
      return { leftPx: 0, rightPx: drawn.length < 85 ? 3100 : drawn === start ? 3208.27 : drawn === `${start}ا` ? 3185.25 : 3300, abovePx: 70, belowPx: 20 }
    }
    expect(fitForm({ name: 'Jo', lines: [`${start}${joiners}ا! أ`, '', ''] }, STYLE, ruler(arabic))).toMatchObject({ problems: [{ row: 0, over: '! أ' }] })

    let measured = 0
    const counting: TextRuler['inkOf'] = (text, ...rest) => {
      measured += 1
      return measure(text.replaceAll('\u200b', ''), ...rest)
    }
    const wide = 'W'.repeat(2_000)
    expect(fitForm({ name: '\u200b'.repeat(2_000) + wide, lines: ['', '', ''] }, STYLE, ruler(counting))).toMatchObject({ problems: [{ row: 'name', over: wide.slice(NAME_ROOM) }] })
    expect(measured).toBeLessThan(100)
  })

  it('keeps a letter that fits before a blank that does not, since a blank can be as wide as a letter', () => {
    // Codex's case of 2026-12-24: the blank Braille pattern, which has nothing to see and takes room.
    expect(fit('Jo', `${'b'.repeat(LINE_ROOM)}\u2800!`)).toMatchObject({ problems: [{ over: '\u2800!' }] })
  })

  it('finds the letter that joins and narrows a line past a long run of any unseen mark', () => {
    // Codex's case of its second recheck: U+FFF9, which takes no room, between two letters narrower joined than apart.
    const joining: TextRuler['inkOf'] = (text, ...rest) => measure(text.replaceAll('\ufff9', '').replace('cd', ''), ...rest)
    expect(fitForm({ name: 'Jo', lines: [`${'b'.repeat(LINE_ROOM)}c${'\ufff9'.repeat(3 * LINE_ROOM)}d!`, '', ''] }, STYLE, ruler(joining))).toMatchObject({ problems: [{ over: '!' }] })
  })

  it('keeps an accent typed after a space with its space', () => {
    expect(fit('Jo', `${'b'.repeat(LINE_ROOM)} \u0301x`)).toMatchObject({ problems: [{ over: ' \u0301x' }] })
    // An unseen joiner after the space is one character with it, and the space is still where the line is cut.
    expect(fit('Jo', `${'b'.repeat(LINE_ROOM)} \u200dx`)).toMatchObject({ problems: [{ over: ' \u200dx' }] })
  })

  it('breaks between words at a space with something joined to it, as at a space alone', () => {
    // A3 of Codex's audit, 2026-12-25: a mark or a joiner after a space is one character with it (UAX #29, GB9).
    const wide = 'M'.repeat(NAME_ROOM)
    for (const joined of ['\u200d', '\u0301', '\ufe0f', '\u200d\u200b'])
      expect(fit(`Jo Bell ${joined}${wide}`)).toMatchObject({ problems: [{ over: ` ${joined}${wide}` }] })
    // A number sign written before what it counts takes the space after it as its own (GB9b).
    expect(fit(`Jo Bell\u0600 ${wide}`)).toMatchObject({ problems: [{ over: wide }] })
    expect(fit(`Jo Bell \u0600 ${wide}`)).toMatchObject({ problems: [{ over: wide }] })
    // Codex's cases: a direction mark after such a space is the next word's; and what cannot be seen is no first word.
    expect(fit(`Jo Bell\u0600 \u200eعلي-${wide}`)).toMatchObject({ problems: [{ over: `\u200eعلي-${wide}` }] })
    for (const space of [' ', ' \u200d', ' \u0301']) expect(fit(`\u200b${space}${wide}MM`)).toMatchObject({ problems: [{ over: 'MMMM' }] })
  })

  it('fits to the last pixel either way a row runs', () => {
    const room = STYLE.inkRightPx - STYLE.textStartPx
    const back = STYLE.textStartPx - STYLE.inkLeftPx
    for (const name of ['Jo', 'نورة'])
      for (const [leftPx, rightPx, fits] of [[back, room, true], [back + 1, room, false], [back, room + 1, false]] as const)
        expect(fitForm({ name, lines: ['', '', ''] }, STYLE, ruler(() => ({ leftPx, rightPx, abovePx: 90, belowPx: 0 }))).fits).toBe(fits)
  })

  it('is refused where ink reaches back past the left bound', () => {
    const back: TextRuler['inkOf'] = (text, ...rest) => ({ ...measure(text, ...rest), leftPx: STYLE.textStartPx - STYLE.inkLeftPx + 1 })
    expect(fitForm({ name: 'j', lines: ['', '', ''] }, STYLE, ruler(back))).toMatchObject({ problems: [{ kind: 'too-long', row: 'name' }] })
  })
})

describe('a letter the device has no typeface for', () => {
  const lacking = (...gone: string[]): TextRuler => ({ inkOf: measure, canDraw: (character) => !gone.includes(character) })

  it('is named at its row, each once, before anything else about the row', () => {
    const form = { name: '王𱍐𱍐', lines: [`${'b'.repeat(LINE_ROOM)}𱍐b`, 'Lecturer', ''] as const }
    expect(fitForm(form, STYLE, lacking('𱍐'))).toEqual({
      fits: false,
      problems: [
        { kind: 'no-letters', row: 'name', letters: '𱍐' },
        { kind: 'no-letters', row: 0, letters: '𱍐' },
      ],
    })
  })

  it('is quoted with all it is joined to, never in parts (Codex\'s cases of 2026-12-24)', () => {
    const lettersOf = (name: string, gone: string) => fitForm({ name, lines: ['', '', ''] }, STYLE, lacking(gone))
    expect(lettersOf('Jo 👩\u200d🔬', '🔬')).toMatchObject({ problems: [{ kind: 'no-letters', letters: '👩\u200d🔬' }] })
    expect(lettersOf('Rene\u0301e', '\u0301')).toMatchObject({ problems: [{ kind: 'no-letters', letters: 'e\u0301' }] })
  })

  it('is never a character drawn as nothing', () => {
    const joined = 'Jo \u200d\ufe0f'
    expect(fitForm({ name: joined, lines: ['', '', ''] }, STYLE, lacking(' ', '\u200d', '\ufe0f')).fits).toBe(true)
  })
})

describe('every problem at once', () => {
  it('is given from the top, a missing name first', () => {
    const long = 'b'.repeat(LINE_ROOM + 1)
    expect(fit(' ', long, '', long)).toEqual({
      fits: false,
      problems: [
        { kind: 'no-name', row: 'name' },
        { kind: 'too-long', row: 0, over: 'b' },
        { kind: 'too-long', row: 2, over: 'b' },
      ],
    })
  })

  it('is a missing name alone for an empty form', () => {
    expect(fit('')).toEqual({ fits: false, problems: [{ kind: 'no-name', row: 'name' }] })
  })
})

describe('the way a row runs', () => {
  it('is its first letter’s, whatever stands before it', () => {
    expect(['نورة', '«עברית»', '12 نورة', '(א) Jo', '\u0640نورة!', '\u200fJo'].map(directionOf)).toEqual(Array(6).fill('rtl'))
    expect(['Jo نورة', '李明', '2024', '', '…'].map(directionOf)).toEqual(['ltr', 'ltr', 'ltr', 'ltr', 'ltr'])
  })

  // A2 of Codex's audit, 2026-12-25: the class is Unicode's Bidi_Class, which a character's being a letter does not say.
  it('is that of the first character Unicode calls strong, a letter or not', () => {
    // Class L: a Roman numeral, a circled letter, a Devanagari digit and full stop, a Braille cell, a vowel sign.
    expect(['Ⅱ. علي', 'Ⓐ علي', '१ علي', '। علي', '⠓ علي', '\u093e علي'].map(directionOf)).toEqual(Array(6).fill('ltr'))
    // Classes R and AL: an N'Ko digit, a Hebrew hyphen and an Arabic question mark.
    expect(['߁ Jo', '־ Jo', '؟ Jo'].map(directionOf)).toEqual(Array(3).fill('rtl'))
  })

  it('is not that of a digit, a sign, a mark or a letter Unicode calls neutral', () => {
    // An Arabic digit, number sign and vowel mark, a bracket kept among the Arabic letters, and a modifier letter.
    const weak = ['7', '٢', '۲', '\u0600', '\u064b', '﴾', '①', '€', '😀', 'ʹ']
    expect(weak.map((one) => directionOf(`${one} Jo علي`))).toEqual(weak.map(() => 'ltr'))
    expect(weak.map((one) => directionOf(`${one} علي Jo`))).toEqual(weak.map(() => 'rtl'))
  })

  it('is not that of a letter inside an isolate, one in another among them', () => {
    expect(['\u2066Dr\u2069 نورة', '\u2067\u2066Dr\u2069 Jo\u2069 نورة'].map(directionOf)).toEqual(['rtl', 'rtl'])
    expect(['\u2068نورة\u2069 Jo', '\u2069Jo', '\u2067نورة'].map(directionOf)).toEqual(['ltr', 'ltr', 'ltr'])
  })

  it('is given to the measurer and the row, whose text still starts at the text’s start', () => {
    const seen: string[] = []
    const result = fitForm({ name: 'نورة', lines: ['Lecturer', '', ''] }, STYLE, ruler((text, face, family, direction) => {
      seen.push(direction)
      return measure(text, face, family, direction)
    }))
    expect(new Set(seen)).toEqual(new Set(['rtl', 'ltr']))
    expect(result.fits && result.rows.map(({ direction, xPx }) => [direction, xPx])).toEqual([
      ['rtl', STYLE.textStartPx],
      ['ltr', STYLE.textStartPx],
    ])
  })
})
