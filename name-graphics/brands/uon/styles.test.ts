/**
 * VNG-7: the UoN pack's own style, as data: the owner's rulings and choices
 * (PLAN-18), its place in the frame, its contrast and its timing, through the
 * same drawing and fade as every style. Its pixels are for
 * the built page's checks, once the page draws it.
 */

import { describe, expect, it } from 'vitest'

import { FRAME_RATE, OUTPUT_SIZES } from '../../src/config/output'
import { offeredStyles } from '../../src/config/styles'
import { drawingOf, frameCount, opacityAt } from '../../src/core/graphic-drawing'
import { luminance, packTokens, resolve } from '../../test/pack-tokens'
import { NEUTRAL_STYLES } from '../neutral/styles'
import { OWN_STYLES } from './styles'

const [STYLE] = OWN_STYLES
if (STYLE === undefined) throw new Error('the pack has no style of its own')
const { bar, logo, colours, timing } = STYLE
const { width, height } = OUTPUT_SIZES.uhd

/** Arial's capitals, as a share of its size. */
const CAPITAL = 0.716

/** A graphic of the name and lines given, each row where `fitForm` puts words that clear: from the style's start, on its own baselines. */
const draw = (...lines: string[]) =>
  drawingOf(
    ['Jo Bell', ...lines].map((text, at) => ({
      row: at === 0 ? 'name' : (([0, 1, 2] as const)[at - 1] ?? 0),
      text,
      face: at === 0 ? STYLE.name : STYLE.line,
      direction: 'ltr',
      xPx: STYLE.textStartPx,
      baselinePx: bar.topPx + (STYLE.baselinesPx[lines.length]?.[at] ?? Number.NaN),
    })),
    STYLE,
  )

it('is one style, before Dark bar in this pack’s build, which opens on it', () => {
  expect(offeredStyles(OWN_STYLES, NEUTRAL_STYLES).map(({ id }) => id)).toEqual(['blueBar', 'darkBar'])
})

describe('the square and the bar', () => {
  it('stand 5% clear of the frame’s left and bottom, one height, side by side, the bar to the frame’s right edge', () => {
    expect(logo.box).toEqual({ leftPx: width * 0.05, topPx: 1476, widthPx: 576, heightPx: 576 })
    expect(logo.box.topPx + logo.box.heightPx).toBe(height * 0.95)
    expect(bar).toEqual({ leftPx: logo.box.leftPx + logo.box.widthPx, topPx: 1476, widthPx: 3072, heightPx: 576 })
    expect(bar.leftPx + bar.widthPx).toBe(width)
  })

  it('are in the pack’s Nottingham Blue', () => {
    const blue = resolve(packTokens('uon').light, '--uon-brand-blue')
    expect([colours.bar, logo.behind]).toEqual([blue, blue])
    expect(Math.round(colours.barOpacity * 255)).toBe(242)
  })
})

describe('the words', () => {
  it('keep one size whatever the number of lines, centred in the bar from the name’s capitals to the last baseline', () => {
    expect([STYLE.name.sizePx, STYLE.line.sizePx]).toEqual([128, 96])
    for (const baselines of STYLE.baselinesPx) {
      const above = baselines[0] - CAPITAL * STYLE.name.sizePx
      const below = bar.heightPx - (baselines.at(-1) ?? 0)
      // On even pixels, so to the nearest one.
      expect(Math.abs(above - below), String(baselines)).toBeLessThanOrEqual(1)
    }
    expect(STYLE.baselinesPx.map((rows) => rows.slice(1).map((row, at) => row - (rows[at] ?? 0)))).toEqual([[], [144], [144, 144], [144, 120, 120]])
  })

  it('are drawn white over the blue, 132 px from the square, which is drawn with them', () => {
    const { logo: square, bar: ground, texts } = draw('Lecturer in Film', 'School of Education')
    expect(square).toEqual(logo)
    expect(ground).toEqual({ ...bar, colour: '#10263b', opacity: 0.95 })
    expect(texts.map(({ xPx, baselinePx, face, colour }) => [xPx, baselinePx, face.sizePx, face.weight, colour])).toEqual([
      [900, 1666, 128, 700, '#ffffff'],
      [900, 1810, 96, 400, '#ffffff'],
      [900, 1954, 96, 400, '#ffffff'],
    ])
  })

  it('stay on the bar, clear of the square, and 5% from the frame’s right edge', () => {
    expect([STYLE.clearInkPx, STYLE.inkLeftPx]).toEqual([12, 780])
    expect(STYLE.inkRightPx).toBe(width * 0.95)
    expect(STYLE.inkRightPx - STYLE.textStartPx).toBe(2748)
  })

  it('are set in Arial or a face of its widths, then the Chinese faces the page names, then whatever the system has', () => {
    const families = (stack: string): string[] => stack.split(',').map((family) => family.trim().replaceAll("'", ''))
    expect(families(STYLE.fontFamily)).toEqual([
      'Arial', 'Liberation Sans', 'Arimo', 'Helvetica',
      'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', 'Noto Sans CJK SC', 'Noto Sans SC', 'Source Han Sans SC',
      'sans-serif',
    ])
    // The page's own Chinese faces, in its order; the graphic adds the name Linux gives Noto's.
    const chinese = families(resolve(packTokens('uon').light, '--font-cjk')).slice(0, -1)
    expect(families(STYLE.fontFamily).filter((family) => chinese.includes(family))).toEqual(chinese)
  })

  it('read at 7:1 over a white picture and a black one, blended in sRGB values or in linear light', () => {
    const channels = (hex: string): number[] => [1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16) / 255)
    const linear = (value: number): number => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4)
    const light = ([red = 0, green = 0, blue = 0]: number[]): number => 0.2126 * red + 0.7152 * green + 0.0722 * blue
    const words = luminance(colours.text)
    for (const picture of [0, 1]) {
      const over = (value: number): number => colours.barOpacity * value + (1 - colours.barOpacity) * picture
      const encoded = light(channels(colours.bar).map((value) => linear(over(value))))
      const inLight = light(channels(colours.bar).map((value) => over(linear(value))))
      for (const ground of [encoded, inLight]) expect((words + 0.05) / (ground + 0.05)).toBeGreaterThanOrEqual(7)
    }
  })
})

it('halves to whole pixels at the smaller size', () => {
  const half = OUTPUT_SIZES.hd.width / width
  const lengths = [
    ...[logo.box, bar].flatMap(({ leftPx, topPx, widthPx, heightPx }) => [leftPx, topPx, widthPx, heightPx]),
    STYLE.textStartPx, STYLE.name.sizePx, STYLE.line.sizePx,
    ...STYLE.baselinesPx.flat(),
  ]
  expect(lengths.map((px) => px * half).every(Number.isInteger)).toBe(true)
})

it('comes and goes on the owner’s timing: in over 2.00 s, held 6.00 s, out over 1.92 s', () => {
  expect(timing).toEqual({ fadeInSeconds: 2, heldSeconds: 6, fadeOutSeconds: 1.92 })
  const shown = (frame: number): number => opacityAt(frame, timing, FRAME_RATE)
  expect(frameCount(timing, FRAME_RATE)).toBe(249)
  expect(frameCount(timing, FRAME_RATE) / FRAME_RATE).toBe(9.96)
  expect([shown(0), shown(248)]).toEqual([0, 0])
  const whole = Array.from({ length: 249 }, (_, frame) => frame).filter((frame) => shown(frame) === 1)
  expect([whole[0], whole.at(-1), whole.length]).toEqual([50, 200, 151])
})
