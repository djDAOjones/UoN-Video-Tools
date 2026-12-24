/**
 * VNG-6: the check of the built page's files fails what it should. The files
 * are made and read in a browser by `npm run check:build`; here the judging
 * alone is held to readings of a good file, and of each fault.
 */

import { expect, it } from 'vitest'

import { NEUTRAL_STYLES } from '../brands/neutral/styles'
import { fileFaults, leastContrast, type FileReading, type FrameReading } from '../scripts/check-files.mjs'

const [first] = NEUTRAL_STYLES
if (first === undefined) throw new Error('the neutral pack has no style')
const STYLE = first
const UHD = { width: 3840, height: 2160 }
const frame = (alpha: number): FrameReading => ({ ground: [0, 0, 0, 1], aboveBar: 1, bar: [22, 22, 22, alpha], words: alpha > 200 ? 20 : 0 })
const VIDEO: FileReading = {
  ...UHD,
  codec: 'vp9',
  packets: 249,
  seconds: 9.96,
  frames: { first: frame(0), rising: frame(121), held: frame(242), falling: frame(122), last: frame(0) },
}
const STILL: FileReading = { ...UHD, frames: { held: { ...frame(242), ground: [0, 0, 0, 0], aboveBar: 0 } } }
const video = (changed: Partial<FileReading>) => fileFaults({ ...VIDEO, ...changed }, { ...UHD, isVideo: true }, STYLE)
const videoFrame = (name: string, changed: Partial<FrameReading>) => video({ frames: { ...VIDEO.frames, [name]: { ...frame(242), ...changed } } })

it('passes the files as they are made', () => {
  expect(video({})).toEqual([])
  expect(fileFaults(STILL, { ...UHD, isVideo: false }, STYLE)).toEqual([])
})

it.each([
  ['the smaller frame', video({ width: 1920, height: 1080 })],
  ['another codec', video({ codec: 'av1' })],
  ['a frame short', video({ packets: 248 })],
  ['a second long', video({ seconds: 10.96 })],
  ['a frame not read', video({ frames: { held: frame(242) } })],
  ['an opaque ground', videoFrame('held', { ground: [0, 0, 0, 255] })],
  ['something above the bar', videoFrame('held', { aboveBar: 40 })],
  ['a bar that starts shown', videoFrame('first', {})],
  ['a bar that never goes', videoFrame('last', {})],
  ['a rise not begun', videoFrame('rising', { bar: [22, 22, 22, 30] })],
  ['a fall not begun', videoFrame('falling', {})],
  ['an opaque bar', videoFrame('held', { bar: [22, 22, 22, 255] })],
  ['no words', videoFrame('held', { words: 0 })],
])('fails a video with %s', (_, faults) => {
  expect(faults).toHaveLength(1)
})

it('fails a still whose bar is two steps out, and one with a ground', () => {
  const still = (changed: Partial<FrameReading>) => fileFaults({ ...STILL, frames: { held: { ...frame(242), ground: [0, 0, 0, 0], aboveBar: 0, ...changed } } }, { ...UHD, isVideo: false }, STYLE)
  expect(still({ bar: [22, 22, 22, 239] })).toHaveLength(1)
  expect(still({ ground: [0, 0, 0, 1] })).toHaveLength(1)
})

it('fails words under 7:1 by the colours decoded, though the bar is within its tolerance', () => {
  expect(leastContrast([22, 22, 22, 242])).toBeGreaterThan(9)
  const pale = videoFrame('held', { bar: [60, 60, 60, 232] })
  expect(pale).toEqual([expect.stringContaining('under 7:1')])
})
