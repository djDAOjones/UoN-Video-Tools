/**
 * VNG-6: how making a file goes, over a canvas and a worker that stand in for
 * the browser's: what the worker is sent, and what the page is told and when.
 * The files themselves are checked where a browser makes them.
 */

import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import { fileNameOf, type EncodeAnswer } from '../core/encode-job'
import type { GraphicDrawing } from '../core/graphic-drawing'
import { makeFile, type FileRequest } from './make-file'

const DRAWING: GraphicDrawing = {
  bar: { leftPx: 0, topPx: 0, widthPx: 8, heightPx: 4, colour: '#111111', opacity: 0.95 },
  texts: [{ text: 'Zqname', face: { sizePx: 2, weight: 700 }, fontFamily: 'Arial', direction: 'ltr', colour: '#ffffff', xPx: 1, baselinePx: 3 }],
}
const REQUEST: FileRequest = {
  drawing: DRAWING,
  width: 1920,
  height: 1080,
  nativeWidth: 3840,
  output: 'video',
  timing: { fadeInSeconds: 2, heldSeconds: 6, fadeOutSeconds: 1.92 },
  frameRate: 25,
}

/** The workers started, each with what it was sent, whether it was ended, and the way to answer from it. */
class StandInWorker extends EventTarget {
  static readonly all: StandInWorker[] = []
  readonly sent: [message: unknown, moved: unknown][] = []
  ended = false
  constructor() {
    super()
    StandInWorker.all.push(this)
  }
  postMessage(message: unknown, moved: unknown): void {
    this.sent.push([message, moved])
  }
  terminate(): void {
    this.ended = true
  }
  answer(data: EncodeAnswer): void {
    this.dispatchEvent(new MessageEvent('message', { data }))
  }
}

const drawn: string[] = []
const PICTURE = { picture: 'pixels' }
const surface = {
  save: () => undefined, restore: () => undefined, fillRect: () => undefined,
  scale: (x: number) => void drawn.push(`scale ${x}`),
  fillText: (text: string) => void drawn.push(text),
}
let gives: typeof surface | null = surface

beforeEach(() => {
  StandInWorker.all.length = 0
  drawn.length = 0
  gives = surface
  vi.stubGlobal('Worker', StandInWorker)
  vi.stubGlobal('OffscreenCanvas', class {
    getContext = () => gives
    transferToImageBitmap = () => PICTURE
  })
})
afterEach(() => vi.unstubAllGlobals())

/** A file being made, and all the page is told, in order. */
const making = async () => {
  const told: unknown[] = []
  const stop = makeFile(REQUEST, {
    onProgress: (share) => told.push(share),
    onFile: (file) => told.push(file),
    onFailure: (why, cause) => told.push([why, cause]),
  })
  expect(told).toEqual([])
  await Promise.resolve()
  return { told, stop, worker: StandInWorker.all[0] }
}

it('draws the words once, at the file\'s size, and sends the worker the pixels and never the words', async () => {
  const { worker } = await making()
  expect(drawn).toEqual(['scale 0.5', 'Zqname'])
  expect(worker?.sent).toEqual([[{ picture: PICTURE, output: 'video', timing: REQUEST.timing, frameRate: 25 }, [PICTURE]]])
  expect(JSON.stringify(worker?.sent)).not.toContain('Zq')
})

it('tells the progress, then the file, once, and ends the worker', async () => {
  const { told, worker } = await making()
  worker?.answer({ type: 'progress', share: 0.5 })
  worker?.answer({ type: 'done', file: new ArrayBuffer(3) })
  worker?.answer({ type: 'done', file: new ArrayBuffer(4) })
  expect(told).toEqual([0.5, expect.any(Blob)])
  expect(told[1]).toMatchObject({ size: 3, type: 'video/webm' })
  expect(worker?.ended).toBe(true)
})

it('says nothing more once cancelled, whatever the worker still answers', async () => {
  const { told, stop, worker } = await making()
  stop()
  expect(worker?.ended).toBe(true)
  worker?.answer({ type: 'progress', share: 0.9 })
  worker?.answer({ type: 'done', file: new ArrayBuffer(3) })
  worker?.dispatchEvent(new Event('error'))
  expect(told).toEqual([])
})

it('starts no worker when cancelled at once', async () => {
  makeFile(REQUEST, { onProgress: vi.fn(), onFile: vi.fn(), onFailure: vi.fn() })()
  await Promise.resolve()
  expect(StandInWorker.all).toEqual([])
})

it('tells a failure once: the worker\'s own, a worker that breaks, or a graphic that cannot be drawn', async () => {
  const own = await making()
  own.worker?.answer({ type: 'failure', why: 'no-encoder', cause: 'NoEncoderError' })
  own.worker?.dispatchEvent(new Event('error'))
  expect(own.told).toEqual([['no-encoder', 'NoEncoderError']])
  StandInWorker.all.length = 0
  const broken = await making()
  broken.worker?.dispatchEvent(new Event('error'))
  expect([broken.told, broken.worker?.ended]).toEqual([[['failed', 'worker error']], true])
  gives = null
  expect((await making()).told).toEqual([['failed', 'Error']])
})

it('names a file by what it is and its size', () => {
  const names = (['uhd', 'hd'] as const).flatMap((size) => (['video', 'still'] as const).map((output) => fileNameOf({ size, output })))
  expect(names).toEqual(['name-graphic-4k.webm', 'name-graphic-4k.png', 'name-graphic-hd.webm', 'name-graphic-hd.png'])
})
