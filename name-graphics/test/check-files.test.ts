/**
 * VNG-6: the check of the built page's files fails what it should. The files
 * are made and read in a browser by `npm run check:build`; here the judging
 * alone is held to readings of a good file, and of each fault.
 */

import { expect, it } from 'vitest'

import { NEUTRAL_STYLES } from '../../shared/brand/neutral/styles'
import { fileFaults, leastContrast, type FileReading, type FrameReading } from '../scripts/check-files.mjs'

const [first] = NEUTRAL_STYLES
if (first === undefined) throw new Error('the neutral pack has no style')
const STYLE = first
const UHD = { width: 3840, height: 2160 }
const WHITE = [255, 255, 255, 255] as const
/** A frame as decoded, the bar this opaque and the words as far shown as it is. */
const frame = (alpha: number): FrameReading => ({ about: 1, most: alpha === 0 ? 1 : 255, faint: alpha === 0 ? 0.6 : 1000, bar: [22, 22, 22, alpha], word: [255, 255, 255, Math.round((alpha / 242) * 255)], words: 20, apart: 7 })
const VIDEO: FileReading = {
  ...UHD,
  container: 'WebM',
  codec: 'vp9',
  packets: 249,
  seconds: 9.96,
  frames: { first: frame(0), rising: frame(121), held: frame(242), falling: frame(122), last: frame(0) },
}
const STILL: FileReading = { ...UHD, frames: { held: { ...frame(242), about: 0 } } }
const video = (changed: Partial<FileReading>) => fileFaults({ ...VIDEO, ...changed }, { ...UHD, isVideo: true }, STYLE)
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
  expect(videoFrame('held', { bar: [22, 22, 22, 232], word: [249, 249, 249, 255] })).toEqual([expect.stringContaining('at 6.76:1')])
  // Pale in every frame, so its colour is the same held and fading, and the contrast alone is wrong.
  const pale = video({
    frames: Object.fromEntries(Object.entries(VIDEO.frames).map(([name, read]) => [name, { ...read, bar: [60, 60, 60, name === 'held' ? 232 : read.bar[3]] as const }])),
  })
  expect(pale).toEqual([expect.stringContaining('under 7:1')])
})

it('takes a fading bar at the last whole number of its range', () => {
  const falling = (alpha: number) => videoFrame('falling', { bar: [22, 22, 22, alpha], word: [255, 255, 255, 128] })
  expect(falling(141)).toEqual([])
  expect(falling(142)).toEqual([expect.stringContaining('not 102 to 141')])
})
