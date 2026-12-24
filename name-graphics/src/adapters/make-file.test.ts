/**
 * VNG-6: how making a file goes, over a canvas and a worker that stand in for
 * the browser's: what the worker is sent, and what the page is told and when.
 * The files themselves are checked where a browser makes them.
 */

import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import { fileNameOf } from '../core/encode-job'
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
  answer(data: unknown): void {
    this.dispatchEvent(new MessageEvent('message', { data }))
  }
}

const drawn: unknown[] = []
let closed = 0
const PICTURE = { picture: 'pixels', close: () => void (closed += 1) }
const surface = {
  save: () => undefined, restore: () => undefined, fillRect: () => undefined,
  scale: (x: number) => void drawn.push(`scale ${x}`),
  drawImage: (picture: unknown) => void drawn.push(picture),
  fillText: (text: string) => void drawn.push(text),
}
let gives: typeof surface | null = surface

beforeEach(() => {
  StandInWorker.all.length = 0
  drawn.length = 0
  closed = 0
  gives = surface
  vi.stubGlobal('Worker', StandInWorker)
  vi.stubGlobal('OffscreenCanvas', class {
    getContext = () => gives
    transferToImageBitmap = () => {
      drawn.push('taken')
      return PICTURE
    }
  })
})
afterEach(() => vi.unstubAllGlobals())

/** A file being made, and all the page is told, in order. */
const making = async (request: FileRequest = REQUEST) => {
  const told: unknown[] = []
  const stop = makeFile(request, {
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
  expect(drawn).toEqual(['scale 0.5', 'Zqname', 'taken'])
  expect(worker?.sent).toEqual([[{ picture: PICTURE, output: 'video', timing: REQUEST.timing, frameRate: 25 }, [PICTURE]]])
  expect(JSON.stringify(worker?.sent)).not.toContain('Zq')
})

it.each(['video', 'still'] as const)('draws a logo from the picture it is given, before the pixels are taken; without it, the file is a failure and nothing is sent: %s', async (output) => {
  const square = { leftPx: 0, topPx: 0, widthPx: 4, heightPx: 4 }
  const drawing: GraphicDrawing = { ...DRAWING, logo: { box: square, part: square, behind: '#222222' } }
  // @ts-expect-error -- a stand-in: the drawing reads these two and hands the picture on
  const logoPicture: HTMLImageElement = { complete: true, naturalWidth: 50 }
  const { worker } = await making({ ...REQUEST, output, drawing, logoPicture: Promise.resolve(logoPicture) })
  expect(drawn).toEqual(['scale 0.5', logoPicture, 'Zqname', 'taken'])
  expect(drawn[1]).toBe(logoPicture)
  expect(worker?.sent).toEqual([[{ picture: PICTURE, output, timing: REQUEST.timing, frameRate: 25 }, [PICTURE]]])
  const without = await making({ ...REQUEST, output, drawing })
  expect(without.told).toEqual([['failed', 'Error']])
  expect(StandInWorker.all.at(-1)).toMatchObject({ sent: [], ended: true })
})

it('waits for a logo still loading, and makes nothing where it does not load or the job is stopped first', async () => {
  const square = { leftPx: 0, topPx: 0, widthPx: 4, heightPx: 4 }
  const drawing: GraphicDrawing = { ...DRAWING, logo: { box: square, part: square, behind: '#222222' } }
  // @ts-expect-error -- a stand-in, as above
  const picture: HTMLImageElement = { complete: true, naturalWidth: 50 }
  const loading = () => {
    let resolve: (loaded: HTMLImageElement) => void = () => undefined
    let reject: (why: Error) => void = () => undefined
    const promise = new Promise<HTMLImageElement>((come, refuse) => {
      resolve = come
      reject = refuse
    })
    return { promise, resolve, reject, job: making({ ...REQUEST, drawing, logoPicture: promise }) }
  }
  const comes = loading()
  await comes.job
  expect(StandInWorker.all).toEqual([])
  comes.resolve(picture)
  await comes.promise
  expect([drawn, StandInWorker.all.length]).toEqual([['scale 0.5', picture, 'Zqname', 'taken'], 1])

  const fails = loading()
  const { told } = await fails.job
  fails.reject(new Error('refused'))
  await expect(fails.promise).rejects.toThrow()
  expect([told, StandInWorker.all.length]).toEqual([[['no-logo', 'logo not loaded']], 1])

  for (const end of ['resolve', 'reject'] as const) {
    const stopped = loading()
    const job = await stopped.job
    job.stop()
    if (end === 'resolve') stopped.resolve(picture)
    else stopped.reject(new Error('refused'))
    await stopped.promise.catch(() => undefined)
    expect([job.told, StandInWorker.all.length]).toEqual([[], 1])
  }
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

it.each([
  [null], ['done'], [{ type: 'other' }], [{ type: 'done' }], [{ type: 'done', file: new ArrayBuffer(0) }],
  [{ type: 'progress', share: Number.NaN }], [{ type: 'progress', share: 2 }], [{ type: 'failure', why: 'other', cause: 'x' }],
])('ends the job as a failure on an answer it cannot read, never as a file: %j', async (answer) => {
  const { told, worker } = await making()
  worker?.answer(answer)
  worker?.answer({ type: 'done', file: new ArrayBuffer(3) })
  expect(told).toEqual([['failed', 'unknown answer']])
  expect(worker?.ended).toBe(true)
})

it('lets the picture go where the worker cannot be sent it, and sends no more than the order', async () => {
  vi.spyOn(StandInWorker.prototype, 'postMessage').mockImplementationOnce(() => {
    throw new DOMException('no', 'DataCloneError')
  })
  const { told, worker } = await making()
  expect([told, closed, worker?.ended]).toEqual([[['failed', 'DataCloneError']], 1, true])
  const carrying = { ...REQUEST, timing: { ...REQUEST.timing, name: 'Zqname' } }
  makeFile(carrying, { onProgress: vi.fn(), onFile: vi.fn(), onFailure: vi.fn() })
  await Promise.resolve()
  expect(StandInWorker.all.at(-1)?.sent[0]?.[0]).toMatchObject({ timing: REQUEST.timing })
  expect(JSON.stringify(StandInWorker.all.at(-1)?.sent)).not.toContain('Zq')
})

it('names a file by what it is and its size', () => {
  const names = (['uhd', 'hd'] as const).flatMap((size) => (['video', 'still'] as const).map((output) => fileNameOf({ size, output })))
  expect(names).toEqual(['name-graphic-4k.webm', 'name-graphic-4k.png', 'name-graphic-hd.webm', 'name-graphic-hd.png'])
})
