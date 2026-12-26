/**
 * VNG-6: the check of the built page's files fails what it should. The files
 * are made and read in a browser by `npm run check:build`; here the judging
 * alone is held to readings of a good file, and of each fault.
 */

import { describe, expect, it } from 'vitest'

import type { GraphicStyle } from '../../shared/brand/graphic-style'
import { NEUTRAL_STYLES } from '../../shared/brand/neutral/styles'
import { fileFaults, leastContrast, placeRows, readFrame, toleranceOf, withoutLatin, type FileReading, type FrameReading, type LogoReading } from '../scripts/check-files.mjs'

const [first] = NEUTRAL_STYLES
if (first === undefined) throw new Error('the neutral pack has no style')
const STYLE = first
const UHD = { width: 3840, height: 2160 }
/** Every pack's own styles, found and not named. */
const PACK_STYLES = Object.values(import.meta.glob<readonly GraphicStyle[]>('../../shared/brand/*/styles.ts', { eager: true, import: 'OWN_STYLES' })).flat()
const WHITE = [255, 255, 255, 255] as const
/** A frame as decoded, the bar this opaque and the words as far shown as it is. */
const frame = (alpha: number): FrameReading => ({ about: 1, most: alpha === 0 ? 1 : 255, faint: alpha === 0 ? 0.6 : 1000, stray: 0, bar: [22, 22, 22, alpha], barApart: 0, barColours: [[[22, 22, 22, alpha], 1000]], barLeast: alpha, word: [255, 255, 255, Math.round((alpha / 242) * 255)], rowColours: [[[WHITE, 1000]]], words: 20, apart: 7, mixApart: 0, ink: [1000, 2000] })
const VIDEO: FileReading = {
  ...UHD,
  container: 'WebM',
  codec: 'vp9',
  packets: 249,
  seconds: 9.96,
  frames: { first: frame(0), rising: frame(121), held: frame(242), falling: frame(122), last: frame(0) },
}
const STILL: FileReading = { ...UHD, frames: { held: { ...frame(242), about: 0, apart: 0 } } }
const video = (changed: Partial<FileReading>, style = STYLE) => fileFaults({ ...VIDEO, ...changed }, { ...UHD, isVideo: true }, style)
const videoFrame = (name: string, changed: Partial<FrameReading>) => video({ frames: { ...VIDEO.frames, [name]: { ...frame(242), ...changed } } })

it('passes the files as they are made', () => {
  expect(video({})).toEqual([])
  expect(fileFaults(STILL, { ...UHD, isVideo: false }, STYLE)).toEqual([])
})

it.each([
  ['the smaller frame', video({ width: 1920, height: 1080 })],
  ['another container', video({ container: 'Matroska' })],
  ['another codec', video({ codec: 'av1' })],
  ['a frame short', video({ packets: 248 })],
  ['a second long', video({ seconds: 10.96 })],
  ['a frame not read', video({ frames: { held: frame(242) } })],
  ['something about the bar', videoFrame('held', { about: 40 })],
  ['a bar that starts shown', videoFrame('first', {})],
  ['a bar that never goes', videoFrame('last', {})],
  ['words that start shown', video({ frames: { ...VIDEO.frames, first: { ...frame(0), most: 255, word: WHITE } } })],
  ['a mark left on the bar at the end', video({ frames: { ...VIDEO.frames, last: { ...frame(0), most: 40 } } })],
  // Codex's cases of its second recheck, 2026-12-24.
  ['a bar left faint all over at the end', video({ frames: { ...VIDEO.frames, last: { ...frame(0), most: 12, faint: 667 } } })],
  ['a rise without its name', videoFrame('rising', { bar: [22, 22, 22, 121], word: [251, 251, 251, 127], apart: 478 })],
  ['a near-black bar darkened by half as it rises', videoFrame('rising', { bar: [11, 11, 11, 121], word: [255, 255, 255, 128] })],
  ['a rise with the bar bare', videoFrame('rising', { bar: [22, 22, 22, 121], word: [22, 22, 22, 121] })],
  ['words darkened as they rise', videoFrame('rising', { bar: [22, 22, 22, 121], word: [128, 128, 128, 128] })],
  ['a bar darkened as it falls', videoFrame('falling', { bar: [8, 8, 8, 122], word: [255, 255, 255, 128] })],
  ['words that do not rise with the bar', videoFrame('rising', { bar: [22, 22, 22, 121] })],
  ['words that do not fall with the bar', videoFrame('falling', { bar: [22, 22, 22, 122] })],
  ['a rise the bar has not begun', videoFrame('rising', { bar: [22, 22, 22, 30], word: [255, 255, 255, 128] })],
  ['a fall the bar has not begun', videoFrame('falling', { word: [255, 255, 255, 128] })],
  ['an opaque bar', videoFrame('held', { bar: [22, 22, 22, 255] })],
  ['no words', videoFrame('held', { words: 0 })],
])('fails a video with %s', (_, faults) => {
  expect(faults).toHaveLength(1)
})

