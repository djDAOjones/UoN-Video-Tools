/**
 * VNG-6: the check of the built page's files fails what it should. The files
 * are made and read in a browser by `npm run check:build`; here the judging
 * alone is held to readings of a good file, and of each fault.
 */

import { describe, expect, it } from 'vitest'

import { NEUTRAL_STYLES } from '../../shared/brand/neutral/styles'
import { fileFaults, leastContrast, readFrame, toleranceOf, type FileReading, type FrameReading } from '../scripts/check-files.mjs'

const [first] = NEUTRAL_STYLES
if (first === undefined) throw new Error('the neutral pack has no style')
const STYLE = first
const UHD = { width: 3840, height: 2160 }
const WHITE = [255, 255, 255, 255] as const
/** A frame as decoded, the bar this opaque and the words as far shown as it is. */
const frame = (alpha: number): FrameReading => ({ about: 1, most: alpha === 0 ? 1 : 255, faint: alpha === 0 ? 0.6 : 1000, bar: [22, 22, 22, alpha], barApart: 0, barColours: [[[22, 22, 22, alpha], 1000]], barLeast: alpha, word: [255, 255, 255, Math.round((alpha / 242) * 255)], rowWords: [WHITE], rowColours: [[[WHITE, 1000]]], words: 20, apart: 7 })
const VIDEO: FileReading = {
  ...UHD,
  container: 'WebM',
  codec: 'vp9',
  packets: 249,
  seconds: 9.96,
  frames: { first: frame(0), rising: frame(121), held: frame(242), falling: frame(122), last: frame(0) },
}
const STILL: FileReading = { ...UHD, frames: { held: { ...frame(242), about: 0 } } }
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
  const still = (changed: Partial<FrameReading>) => fileFaults({ ...STILL, frames: { held: { ...frame(242), about: 0, ...changed } } }, { ...UHD, isVideo: false }, STYLE)
  expect(still({ bar: [22, 22, 22, 239] })).toHaveLength(1)
  expect(still({ about: 1 })).toHaveLength(1)
})

it('fails words under 7:1 by the colours decoded, though the bar is within its tolerance', () => {
  expect(leastContrast([22, 22, 22, 242], WHITE)).toBeGreaterThan(9)
  // Codex's case: words a shade off white, over a bar at its tolerance's edge.
  expect(videoFrame('held', { bar: [22, 22, 22, 232], barColours: [[[22, 22, 22, 232], 1000]], word: [249, 249, 249, 255], rowWords: [WHITE, [249, 249, 249, 255]] })).toEqual([expect.stringContaining('at 6.76:1')])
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
  const [CLEAR, DARK, LETTER]: readonly Pixel[] = [[0, 0, 0, 0], [22, 22, 22, 242], [255, 255, 255, 255]] as const
  if (CLEAR === undefined || DARK === undefined || LETTER === undefined) throw new Error('a colour is missing')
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
  const good = (_x: number, _y: number, cover: number): Pixel => (cover === 255 ? LETTER : cover > 0 ? [138, 138, 138, 248] : DARK)

  it('passes as it is made', () => {
    expect([faultsOf(good), faultsOf(good, true)]).toEqual([[], []])
  })

  it('fails with a white square on the bar and no words (C3 of Codex’s audit, 2026-12-25)', () => {
    expect(faultsOf((x, y) => (x >= 100 && x < 112 && y >= 4 && y < 16 ? LETTER : DARK))).toEqual(expect.arrayContaining([expect.stringContaining('shows its words, opaque white, on ')]))
  })

  it.each([0, 1, 2, 3])('fails with row %i of its words missing', (missing) => {
    const gone = Math.floor((STYLE.baselinesPx[3][missing] ?? 0) * SCALE)
    expect(faultsOf((x, y, cover) => good(x, y, y < gone && y >= gone - 4 ? 0 : cover))).toEqual([expect.stringContaining('pixels apart'), expect.stringContaining('has words at 1.00:1')])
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
    const thin = (off: number) => faultsOf((_x, y, cover) => (cover === 0 ? [22, 22, 22, 232] : cover === 255 && y < firstRow ? [off, off, off, 255] : LETTER), true)
    expect(thin(255)).toEqual([])
    expect(thin(249)).toEqual([expect.stringContaining('at 6.76:1')])
  })

  // Codex's cross-lane read of 2026-12-25 (VNG-24): one letter of a row alone, which the row's middle colour never shows.
  it('fails a video whose bar is thin enough to lose 7:1 with one letter of its words alone', () => {
    const firstRow = Math.floor(STYLE.baselinesPx[3][0] * SCALE)
    const textStart = STYLE.name.sizePx * SCALE
    const thin = (off: number) =>
      faultsOf((x, y, cover) => (cover === 0 ? [22, 22, 22, 232] : cover === 255 && y < firstRow && x < textStart + 8 ? [off, off, off, 255] : LETTER), true)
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
