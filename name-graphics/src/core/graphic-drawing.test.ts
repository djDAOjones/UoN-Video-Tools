/**
 * VNG-6: the graphic's drawing and its motion as data, for the neutral
 * pack's own style at the sizes and frame rate the output uses. Its pixels
 * are checked where a canvas draws them.
 */

import { describe, expect, it } from 'vitest'

import { NEUTRAL_STYLES } from '../../../shared/brand/neutral/styles'
import { FRAME_RATE, OUTPUT_SIZES } from '../config/output'
import { drawingOf, frameCount, opacityAt } from './graphic-drawing'
import { directionOf } from './text-fit'

const [STYLE] = NEUTRAL_STYLES
if (STYLE === undefined) throw new Error('the neutral pack has no style')

/** A graphic of the name and lines given, each row on the style's own baseline, as `fitForm` places words that clear. */
const draw = (...lines: string[]) =>
  drawingOf(
    ['Jo Bell', ...lines].map((text, at) => ({
      row: at === 0 ? 'name' : ([0, 1, 2] as const)[at - 1] ?? 0,
      text,
      face: at === 0 ? STYLE.name : STYLE.line,
      direction: directionOf(text),
      xPx: STYLE.textStartPx,
      baselinePx: STYLE.bar.topPx + (STYLE.baselinesPx[lines.length]?.[at] ?? Number.NaN),
    })),
    STYLE,
  )

/** A colour's three channels, 0 to 255. */
const channels = (hex: string): number[] => [1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16))
const linear = (value: number): number => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4)
/** WCAG's relative luminance of channels in linear light. */
const luminance = ([red = 0, green = 0, blue = 0]: number[]): number => 0.2126 * red + 0.7152 * green + 0.0722 * blue

describe('the drawing', () => {
  it('sets the words over the bar, each row in its place and face', () => {
    const { bar, texts } = draw('Lecturer in Film', 'School of Education')
    expect(bar).toEqual({ leftPx: 192, topPx: 1476, widthPx: 3456, heightPx: 576, colour: '#161616', opacity: 0.95 })
    expect(texts.map(({ text, xPx, baselinePx, face }) => [text, xPx, baselinePx, face.sizePx, face.weight])).toEqual([
      ['Jo Bell', 320, 1666, 128, 700],
      ['Lecturer in Film', 320, 1810, 96, 400],
      ['School of Education', 320, 1954, 96, 400],
    ])
    expect(new Set(texts.map(({ colour }) => colour))).toEqual(new Set(['#ffffff']))
  })

  it('has the logo\'s square where the style has one, as the style has it, and none otherwise', () => {
    const square = { leftPx: 0, topPx: 0, widthPx: 4, heightPx: 4 }
    const logo = { box: square, part: square, behind: '#222222' }
    expect(drawingOf([], { ...STYLE, logo }).logo).toEqual(logo)
    expect('logo' in draw()).toBe(false)
  })

  it('keeps each row\'s own direction, set from the same start', () => {
    const { texts } = draw('محاضر في الأفلام', '电影系讲师')
    expect(texts.map(({ direction, xPx }) => [direction, xPx])).toEqual([['ltr', 320], ['rtl', 320], ['ltr', 320]])
  })

  it.each([[[]], [['a']], [['a', 'b']], [['a', 'b', 'c']]])('halves to whole pixels at the smaller size, with lines %j', (lines) => {
    const half = OUTPUT_SIZES.hd.width / OUTPUT_SIZES.uhd.width
    const { bar, texts } = draw(...lines)
    const lengths = [bar.leftPx, bar.topPx, bar.widthPx, bar.heightPx, ...texts.flatMap(({ xPx, baselinePx, face }) => [xPx, baselinePx, face.sizePx])]
    expect(lengths.map((px) => px * half).every(Number.isInteger)).toBe(true)
  })

  it('keeps the bar inside the graphics-safe area, 5% from each edge', () => {
    const { bar } = draw()
    const { width, height } = OUTPUT_SIZES.uhd
    expect(bar.leftPx).toBeGreaterThanOrEqual(width * 0.05)
    expect(bar.leftPx + bar.widthPx).toBeLessThanOrEqual(width * 0.95)
    expect(bar.topPx + bar.heightPx).toBeLessThanOrEqual(height * 0.95)
  })

  it('keeps its words at 7:1 over a white picture and a black one, blended either way', () => {
    const { bar, text, barOpacity } = STYLE.colours
    const words = luminance(channels(text).map((value) => linear(value / 255)))
    for (const picture of [0, 1]) {
      const over = (value: number): number => value * barOpacity + picture * (1 - barOpacity)
      const blends = [
        channels(bar).map((value) => linear(over(value / 255))),
        channels(bar).map((value) => over(linear(value / 255))),
      ]
      for (const blend of blends) expect((words + 0.05) / (luminance(blend) + 0.05)).toBeGreaterThanOrEqual(7)
    }
  })
})

describe('the motion', () => {
  const { timing } = STYLE
  const frames = Array.from({ length: frameCount(timing, FRAME_RATE) }, (_, frame) => opacityAt(frame, timing, FRAME_RATE))

  it('runs the owner\'s timing: in by frame 50, whole to frame 200, gone at frame 248, the last', () => {
    expect(frames).toHaveLength(249)
    expect(frames[0]).toBe(0)
    expect(frames[49]).toBeLessThan(1)
    expect(frames.slice(50, 201).every((opacity) => opacity === 1)).toBe(true)
    expect(frames[201]).toBeLessThan(1)
    expect(frames[248]).toBeCloseTo(0, 10)
  })

  it('only rises, then only falls, half shown halfway through each fade', () => {
    const rises = frames.slice(1, 51).every((opacity, at) => opacity > (frames[at] ?? 1))
    const falls = frames.slice(201).every((opacity, at) => opacity < (frames[at + 200] ?? 0))
    expect([rises, falls]).toEqual([true, true])
    expect(frames[25]).toBeCloseTo(0.5, 10)
    // Away from the middle, where a plain fade would read 0.2: gentle at both ends.
    expect(frames[10]).toBeCloseTo(0.104, 10)
    expect(frames[40]).toBeCloseTo(0.896, 10)
    expect(frames[224]).toBeCloseTo(0.5, 10)
  })

  it('shows nothing before it starts or after it ends', () => {
    expect(opacityAt(-1, timing, FRAME_RATE)).toBe(0)
    expect(opacityAt(300, timing, FRAME_RATE)).toBe(0)
  })
})