it('fails a still whose bar is two steps out, and one with a ground', () => {
  const still = (changed: Partial<FrameReading>) => fileFaults({ ...STILL, frames: { held: { ...frame(242), about: 0, apart: 0, ...changed } } }, { ...UHD, isVideo: false }, STYLE)
  expect(still({ bar: [22, 22, 22, 239] })).toHaveLength(1)
  expect(still({ about: 1 })).toHaveLength(1)
})

it('fails words under 7:1 by the colours decoded, though the bar is within its tolerance', () => {
  expect(leastContrast([22, 22, 22, 242], WHITE)).toBeGreaterThan(9)
  // Codex's case: words a shade off white, over a bar at its tolerance's edge.
  expect(videoFrame('held', { bar: [22, 22, 22, 232], barColours: [[[22, 22, 22, 232], 1000]], word: [249, 249, 249, 255], rowColours: [[[WHITE, 1000]], [[[249, 249, 249, 255], 1000]]] })).toEqual([expect.stringContaining('at 6.76:1')])
  // Pale in every frame, and in the style, so its colour is the same held and fading, and the contrast alone is wrong.
  const pale = video(
    {
      frames: Object.fromEntries(
        Object.entries(VIDEO.frames).map(([name, read]) => {
          const bar = [60, 60, 60, name === 'held' ? 232 : read.bar[3]] as const
          return [name, { ...read, bar, barColours: [[bar, 1000]] as const }]
        }),
      ),
    },
    { ...STYLE, colours: { ...STYLE.colours, bar: '#3c3c3c' } },
  )
  expect(pale).toEqual([expect.stringContaining('under 7:1')])
})

it('takes a fading bar at the last whole number of its range', () => {
  const falling = (alpha: number) => videoFrame('falling', { bar: [22, 22, 22, alpha], word: [255, 255, 255, 128] })
  expect(falling(141)).toEqual([])
  expect(falling(142)).toEqual([expect.stringContaining('not 102 to 141')])
})

