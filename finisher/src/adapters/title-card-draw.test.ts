/**
 * The title card's draw (VH-127), over the fake measure that
 * `src/core/title-card.test.ts` fits by: a wide character draws one size wide,
 * a space a quarter, anything else a half.
 */

import { describe, expect, it } from 'vitest'

import { CARD_ROLES } from '../config/cards'
import {
  fit,
  staffCardBlocks,
  type CardBlock,
  type CardFonts,
  type FrameSize,
  type StaffCardText,
} from '../core/title-card'
import { drawTitleCard, type CardContext } from './title-card-draw'

const WIDE = /[\u2E80-\u9FFF\u3000-\u303F\uF900-\uFAFF\uFF00-\uFFEF]/u

const sizeOf = (font: string): number => Number(/([\d.]+)px/u.exec(font)![1])

function fakeMeasure(font: string, text: string): number {
  const px = sizeOf(font)
  let width = 0
  for (const character of text) width += WIDE.test(character) ? px : /\s/u.test(character) ? px / 4 : px / 2
  return width
}

const FONTS: CardFonts = { families: { heading: 'Heading', body: 'Body' }, measure: fakeMeasure }

const HD: FrameSize = { widthPx: 1920, heightPx: 1080 }
const UHD: FrameSize = { widthPx: 3840, heightPx: 2160 }

const NONE: StaffCardText = { title: '', department: '', authors: '', date: '' }
const card = (text: Partial<StaffCardText>): CardBlock[] => staffCardBlocks({ ...NONE, ...text })
/** `n` four-letter words: each 2 sizes wide, a quarter-size space between. */
const words = (n: number): string => Array.from({ length: n }, () => 'abcd').join(' ')

/** Title, department, authors and date that overfill a 16:9 card at full size; worked out in `title-card.test.ts`. */
const TALL = { title: words(21), department: words(20), authors: words(20), date: words(2) }

interface Call {
  readonly op: 'rect' | 'text'
  readonly style: string
  readonly text?: string
  readonly font?: string
  readonly xPx: number
  readonly yPx: number
  readonly widthPx: number
  readonly heightPx?: number
}

/** A 2D context that records what is drawn, measuring with the fake. */
function recorder(): { context: CardContext; calls: Call[] } {
  const calls: Call[] = []
  const context = {
    fillStyle: '' as CardContext['fillStyle'],
    font: '',
    textAlign: 'start' as CanvasTextAlign,
    textBaseline: 'alphabetic' as CanvasTextBaseline,
    fillRect(xPx: number, yPx: number, widthPx: number, heightPx: number) {
      calls.push({ op: 'rect', style: this.fillStyle as string, xPx, yPx, widthPx, heightPx })
    },
    fillText(text: string, xPx: number, yPx: number) {
      const widthPx = fakeMeasure(this.font, text)
      calls.push({ op: 'text', style: this.fillStyle as string, text, font: this.font, xPx, yPx, widthPx })
    },
    measureText(text: string) {
      const px = sizeOf(this.font)
      return {
        width: fakeMeasure(this.font, text),
        fontBoundingBoxAscent: px * 0.8,
        fontBoundingBoxDescent: px * 0.2,
      } as TextMetrics
    },
  }
  return { context, calls }
}

describe('drawTitleCard', () => {
  it('fills the whole frame with the ground, then draws every line in the ink inside the safe area', () => {
    const { context, calls } = recorder()
    const result = fit(card(TALL), HD, FONTS)
    drawTitleCard(context, result, FONTS.families, { ground: 'GROUND', ink: 'INK' })
    expect(calls[0]).toEqual({ op: 'rect', style: 'GROUND', xPx: 0, yPx: 0, widthPx: 1920, heightPx: 1080 })
    const texts = calls.slice(1)
    expect(texts.every((call) => call.op === 'text' && call.style === 'INK')).toBe(true)
    const { safe } = result
    for (const call of texts) {
      expect(call.xPx).toBeGreaterThanOrEqual(safe.xPx)
      expect(call.xPx + call.widthPx).toBeLessThanOrEqual(safe.xPx + safe.widthPx + 1e-6)
      expect(call.yPx).toBeGreaterThan(safe.yPx)
      expect(call.yPx).toBeLessThan(safe.yPx + safe.heightPx)
    }
    // Every word of every field is drawn once, in order.
    expect(texts.map((call) => call.text).join(' ')).toBe(
      [TALL.title, TALL.department, TALL.authors, TALL.date].join(' '),
    )
  })

  it('draws at the fitted size in frame pixels, so a 4K card is drawn twice as large', () => {
    const { context, calls } = recorder()
    drawTitleCard(context, fit(card({ title: 'Welcome' }), UHD, FONTS), FONTS.families, { ground: 'G', ink: 'I' })
    expect(calls[1]!.font).toBe(`bold ${2 * CARD_ROLES.staffTitle.maxPx}px Heading`)
  })

  it('never draws a refused card', () => {
    const { context, calls } = recorder()
    const refused = fit(card({ date: words(14) }), HD, FONTS)
    expect(() => drawTitleCard(context, refused, FONTS.families, { ground: '#10263b', ink: '#ffffff' })).toThrow()
    expect(calls).toEqual([])
  })
})
