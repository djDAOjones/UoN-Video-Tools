/**
 * The UoN pack's own style, as data: the owner's rulings and choices (Name
 * Graphics' PLAN-18), its place in the frame, its words and its timing. Name
 * Graphics' `brands/uon/styles.test.ts` (VNG-7), moved here with the pack
 * (UVT-28) but for what its own drawing, fade and offer do with a style, which
 * stay its tests; every pack's contrast is `../graphic-style.test.ts`'s.
 */

import { describe, expect, it } from 'vitest'

import { packTokens, resolve } from '../pack-tokens'
import { OWN_STYLES } from './styles'

const [STYLE] = OWN_STYLES
if (STYLE === undefined) throw new Error('the pack has no style of its own')
const { bar, logo, colours, timing } = STYLE

/** The native frame every length is in, `../graphic-style.ts`. */
const { width, height } = { width: 3840, height: 2160 }

/** Arial's capitals, as a share of its size. */
const CAPITAL = 0.716

it('is one style, Blue bar', () => {
  expect(OWN_STYLES.map(({ id }) => id)).toEqual(['blueBar'])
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
    expect(colours.barOpacity).toBe(0.95)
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

  it('are white, 132 px from the square, the name bold over regular lines', () => {
    expect(colours.text).toBe('#ffffff')
    expect(STYLE.textStartPx - (logo.box.leftPx + logo.box.widthPx)).toBe(132)
    expect([STYLE.name.weight, STYLE.line.weight]).toEqual([700, 400])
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
})

it('comes and goes on the owner’s timing: in over 2.00 s, held 6.00 s, out over 1.92 s', () => {
  expect(timing).toEqual({ fadeInSeconds: 2, heldSeconds: 6, fadeOutSeconds: 1.92 })
})