describe('a file read pixel by pixel', () => {
  // The frame in little, a sixteenth of the native frame each way, its letters standing in as upright strokes.
  const SCALE = 1 / 16
  const SMALL = { width: UHD.width * SCALE, height: UHD.height * SCALE }
  const BAR = { left: STYLE.bar.leftPx * SCALE, top: Math.round(STYLE.bar.topPx * SCALE), width: STYLE.bar.widthPx * SCALE, height: STYLE.bar.heightPx * SCALE }
  /** How much of each of the bar's pixels a row's letters cover: strokes four wide with a soft side, half the name's size tall. */
  const ROWS = STYLE.baselinesPx[3].map((baselinePx) => {
    const baseline = Math.floor(baselinePx * SCALE)
    return Array.from({ length: BAR.width * BAR.height }, (_, n) => {
      const [x, y] = [(n % BAR.width) - STYLE.name.sizePx * SCALE, Math.floor(n / BAR.width)]
      if (x < 0 || x >= 80 || y >= baseline || y < baseline - 4) return 0
      return [255, 255, 255, 255, 128, 0, 0, 0][x % 8] ?? 0
    })
  })
  type Pixel = readonly [number, number, number, number]
  // A letter's soft side is half white over the bar.
  const [CLEAR, DARK, LETTER, SOFT]: readonly Pixel[] = [[0, 0, 0, 0], [22, 22, 22, 242], [255, 255, 255, 255], [142, 142, 142, 249]] as const
  if (CLEAR === undefined || DARK === undefined || LETTER === undefined || SOFT === undefined) throw new Error('a colour is missing')
  /** The faults of a still, or of a video's held frame, whose bar holds, at each place across and down it, what `drawn` gives. */
  const faultsOf = (drawn: (x: number, y: number, cover: number) => Pixel, isVideo = false): string[] => {
    const pixels = new Uint8ClampedArray(SMALL.width * SMALL.height * 4)
    for (let n = 0; n < BAR.width * BAR.height; n += 1) {
      const [x, y] = [n % BAR.width, Math.floor(n / BAR.width)]
      pixels.set(drawn(x, y, Math.max(...ROWS.map((row) => row[n] ?? 0))), 4 * ((BAR.top + y) * SMALL.width + BAR.left + x))
    }
    const held = readFrame(pixels, SMALL.width, ROWS, { bar: STYLE.bar, scale: SCALE, about: isVideo ? 1 / SCALE : 0, ...toleranceOf(isVideo) })
    return isVideo ? videoFrame('held', held) : fileFaults({ ...UHD, frames: { held } }, { ...UHD, isVideo }, STYLE)
  }
  const good = (_x: number, _y: number, cover: number): Pixel => (cover === 255 ? LETTER : cover > 0 ? SOFT : DARK)

  it('passes as it is made', () => {
    expect([faultsOf(good), faultsOf(good, true)]).toEqual([[], []])
  })

  it('fails with a white square on the bar and no words (C3 of Codex’s audit, 2026-12-25)', () => {
    expect(faultsOf((x, y) => (x >= 100 && x < 112 && y >= 4 && y < 16 ? LETTER : DARK))).toEqual(expect.arrayContaining([expect.stringContaining('shows its words, opaque white, on ')]))
  })

  it.each([0, 1, 2, 3])('fails with row %i of its words missing', (missing) => {
    const gone = Math.floor((STYLE.baselinesPx[3][missing] ?? 0) * SCALE)
    expect(faultsOf((x, y, cover) => good(x, y, y < gone && y >= gone - 4 ? 0 : cover))).toEqual([expect.stringContaining('of its letters\' edges'), expect.stringContaining('pixels apart'), expect.stringContaining('has words at 1.00:1')])
  })

  // C4 of the same audit: the words read as they should, and the bar at its right end.
  it('fails with the left half of its bar missing', () => {
    expect(faultsOf((x, y, cover) => (cover < 255 && x < BAR.width / 2 ? CLEAR : good(x, y, cover))).join()).toContain('has a hole in its bar')
  })

  it.each([
    ['a hole in its bar', CLEAR, 'has a hole in its bar'],
    ['a slightly paler place in its bar', [25, 25, 25, 242] as const, 'of its bar apart from the rest'],
  ])('fails with %s', (_, colour, fault) => {
    const y = Math.floor(STYLE.baselinesPx[3][0] * SCALE) - 2
    expect(faultsOf((x, down, cover) => (down === y && x === 100 ? colour : good(x, down, cover)))).toContainEqual(expect.stringContaining(fault))
  })

  // Codex's cases of its third read, each within a video's allowance for ripples but for how much of the bar it takes.
  it.each([
    ['a third of its bar thin enough to lose 7:1', (x: number, y: number, cover: number): Pixel => (cover === 0 && x < BAR.width / 3 ? [22, 22, 22, 230] : good(x, y, cover)), 'under 7:1'],
    ['a white stripe along the top of its bar', (x: number, y: number, cover: number): Pixel => (y === 0 ? [255, 255, 255, 242] : good(x, y, cover)), 'of its bar apart from the rest'],
    // Of its fourth: two kinds of pixel, each too few by itself, each under 7:1 by its own colour and opacity together.
    ['two small places in its bar thin or pale enough to lose 7:1', (x: number, y: number, cover: number): Pixel => (y === 1 && x < 12 ? (x < 6 ? [22, 22, 22, 230] : [30, 30, 30, 232]) : good(x, y, cover)), 'under 7:1'],
  ])('fails a video with %s', (_, drawn, fault) => {
    expect(faultsOf(drawn, true)).toContainEqual(expect.stringContaining(fault))
  })

  // Of its fifth: letters a shade off white, in one row of the four.
  it('fails a video whose bar is thin enough to lose 7:1 with one row of its words alone', () => {
    const firstRow = Math.floor(STYLE.baselinesPx[3][0] * SCALE)
    const thin = (off: number) => faultsOf((_x, y, cover) => (cover === 0 ? [22, 22, 22, 232] : cover === 255 && y < firstRow ? [off, off, off, 255] : cover === 255 ? LETTER : SOFT), true)
    expect(thin(255)).toEqual([])
    expect(thin(249)).toEqual([expect.stringContaining('at 6.76:1')])
  })

  // Codex's cross-lane read of 2026-12-25 (VNG-24): one letter of a row alone, which the row's middle colour never shows.
  it('fails a video whose bar is thin enough to lose 7:1 with one letter of its words alone', () => {
    const firstRow = Math.floor(STYLE.baselinesPx[3][0] * SCALE)
    const textStart = STYLE.name.sizePx * SCALE
    const thin = (off: number) =>
      faultsOf((x, y, cover) => (cover === 0 ? [22, 22, 22, 232] : cover === 255 && y < firstRow && x < textStart + 8 ? [off, off, off, 255] : cover === 255 ? LETTER : SOFT), true)
    expect(thin(255)).toEqual([])
    expect(thin(249)).toEqual([expect.stringContaining('at 6.76:1')])
    // The same letter keeps 7:1 on the bar as it is made, but for one pixel of the bar.
    const onOne = (x: number, y: number, cover: number): Pixel => (x === 0 && y === 0 ? [22, 22, 22, 232] : cover === 255 && y < firstRow && x < textStart + 8 ? [249, 249, 249, 255] : good(x, y, cover))
    expect(faultsOf(onOne, true)).toEqual([])
  })

  it('passes a video with places thinner and places paler, each over 7:1', () => {
    expect(faultsOf((x, y, cover) => (y === 1 && x < 16 ? (x < 8 ? [22, 22, 22, 232] : [30, 30, 30, 242]) : good(x, y, cover)), true)).toEqual([])
    // Nor is a colour made up of three parts of the bar: its middle in each channel is under 7:1, and none of it is.
    const parts = [[27, 22, 27, 232], [22, 27, 22, 232], [27, 27, 27, 242]] as const
    expect(faultsOf((x, y, cover) => (cover === 0 ? (parts[Math.floor((3 * x) / BAR.width)] ?? CLEAR) : good(x, y, cover)), true)).toEqual([])
  })
})

