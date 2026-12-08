/**
 * The browser's own `Intl` writers (VH-105, A-17; UVT-15): each language's
 * numbers, lists, durations and days, and the fallback each keeps where a
 * formatter or a locale is missing, so a formatting feature is never a reason
 * a page cannot run.
 */

import { describe, expect, it } from 'vitest'

import {
  dateFormatter,
  durationFormatter,
  durationParts,
  listFormatter,
  numberFormatter,
  percentFormatter,
  unitFormatter,
} from './intl'

describe('numbers and lists', () => {
  it('writes a number with the locale’s grouping, or without when asked', () => {
    expect(numberFormatter('en-GB')(3840)).toBe(new Intl.NumberFormat('en-GB').format(3840))
    expect(numberFormatter('zh-Hans')(3840)).toBe(new Intl.NumberFormat('zh-Hans').format(3840))
    expect(numberFormatter('en-GB', { useGrouping: false })(3840)).toBe('3840')
  })

  it('writes a number plainly where the locale is not one', () => {
    expect(numberFormatter('not a locale')(3840)).toBe('3840')
  })

  it('joins nouns as each language joins them', () => {
    const items = ['a name', 'a role', 'a style']
    expect(listFormatter('en-GB')(items)).toBe(
      new Intl.ListFormat('en-GB', { type: 'conjunction', style: 'long' }).format(items),
    )
    expect(listFormatter('zh-Hans')(items)).toBe(
      new Intl.ListFormat('zh-Hans', { type: 'conjunction', style: 'long' }).format(items),
    )
    expect(listFormatter('en-GB', 'disjunction')(items)).toBe(
      new Intl.ListFormat('en-GB', { type: 'disjunction', style: 'long' }).format(items),
    )
    // Each language's own join, not the fallback's commas.
    expect(listFormatter('zh-Hans')(items)).not.toBe(items.join(', '))
  })

  it('joins with commas where the locale is not one', () => {
    expect(listFormatter('not a locale')(['a', 'b'])).toBe('a, b')
  })

  it('writes a fraction as a whole percentage, and a quantity with its unit', () => {
    expect(percentFormatter('en-GB')(0.14)).toBe(
      new Intl.NumberFormat('en-GB', { style: 'percent', maximumFractionDigits: 0 }).format(0.14),
    )
    expect(unitFormatter('en-GB', 'megabyte', { maximumFractionDigits: 0 })(12)).toBe(
      new Intl.NumberFormat('en-GB', {
        style: 'unit',
        unit: 'megabyte',
        maximumFractionDigits: 0,
      }).format(12),
    )
    expect(unitFormatter('not a locale', 'megabyte')(12)).toBe('12 megabyte')
  })
})

describe('durations', () => {
  it('keeps the parts worth saying', () => {
    expect(durationParts(5003)).toEqual({ hours: 1, minutes: 23 })
    expect(durationParts(3600)).toEqual({ hours: 1 })
    expect(durationParts(252.4)).toEqual({ minutes: 4, seconds: 12 })
    expect(durationParts(120)).toEqual({ minutes: 2 })
    expect(durationParts(0.4)).toEqual({ seconds: 0 })
  })

  it('writes a duration in words, joined as the locale joins units', () => {
    const native = (locale: string, style: Intl.ListFormatStyle): string => {
      const unit = (u: string, v: number): string =>
        new Intl.NumberFormat(locale, { style: 'unit', unit: u, unitDisplay: 'long' }).format(v)
      return new Intl.ListFormat(locale, { type: 'unit', style }).format([
        unit('minute', 4),
        unit('second', 12),
      ])
    }
    expect(durationFormatter('en-GB', 'narrow')({ minutes: 4, seconds: 12 })).toBe(
      native('en-GB', 'narrow'),
    )
    // Chinese differs from the English fallback, so a formatter that always fell back would fail here.
    const chinese = durationFormatter('zh-Hans', 'narrow')({ minutes: 4, seconds: 12 })
    expect(chinese).toBe(native('zh-Hans', 'narrow'))
    expect(chinese).not.toBe('4 minutes 12 seconds')
  })

  it('joins English words with a space where the formatters are missing', () => {
    const write = durationFormatter('en-GB', 'narrow', {})
    expect(write({ hours: 1, minutes: 1 })).toBe('1 hour 1 minute')
  })
})

describe('days', () => {
  it('writes a calendar day long, in the language, never the day before', () => {
    const day = new Date(Date.UTC(2026, 11, 8))
    for (const locale of ['en-GB', 'zh-Hans', 'ms-MY']) {
      expect(dateFormatter(locale)('2026-12-08')).toBe(
        new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeZone: 'UTC' }).format(day),
      )
    }
    expect(dateFormatter('en-GB')('2026-12-08')).toContain('8')
  })

  it('shows anything that is not a real ISO day as given', () => {
    expect(dateFormatter('en-GB')('2026-02-31')).toBe('2026-02-31')
    expect(dateFormatter('en-GB')('8 December')).toBe('8 December')
    expect(dateFormatter('not a locale')('2026-12-08')).toBe('2026-12-08')
  })
})
