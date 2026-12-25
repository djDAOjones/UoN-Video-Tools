/**
 * VNG-7: a pack's own style through this tool's code: the order the form
 * offers it in, the drawing and the fade. Cut from `brands/uon/styles.test.ts`
 * when the packs moved to `../shared/brand/` (VNG-17); the style's own numbers
 * are held there, beside it. The style is found by its id, no pack named.
 */

import { expect, it } from 'vitest'

import type { FrameRect, GraphicStyle } from '../../shared/brand/graphic-style'
import { NEUTRAL_STYLES } from '../../shared/brand/neutral/styles'
import { FRAME_RATE, OUTPUT_SIZES } from '../src/config/output'
import { offeredStyles } from '../src/config/styles'
import { drawingOf, frameCount, opacityAt } from '../src/core/graphic-drawing'

const packStyles = Object.values(
  import.meta.glob<readonly GraphicStyle[]>('../../shared/brand/*/styles.ts', { eager: true, import: 'OWN_STYLES' }),
)
const OWN_STYLES = packStyles.find((styles) => styles.some(({ id }) => id === 'blueBar')) ?? []
const [STYLE] = OWN_STYLES
if (STYLE?.logo === undefined) throw new Error('no pack has the style blueBar, with its logo')
const { bar, logo, timing } = STYLE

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

it('is one style, before Dark bar in its pack’s build, which opens on it', () => {
  expect(offeredStyles(OWN_STYLES, NEUTRAL_STYLES).map(({ id }) => id)).toEqual(['blueBar', 'darkBar'])
})

it('is drawn white over the blue, 132 px from the square, which is drawn with its words', () => {
  const { logo: square, bar: ground, texts } = draw('Lecturer in Film', 'School of Education')
  expect(square).toEqual(logo)
  expect(ground).toEqual({ ...bar, colour: '#10263b', opacity: 0.95 })
  expect(texts.map(({ xPx, baselinePx, face, colour }) => [xPx, baselinePx, face.sizePx, face.weight, colour])).toEqual([
    [900, 1666, 128, 700, '#ffffff'],
    [900, 1810, 96, 400, '#ffffff'],
    [900, 1954, 96, 400, '#ffffff'],
  ])
})

it('stands in the frame this tool saves: 5% from its left and bottom, the bar to its right edge, whole pixels at the smaller size', () => {
  const { uhd, hd } = OUTPUT_SIZES
  expect([logo.box.leftPx, logo.box.topPx + logo.box.heightPx]).toEqual([uhd.width * 0.05, uhd.height * 0.95])
  expect([bar.leftPx + bar.widthPx, STYLE.inkRightPx]).toEqual([uhd.width, uhd.width * 0.95])
  const sides = ({ leftPx, topPx, widthPx, heightPx }: FrameRect): number[] => [leftPx, topPx, widthPx, heightPx]
  const lengths = [...sides(logo.box), ...sides(bar), STYLE.textStartPx, STYLE.name.sizePx, STYLE.line.sizePx, ...STYLE.baselinesPx.flat()]
  expect(lengths.map((px) => (px * hd.width) / uhd.width).every(Number.isInteger)).toBe(true)
})

it('comes and goes on the owner’s timing: in over 2.00 s, held 6.00 s, out over 1.92 s', () => {
  const shown = (frame: number): number => opacityAt(frame, timing, FRAME_RATE)
  expect(frameCount(timing, FRAME_RATE)).toBe(249)
  expect(frameCount(timing, FRAME_RATE) / FRAME_RATE).toBe(9.96)
  expect([shown(0), shown(248)]).toEqual([0, 0])
  const whole = Array.from({ length: 249 }, (_, frame) => frame).filter((frame) => shown(frame) === 1)
  expect([whole[0], whole.at(-1), whole.length]).toEqual([50, 200, 151])
})