it('fails a video with a hole in its bar, which its ripples never make', () => {
  expect(videoFrame('held', { barLeast: 230, barApart: 0.05 })).toEqual([])
  // Codex's case: a hole so near a letter that the bar is not read there for its colour.
  expect(videoFrame('held', { barLeast: 0 })).toEqual([expect.stringContaining('has a hole in its bar')])
  expect(videoFrame('rising', { bar: [22, 22, 22, 121], barLeast: 121, word: [255, 255, 255, 128], barApart: 40 })).toEqual([expect.stringContaining('of its bar apart from the rest')])
})

it('fails a held bar or words in another colour than the style’s, and takes a video’s for a few steps out', () => {
  const still = (changed: Partial<FrameReading>) => fileFaults({ ...STILL, frames: { held: { ...frame(242), about: 0, apart: 0, ...changed } } }, { ...UHD, isVideo: false }, STYLE)
  expect(still({ bar: [22, 25, 22, 242] })).toEqual([expect.stringContaining('has the bar at 22, 25, 22, not #161616')])
  expect(still({ word: [253, 255, 255, 255] })).toEqual([expect.stringContaining('has the words at 253, 255, 255, not #ffffff')])
  expect(videoFrame('held', { bar: [22, 27, 22, 242] })).toEqual([])
  expect(video({ frames: Object.fromEntries(Object.entries(VIDEO.frames).map(([name, read]) => [name, { ...read, bar: [22, 31, 22, read.bar[3]] as const }])) })).toEqual([expect.stringContaining('has the bar at 22, 31, 22')])
})

describe('a style with its pack’s logo (VNG-7)', () => {
  const own = PACK_STYLES.find(({ id }) => id === 'blueBar')
  if (own?.logo === undefined) throw new Error('no pack has the style blueBar, with its logo')
  const { bar: BAR, logo } = own
  const BLUE = [16, 38, 59] as const
  const LOGO: LogoReading = { white: WHITE, behind: [...BLUE, 255], whiteApart: 0, behindApart: 0, besideApart: 0, mixApart: 0, seeThrough: 0, least: 255, leftPx: 145, topPx: 114, widthPx: 258, heightPx: 348 }
  /** A frame as decoded, this much of the graphic shown. */
  const shown = (share: number, logo: Partial<LogoReading> = {}): FrameReading => {
    const [whole, bar] = [Math.round(255 * share), [...BLUE, Math.round(242 * share)] as const]
    return { ...frame(bar[3]), bar, barColours: [[bar, 1000]], word: [255, 255, 255, whole], logo: { ...LOGO, white: [255, 255, 255, whole], behind: [...BLUE, whole], least: whole, ...logo } }
  }
  /** Every frame read, the tower at these bounds in each. */
  const framesWith = (logo: Partial<LogoReading> = {}) => ({ first: shown(0, logo), rising: shown(0.5, logo), held: shown(1, logo), falling: shown(0.5, logo), last: shown(0, logo) })
  const FRAMES = framesWith()
  const faults = (name: string, logo: Partial<LogoReading>) => fileFaults({ ...VIDEO, frames: { ...FRAMES, [name]: shown(FRAMES[name as 'held'].word[3] / 255, logo) } }, { ...UHD, isVideo: true }, own)

  it('passes as it is made', () => {
    expect(fileFaults({ ...VIDEO, frames: FRAMES }, { ...UHD, isVideo: true }, own)).toEqual([])
    expect(fileFaults({ ...STILL, frames: { held: { ...shown(1), about: 0, apart: 0 } } }, { ...UHD, isVideo: false }, own)).toEqual([])
  })

  it.each([
    ['a square that does not rise with the bar', faults('rising', { white: WHITE, least: 128 }), 'logo\'s white at 255 of 255 in its rising frame'],
    ['a tower that does not fall with the bar', faults('falling', { behind: [...BLUE, 255], least: 128 }), 'logo\'s colour behind at 255 of 255 in its falling frame'],
    ['a square darkened as it rises', faults('rising', { white: [128, 128, 128, 128] }), 'logo\'s white in another colour'],
    ['a tower darkened as it falls', faults('falling', { behind: [8, 19, 30, 128] }), 'logo\'s colour behind in another colour'],
    ['a square that is not white', faults('held', { white: [245, 245, 245, 255] }), 'logo\'s white at 245, 245, 245'],
    ['a tower in another colour', faults('held', { behind: [16, 38, 90, 255] }), 'logo\'s colour behind at 16, 38, 90'],
    // Codex's cases of its read of stage 5, 2026-12-26.
    ['a square a little see-through while it is held', faults('held', { white: [255, 255, 255, 245], behind: [...BLUE, 245], least: 245 }), 'logo\'s white at 245 of 255 in its held frame, not 249 to 255'],
    ['a bar pale beside its square', faults('held', { besideApart: 1000 }), 'of its bar beside the logo\'s square'],
    ['a tower that moves as it rises', faults('rising', { leftPx: 148 }), 'at 148, 114, in its rising frame'],
    ['a hole in its square', faults('held', { least: 200 }), 'hole in its logo\'s square'],
    ['some of its square’s white gone', faults('held', { whiteApart: 60 }), '60.00 in a thousand of its logo\'s white'],
    ['some of its tower gone', faults('held', { behindApart: 60 }), '60.00 of the colour behind'],
    ['a tower too far to the right', faults('held', { leftPx: 148 }), 'through its logo, at 148, 114'],
    ['a tower too small', faults('held', { heightPx: 345 }), 'shows 258 × 345 through its logo'],
  ])('fails a video with %s', (_, found, fault) => {
    expect(found).toContainEqual(expect.stringContaining(fault))
  })

  // As the real file at 1920 × 1080 reads: a few letters' edges tinted, and a few places of the bar rippled light, in different places.
  it('takes a few tinted letters’ edges on the bar’s lightest places, and one in a thousand on most of the bar', () => {
    const RIPPLE = [60, 60, 70, 242] as const
    const tinted = (edge: readonly [number, number, number, number], share: number) => {
      const held = { ...shown(1), barColours: [[[...BLUE, 242], 998], [RIPPLE, 2]] as const, rowColours: [[[WHITE, 1000 - share], [edge, share]]] as const }
      return fileFaults({ ...VIDEO, frames: { ...FRAMES, held } }, { ...UHD, isVideo: true }, own)
    }
    const [EDGE, DIM] = [[215, 240, 240, 255], [215, 215, 215, 255]] as const
    expect(leastContrast(RIPPLE, WHITE)).toBeGreaterThan(7)
    expect(leastContrast(RIPPLE, EDGE)).toBeLessThan(7)
    expect(leastContrast([...BLUE, 242], EDGE)).toBeGreaterThan(7)
    expect(tinted(EDGE, 15)).toEqual([])
    expect(tinted(EDGE, 80)).toEqual([expect.stringContaining('under 7:1 on 80.00 in a thousand of a row')])
    expect(tinted(DIM, 1)).toEqual([])
    expect(tinted(DIM, 1.1)).toEqual([expect.stringContaining('on most of its bar on 1.10')])
  })

  // Codex's case of its third recheck, 2026-12-26: three tints over 7:1, and one pixel of 2,400 under it, on a few places of the bar.
  it('judges a row as a whole by its letters’ own contrasts, not by one of them nor by a colour it has not', () => {
    const row = (pale: number) => [[[255, 252, 250, 255], 800 / 2.4], [[250, 255, 250, 255], 800 / 2.4], [[250, 252, 255, 255], (800 - pale) / 2.4], [[250, 251, 250, 255], pale / 2.4]] as const
    const held = (pale: number) => ({ ...shown(1), barColours: [[[...BLUE, 242], 998], [[...BLUE, 235], 2]] as const, rowColours: [row(pale)] })
    const faulty = (pale: number) => fileFaults({ ...VIDEO, frames: { ...FRAMES, held: held(pale) } }, { ...UHD, isVideo: true }, own)
    expect(faulty(1)).toEqual([])
    expect(faulty(800)).toEqual([expect.stringContaining('has letters at 6.97:1')])
  })

  // And of its fourth: shares that add up to a hair over 20 in one order, and to 20 in the other.
  it('takes as many tinted letters as it says, whatever order their colours come in', () => {
    const greys = (counts: readonly (readonly [number, number])[]) => {
      const row = counts.map(([grey, count]) => [[grey, grey, grey, 255], (count / 2400) * 1000] as const)
      const held = { ...shown(1), barColours: [[[...BLUE, 242], 998], [[...BLUE, 235], 2]] as const, rowColours: [row] }
      return fileFaults({ ...VIDEO, frames: { ...FRAMES, held } }, { ...UHD, isVideo: true }, own)
    }
    const counts = [[250, 43], [249, 1], [248, 4], [255, 2352]] as const
    expect([greys(counts), greys(counts.toReversed())]).toEqual([[], []])
    expect(greys([[250, 44], [249, 1], [248, 4], [255, 2351]])).toEqual([expect.stringContaining('under 7:1 on 20.42 in a thousand of a row')])
  })

  // And of its sixth: the bar of the 4K Dark bar, one pixel in a thousand of it thin, and the same with one pixel fewer.
  it('allows one in a thousand of the bar to the pixel', () => {
    const thin = (count: number, of: number) => {
      const barColours = [[[22, 22, 22, 242], ((of - count) / of) * 1000], [[22, 22, 22, 230], (count / of) * 1000]] as const
      return fileFaults({ ...VIDEO, frames: { ...FRAMES, held: { ...shown(1), barColours } } }, { ...UHD, isVideo: true }, own)
    }
    expect(leastContrast([22, 22, 22, 230], WHITE)).toBeLessThan(7)
    expect(thin(1900, 1_900_000)).toEqual([])
    expect(thin(1900, 1_899_999)).toEqual([expect.stringContaining('has words at 6.76:1')])
    // The largest area there is, a whole frame at 3840 × 2160 less what makes a thousandth of it fall just under a whole pixel.
    expect(thin(8294, 8_294_000)).toEqual([])
    expect(thin(8294, 8_293_999)).toEqual([expect.stringContaining('has words at 6.76:1')])
  })

  // Codex's case of its recheck, 2026-12-26: the middle of each channel, together, is a colour the bar nowhere has.
  it('passes a bar of three colours each over 7:1, though the middle of their channels is under', () => {
    const parts = [[16, 40, 52, 234], [20, 38, 60, 234], [20, 40, 60, 242]] as const
    const bar = [20, 40, 60, 234] as const
    expect([leastContrast(bar, WHITE) < 7, ...parts.map((part) => leastContrast(part, WHITE) > 7)]).toEqual([true, true, true, true])
    const held = { ...shown(1), bar, barColours: parts.map((part) => [part, 1000 / 3] as const) }
    expect(fileFaults({ ...VIDEO, frames: { ...FRAMES, held } }, { ...UHD, isVideo: true }, own)).toEqual([])
  })

  it('takes a tower 2 px out at either size in a video, and 1 px out in the smaller still', () => {
    const HD = { width: 1920, height: 1080 }
    const half = (widthPx: number) => ({ leftPx: 73, topPx: 57, widthPx, heightPx: 174 })
    const small = (widthPx: number, isVideo: boolean) =>
      fileFaults(isVideo ? { ...VIDEO, ...HD, frames: framesWith(half(widthPx)) } : { ...HD, frames: { held: { ...shown(1, half(widthPx)), about: 0, apart: 0 } } }, { ...HD, isVideo }, own)
    expect([small(127, true), small(128, false)]).toEqual([[], []])
    expect(small(126, true)).toEqual(['rising', 'held', 'falling'].map((name): unknown => expect.stringMatching(new RegExp(`^shows 126 × 174 through its logo.* in its ${name} frame`))))
    expect(small(127, false)).toEqual([expect.stringContaining('shows 127 × 174 through its logo')])
  })

  it('fails a still whose ink passes its bounds, 12 px from the square and 5% from the right', () => {
    const inked = (from: number, to: number) => fileFaults({ ...STILL, frames: { held: { ...shown(1), about: 0, apart: 0, ink: [from, to] } } }, { ...UHD, isVideo: false }, own)
    expect(inked(780, 3648)).toEqual([])
    expect(inked(779, 2000)).toEqual([expect.stringContaining('has ink from 779 to 2000')])
    expect(inked(900, 3649)).toEqual([expect.stringContaining('has ink from 900 to 3649')])
  })

  it('fails a file read without its square, and a square no one has given bounds for', () => {
    const bare = { ...frame(242), bar: [...BLUE, 242] as const, barColours: [[[...BLUE, 242], 1000]] as const, about: 0, apart: 0 }
    expect(fileFaults({ ...STILL, frames: { held: bare } }, { ...UHD, isVideo: false }, own)).toEqual([expect.stringContaining('without its logo\'s square')])
    expect(fileFaults({ ...STILL, frames: { held: { ...shown(1), about: 0, apart: 0 } } }, { ...UHD, isVideo: false }, { ...own, id: 'other' })).toEqual([expect.stringContaining('whose bounds nothing here gives for other')])
  })

  describe('read pixel by pixel', () => {
    // The frame in little, a quarter of the native frame each way: a square with an upright tower of whole pixels, and a
    // name standing in as upright strokes.
    const SCALE = 1 / 4
    const SMALL = { width: UHD.width * SCALE, height: UHD.height * SCALE }
    const AT = { left: logo.box.leftPx * SCALE, top: BAR.topPx * SCALE, size: logo.box.widthPx * SCALE, width: BAR.widthPx * SCALE }
    const TOWER = { left: 36, top: 28, right: 100, bottom: 115 }
    const isTower = (x: number, y: number) => x >= TOWER.left && x < TOWER.right && y >= TOWER.top && y < TOWER.bottom
    /** The tower's soft side, half white over the blue. */
    const isSoft = (x: number, y: number) => x === TOWER.left - 1 && y >= TOWER.top && y < TOWER.bottom
    const cover = Array.from({ length: AT.size ** 2 }, (_, n) => {
      const [x, y] = [n % AT.size, Math.floor(n / AT.size)]
      return isTower(x, y) ? 0 : isSoft(x, y) ? 128 : 255
    })
    const row = Array.from({ length: AT.width * AT.size }, (_, n) => {
      const [x, y] = [n % AT.width, Math.floor(n / AT.width)]
      return x >= 33 && x < 233 && y >= 60 && y < 84 && x % 8 < 4 ? 255 : 0
    })
    type Pixel = readonly [number, number, number, number]
    const [CLEAR, DARK, LETTER]: readonly [Pixel, Pixel, Pixel] = [[0, 0, 0, 0], [...BLUE, 242], [255, 255, 255, 255]]
    /** The faults of a still, or of a video's held frame, `drawn` giving what is at each place across and down from the square's corner, or nothing where it is as it is made. */
    const faultsOf = (drawn: (x: number, y: number) => Pixel | undefined, isVideo = false): string[] => {
      const pixels = new Uint8ClampedArray(SMALL.width * SMALL.height * 4)
      for (let y = -4; y < AT.size + 4; y += 1)
        for (let x = -4; x < AT.size + AT.width; x += 1) {
          const isInside = x >= 0 && y >= 0 && y < AT.size
          const made = !isInside ? CLEAR : x < AT.size ? (isTower(x, y) ? ([...BLUE, 255] as const) : isSoft(x, y) ? ([136, 147, 157, 255] as const) : LETTER) : row[y * AT.width + x - AT.size] === 255 ? LETTER : DARK
          pixels.set(drawn(x, y) ?? made, 4 * ((AT.top + y) * SMALL.width + AT.left + x))
        }
      const light = isVideo ? { light: { shares: [0.2126, 0.7152, 0.0722], reachPx: 4, tintTolerance: 36 } as const } : {}
      const held = readFrame(pixels, SMALL.width, [row], { bar: BAR, scale: SCALE, about: isVideo ? 4 / SCALE : 0, ...toleranceOf(isVideo), ...light, logo: { box: logo.box, cover, below: 100 } })
      return fileFaults(isVideo ? { ...VIDEO, ...SMALL, frames: { ...framesWith({ leftPx: TOWER.left, topPx: TOWER.top, widthPx: TOWER.right - TOWER.left, heightPx: TOWER.bottom - TOWER.top }), held } } : { ...SMALL, frames: { held } }, { ...SMALL, isVideo }, own)
    }

    it('passes as it is made', () => {
      expect([faultsOf(() => undefined), faultsOf(() => undefined, true)]).toEqual([[], []])
    })

    it.each([
      ['a mark beside its square', (x: number, y: number) => (x === -1 && y === 40 ? LETTER : undefined), 'is not clear about the square and the bar'],
      ['a hole in its square', (x: number, y: number) => (x === 5 && y === 5 ? CLEAR : undefined), 'has a hole in its logo\'s square'],
      ['no tower', (x: number, y: number) => (isTower(x, y) ? LETTER : undefined), 'logo\'s colour behind at 255, 255, 255'],
      ['no square', (x: number) => (x >= 0 && x < AT.size ? CLEAR : undefined), 'logo\'s white at 0 of 255'],
      ['a window missing from its tower', (x: number, y: number) => (x === 50 && y === 60 ? LETTER : undefined), 'of the colour behind apart'],
      ['its tower two pixels over', (x: number, y: number) => (x >= 0 && x < AT.size && y >= 0 && y < AT.size ? (isTower(x - 2, y) ? ([...BLUE, 255] as const) : LETTER) : undefined), 'through its logo, at 38, 28'],
      ['a square a pixel short of the bar', (x: number, y: number) => (x === AT.size - 1 && y >= 0 && y < AT.size ? CLEAR : undefined), 'has a hole in its logo\'s square'],
    ])('fails with %s', (_, drawn, fault) => {
      expect(faultsOf(drawn)).toContainEqual(expect.stringContaining(fault))
    })

    // Codex's cases of its read of stage 5, 2026-12-26: a red as light as the blue, and a stripe where a video's edge is not read with the bar.
    it.each([
      ['a quarter of its tower red', (x: number, y: number): Pixel | undefined => (isTower(x, y) && x < TOWER.left + 16 ? [160, 0, 0, 255] : undefined), 'of the colour behind apart'],
      ['its tower\'s edge red', (x: number, y: number): Pixel | undefined => (isTower(x, y) && x < TOWER.left + 2 ? [160, 0, 0, 255] : undefined), 'of the colour behind apart'],
      ['a white stripe down the start of its bar', (x: number, y: number): Pixel | undefined => (x >= AT.size && x < AT.size + 4 && y >= 0 && y < AT.size ? LETTER : undefined), 'of its bar beside the logo\'s square'],
      // And of its recheck.
      ['a part of its square a little see-through', (x: number, y: number): Pixel | undefined => (x >= 0 && x < 32 && y >= 0 && y < AT.size ? [255, 255, 255, 245] : undefined), 'of its logo\'s square see-through'],
      ['a part of its square a little more see-through than the rest', (x: number, y: number): Pixel | undefined => (x >= 0 && x < AT.size && y >= 0 && y < AT.size ? (x < 32 ? [255, 255, 255, 245] : isTower(x, y) ? [...BLUE, 251] : isSoft(x, y) ? [136, 147, 157, 251] : [255, 255, 255, 251]) : undefined), 'of its logo\'s square see-through'],
      ['its tower\'s soft side a little see-through', (x: number, y: number): Pixel | undefined => (isSoft(x, y) ? [136, 147, 157, 245] : undefined), 'of its logo\'s square see-through'],
      ['its bar thin enough beside its square to lose 7:1', (x: number, y: number): Pixel | undefined => (x >= AT.size + 2 && x < AT.size + 4 && y >= 0 && y < AT.size ? [...BLUE, 232] : undefined), 'under 7:1'],
      ['its bar begun higher', (x: number, y: number): Pixel | undefined => (x >= AT.size && y < 0 ? DARK : undefined), 'shows past its edge'],
      ['its tower\'s soft side green', (x: number, y: number): Pixel | undefined => (isSoft(x, y) ? [136, 255, 0, 255] : undefined), 'of its logo\'s, other than a mix'],
      ['a part of its bar red', (x: number, y: number): Pixel | undefined => (x >= AT.size + 300 && x < AT.size + 330 && y >= 40 && y < 70 ? [160, 0, 0, 242] : undefined), 'of its bar apart from the rest'],
    ])('fails a video with %s', (_, drawn, fault) => {
      expect(faultsOf(drawn, true)).toContainEqual(expect.stringContaining(fault))
    })

    it('fails a still with one place of its tower\'s soft side green', () => {
      expect(faultsOf((x, y) => (isSoft(x, y) && y === 60 ? [136, 255, 0, 255] : undefined))).toEqual([expect.stringContaining('of its logo\'s, other than a mix')])
    })

    it('fails a still with one place of its words yellow', () => {
      expect(faultsOf((x, y) => (x === AT.size + 40 && y === 70 ? [255, 255, 0, 255] : undefined))).toContainEqual(expect.stringContaining('of its words\' pixels apart from the rest'))
    })

    // A video keeps one colour to four pixels, so a white letter's edge on the blue is tinted, as light as ever.
    it('passes a video whose letters are tinted at their edges, and fails one with a letter gone', () => {
      const isEdge = (x: number, y: number) => row[y * AT.width + x - AT.size] === 255 && (x - AT.size) % 8 === 0
      expect(faultsOf((x, y) => (x >= AT.size && y >= 0 && y < AT.size && isEdge(x, y) ? [225, 255, 255, 255] : undefined), true)).toEqual([])
      expect(faultsOf((x, y) => (x >= AT.size + 33 && x < AT.size + 49 && y >= 60 && y < 84 ? DARK : undefined), true)).toContainEqual(expect.stringContaining('of its words\' pixels apart from the rest'))
    })
  })
})

it('expects each row on the style’s own baseline, or as far under the one before as the clear ink asks, on an even pixel', () => {
  const style = { baselinesPx: STYLE.baselinesPx, clearInkPx: 12, barHeightPx: 576 }
  const plain = { abovePx: 70, belowPx: 20 }
  expect(placeRows([plain, plain, plain, plain], style)).toEqual([142, 286, 406, 526])
  // "IȚ" above "iǺ", by the Notes' measurements in Arial: 27.1 px below the one and 96.6 px above the other.
  expect(placeRows([plain, { abovePx: 70, belowPx: 27.1 }, { abovePx: 96.6, belowPx: 0 }, plain], style)).toEqual([142, 286, 422, 526])
  expect(placeRows([{ abovePx: 140, belowPx: 0 }, plain], style)).toEqual([262, 406])
  // "iǺȚ" last: down past the bar's bottom, so up again, and the row before it with it (Codex, 2026-12-26).
  expect(placeRows([plain, plain, { abovePx: 70, belowPx: 27.1 }, { abovePx: 96.6, belowPx: 27.1 }], style)).toEqual([142, 286, 400, 536])
})

it('takes a stack’s faces for Latin letters out, and leaves the rest before the system’s own sans-serif', () => {
  expect(withoutLatin(STYLE.fontFamily)).toBe("'PingFang SC', 'Microsoft YaHei', 'Noto Sans CJK SC', 'Noto Sans SC', sans-serif")
  expect(withoutLatin("Arial, 'PingFang SC'")).toBe("'PingFang SC', sans-serif")
})
