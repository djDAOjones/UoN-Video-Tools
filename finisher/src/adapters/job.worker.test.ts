/**
 * VH-244, wish line VH-215.3: the release guard through the worker's own
 * path, not by its predicate alone (`cardTellsMade`, proved in
 * `ends-early.test.ts`). A Student submission job whose encode made a
 * length that prints other than its card says is refused: one `failed` reply,
 * the working output disposed of, nothing kept for a later request to find.
 *
 * The first test to boot the worker module. Importing it runs its boot (a
 * message listener, the global error hooks, the OPFS sweep), so each test
 * stands in the worker's global scope, imports the module afresh and puts
 * every global back. What the job leans on that Node cannot run is stood in:
 * the inspection, the encode, the working store, the card's drawing and the
 * finished file's read-back. The guard itself, the failure's name and the
 * rules of what is kept (`retained.ts`) are the real ones.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { recordUncaught } from '../../../shared/core/diagnostics'
import { adoptLogRecords, clearLogRecords, type LogRecord } from '../../../shared/core/logger'
import type * as Abort from '../../../shared/media/abort'
import type * as Retained from '../../../shared/media/retained'
import type { BrandingChoice } from '../config/branding'
import type { WorkerOutbound, WorkerRequest, WorkerResponse } from './protocol'
import { THROWN, reportWithoutWords } from './test-helpers/typed-words'
import type { TitleCardRequest } from '../core/title-card-request'

/** The edition the worker is built as (VH-129): the staff edition's unless a test says otherwise. */
const edition = vi.hoisted((): { value: 'staff' | 'student' } => ({ value: 'staff' }))
vi.mock('../config/edition', () => ({
  get EDITION() {
    return edition.value
  },
}))

const heavy = vi.hoisted(() => ({
  inspectFile: vi.fn(),
  openInput: vi.fn(),
  runPipeline: vi.fn(),
  openWorkspace: vi.fn(),
  dispose: vi.fn(),
  sweepOrphanedJobs: vi.fn(),
  leaseLimitMs: vi.fn(),
  drawTitleCardFrame: vi.fn(),
  requireReadableOutputVideo: vi.fn(),
}))

vi.mock('./source-file', () => ({
  inspectFile: heavy.inspectFile,
  openInput: heavy.openInput,
}))
vi.mock('./pipeline', () => ({ runPipeline: heavy.runPipeline }))
vi.mock('../../../shared/media/kept-range-frames', () => ({ keptRangeOnFrames: vi.fn() }))
vi.mock('../../../shared/media/opfs', () => ({
  OpfsWorkspace: { open: heavy.openWorkspace },
  sweepOrphanedJobs: heavy.sweepOrphanedJobs,
}))
vi.mock('../../../shared/media/retained', async (importOriginal) => {
  const { RetainedResults } = await importOriginal<typeof Retained>()
  return {
    RetainedResults: class extends RetainedResults {
      constructor(leaseLimitMs: number) {
        super(leaseLimitMs)
        heavy.leaseLimitMs(leaseLimitMs)
      }
    },
  }
})
vi.mock('./title-card-frame', () => ({
  drawTitleCardFrame: heavy.drawTitleCardFrame,
}))
vi.mock('../../../shared/media/output-integrity', () => ({
  requireReadableOutputVideo: heavy.requireReadableOutputVideo,
}))

/** The guard's own warn line, which no other refusal writes (`job.worker.ts`). */
const GUARD_LINE = 'the card would misstate the length made'

/** A reply, as against the progress and uncaught events the worker also posts. */
const isReplyTo =
  (id: number) =>
  (message: WorkerOutbound): message is WorkerResponse =>
    message.kind !== 'uncaught' && message.kind !== 'stage' && message.id === id

/** Anything the worker posts about a job, progress included. */
const isAnyMessageFor = (id: number) => (message: WorkerOutbound) =>
  message.kind !== 'uncaught' && message.id === id

/**
 * Boots the worker in a stood-in global scope, with a ten-second 720p source
 * and a pipeline that makes `madeSeconds` of silent video.
 */
async function bootWorker(madeSeconds: number | null) {
  vi.resetModules()
  vi.resetAllMocks()
  // Only what the job reads of a `SourceReport` and a `PipelineResult`.
  heavy.inspectFile.mockResolvedValue({
    durationSeconds: 10,
    cutShort: false,
    audio: null,
    video: {
      displayWidth: 1280,
      displayHeight: 720,
      durationSeconds: 10,
      averageBitrateBps: null,
      conform: { frameRate: 25, sourceFrameRate: 25, frameDeltaRatio: 0 },
    },
  })
  heavy.openInput.mockReturnValue({ getPrimaryAudioTrack: () => Promise.resolve(null) })
  heavy.openWorkspace.mockResolvedValue({ dispose: heavy.dispose })
  heavy.dispose.mockResolvedValue(undefined)
  heavy.sweepOrphanedJobs.mockResolvedValue(0)
  heavy.drawTitleCardFrame.mockResolvedValue({})
  heavy.requireReadableOutputVideo.mockResolvedValue(undefined)
  heavy.runPipeline.mockResolvedValue({
    file: new File([], 'made.mp4'),
    brandingApplied: { opening: false, closing: false },
    closingMode: null,
    outputWarnings: [],
    contentOffsetSeconds: 0,
    audioIncluded: false,
    endedEarly: null,
    madeSeconds,
  })

  const posted: WorkerOutbound[] = []
  const waiting: Array<() => void> = []
  const postMessage = vi.fn((message: WorkerOutbound) => {
    posted.push(message)
    for (const check of waiting.splice(0)) check()
  })
  const listeners = new Map<string, (event: { readonly data: WorkerRequest }) => void>()
  // The worker's scope and the global object are one in a worker: the module
  // listens on `self`, the error capture on `globalThis`.
  const addEventListener = (
    type: string,
    listener: (event: { readonly data: WorkerRequest }) => void,
  ): void => {
    listeners.set(type, listener)
  }
  vi.stubGlobal('self', { postMessage, addEventListener })
  vi.stubGlobal('addEventListener', addEventListener)

  await import('./job.worker')
  const deliver = listeners.get('message')
  if (!deliver) throw new Error('the worker registered no message listener')

  return {
    posted,
    postMessage,
    /** Throws `reason` where nothing in the worker catches it, as a rejected promise. */
    reject: (reason: unknown): void => listeners.get('unhandledrejection')?.({ reason } as never),
    send: (request: WorkerRequest): void => deliver({ data: request }),
    /** The first reply to `id`, whenever it is posted. */
    replyTo: (id: number): Promise<WorkerResponse> =>
      new Promise((resolve) => {
        const check = (): void => {
          const reply = posted.find(isReplyTo(id))
          if (reply) resolve(reply)
          else waiting.push(check)
        }
        check()
      }),
  }
}

type Worker = Awaited<ReturnType<typeof bootWorker>>

/** A Submission card saying the video runs for `runningTime`. */
const submissionCard = (runningTime: string): TitleCardRequest => ({
  layout: 'submission',
  text: {
    assignment: 'An assignment',
    module: 'A module',
    convenor: 'A convenor',
    ids: ['20123456'],
    runningTime,
    made: '25 November 2026',
    labels: {
      module: 'Module',
      convenor: 'Convenor',
      ids: 'Student ID number',
      running: 'Running time',
      made: 'Made',
    },
  },
  headingFontUrl: null,
  cjkFontStack: 'sans-serif',
  colours: { ground: '#10263b', ink: '#ffffff' },
})

/** A job for the whole file, with the card given or none, and no closing unless one is given. */
const job = (
  id: number,
  titleCard?: TitleCardRequest,
  branding: BrandingChoice = { opening: false, closing: false },
): WorkerRequest => ({
  kind: 'process',
  id,
  file: new Blob([]),
  presetId: 'best',
  branding,
  backgroundColour: '#10263b',
  brandingBaseUrl: 'http://localhost/branding',
  contentClass: 'unknown',
  ...(titleCard ? { titleCard } : {}),
})

/** The id the worker opened the job's working store under: the one a `discard` names. */
const jobIdOpened = (): string => {
  const opened: unknown = heavy.openWorkspace.mock.calls[0]?.[0]
  if (typeof opened !== 'string') throw new Error('no working store was opened')
  return opened
}

/** Asks for the job's kept result to be released, and waits for the worker to say it has. */
async function discard(worker: Worker, id: number, jobId: string): Promise<void> {
  worker.send({ kind: 'discard', id, jobId })
  expect(await worker.replyTo(id)).toEqual({ kind: 'discarded', id })
}

/** The worker's own log, drained as the diagnostics bundle drains it. */
async function logsOf(worker: Worker, id: number): Promise<readonly LogRecord[]> {
  worker.send({ kind: 'drainLogs', id })
  const reply = await worker.replyTo(id)
  if (reply.kind !== 'logs') throw new Error('no logs')
  return reply.records
}

describe('the release guard, through the worker (VH-215.3)', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.resetModules()
  })

  it.each([
    ['a length that prints shorter than the card', 7.04],
    ['no length at all', null],
  ])(
    'refuses a submission whose encode made %s: one failure, nothing kept',
    async (_name, madeSeconds) => {
      const worker = await bootWorker(madeSeconds)
      worker.send(job(1, submissionCard('0:10')))
      const reply = await worker.replyTo(1)

      // Refused after the encode, which alone knows the length made, and
      // before the finished file is checked or offered.
      expect(reply).toMatchObject({ kind: 'failed', id: 1, code: 'unknown' })
      expect(heavy.runPipeline).toHaveBeenCalledTimes(1)
      expect(heavy.requireReadableOutputVideo).not.toHaveBeenCalled()
      // By the guard, not by anything else that fails a job without a name.
      expect(await logsOf(worker, 2)).toContainEqual(
        expect.objectContaining({ level: 'warn', message: GUARD_LINE, data: { madeSeconds } }),
      )

      // The working output is gone before the page hears of the failure.
      expect(heavy.dispose).toHaveBeenCalledTimes(1)
      const saidAt = worker.postMessage.mock.invocationCallOrder[worker.posted.indexOf(reply)]
      expect(heavy.dispose.mock.invocationCallOrder[0]).toBeLessThan(saidAt!)

      // Nothing was kept: releasing the job finds no working store to dispose of.
      await discard(worker, 3, jobIdOpened())
      expect(heavy.dispose).toHaveBeenCalledTimes(1)
      // And one reply was all the job ever got: no `processed` beside it.
      expect(worker.posted.filter(isReplyTo(1))).toEqual([reply])
    },
  )

  it('lets a submission go whose encode made the length its card says, and keeps it', async () => {
    // 10.4 s prints `0:10`, as the card does.
    const worker = await bootWorker(10.4)
    worker.send(job(1, submissionCard('0:10')))
    const reply = await worker.replyTo(1)

    expect(reply).toMatchObject({ kind: 'processed', id: 1, jobId: jobIdOpened() })
    expect(heavy.requireReadableOutputVideo).toHaveBeenCalledTimes(1)
    expect((await logsOf(worker, 2)).map((entry) => entry.message)).not.toContain(GUARD_LINE)
    // Kept, not disposed of, until the page lets go of it.
    expect(heavy.dispose).not.toHaveBeenCalled()
    await discard(worker, 3, jobIdOpened())
    expect(heavy.dispose).toHaveBeenCalledTimes(1)
    expect(worker.posted.filter(isReplyTo(1))).toEqual([reply])
  })

  it('holds no other job to it: without a Submission card, any length made is let go', async () => {
    const worker = await bootWorker(null)
    worker.send(job(1))
    expect(await worker.replyTo(1)).toMatchObject({ kind: 'processed', id: 1 })
    worker.send(
      job(2, {
        ...submissionCard('0:10'),
        layout: 'staff',
        text: { title: 'A title', department: '', authors: '', date: '' },
      }),
    )
    expect(await worker.replyTo(2)).toMatchObject({ kind: 'processed', id: 2 })
  })
})

describe('a cancelled job, through the worker (VH-250)', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.resetModules()
  })

  it('is told as cancelled, not failed, by the one error every shared reader raises', async () => {
    const worker = await bootWorker(10)
    // The class the worker holds: its module was loaded afresh for this case.
    // No signal is aborted, so only the class can tell the two apart.
    const { CancelledError } = await vi.importActual<typeof Abort>('../../../shared/media/abort')
    heavy.runPipeline.mockRejectedValueOnce(new CancelledError())
    worker.send(job(1))
    expect(await worker.replyTo(1)).toMatchObject({ kind: 'cancelled', id: 1 })
    heavy.runPipeline.mockRejectedValueOnce(new Error('The job was cancelled'))
    worker.send(job(2))
    expect(await worker.replyTo(2)).toMatchObject({ kind: 'failed', id: 2 })
  })
})

describe('a caught error, through the worker and into a report (VH-262)', () => {
  beforeEach(clearLogRecords)
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.resetModules()
  })

  // This file's own log is the page's: the worker's module, loaded afresh, keeps another.
  it.each(THROWN)('gives a file, a check and a job that failed by the kind alone of %s', async (_what, thrown, kind) => {
    const worker = await bootWorker(10)
    const file = new Blob([])
    heavy.inspectFile.mockRejectedValueOnce(thrown)
    worker.send({ kind: 'inspect', id: 1, file })
    expect(await worker.replyTo(1)).toMatchObject({ kind: 'failed', code: 'unreadable-source' })
    heavy.inspectFile.mockRejectedValueOnce(thrown)
    worker.send({ kind: 'preflight', id: 2, file, presetId: 'best', deviceClass: 'desktop' })
    expect(await worker.replyTo(2)).toMatchObject({ kind: 'failed', code: 'check-failed' })
    heavy.runPipeline.mockRejectedValueOnce(thrown)
    worker.send(job(3))
    expect(await worker.replyTo(3)).toMatchObject({ kind: 'failed', code: 'unknown' })

    adoptLogRecords(await logsOf(worker, 4))
    const report = reportWithoutWords()
    for (const line of ['inspection failed', 'preflight failed', 'processing failed']) {
      expect(report).toMatch(new RegExp(`${line} .*"reason":"${kind}"`))
    }
  })

  it.each(THROWN)('gives one that nothing caught by the kind alone of %s', async (_what, thrown, kind) => {
    const worker = await bootWorker(10)
    worker.reject(thrown)
    const said = worker.posted.find((message) => message.kind === 'uncaught')
    if (!said) throw new Error('the worker said nothing of it')
    // As the page does with it (`main.ts`).
    recordUncaught(structuredClone(said.error))
    expect(reportWithoutWords()).toContain(`Error (worker): ${kind}`)
  })
})

describe('the student edition’s refusal of an official closing, through the worker (VH-129)', () => {
  afterEach(() => {
    edition.value = 'staff'
    vi.unstubAllGlobals()
    vi.resetModules()
  })

  const official: BrandingChoice = {
    opening: false,
    closing: true,
    mode: 'hard-cut',
    style: 'fade',
    colour: 'blue',
  }
  const internal: BrandingChoice = { ...official, internal: 'en-GB' }

  it('refuses one before anything is released, read or opened, and keeps the last result', async () => {
    edition.value = 'student'
    const worker = await bootWorker(10)
    // A student's Internal use only video first, kept until the page lets go of it.
    worker.send(job(1, undefined, internal))
    expect(await worker.replyTo(1)).toMatchObject({ kind: 'processed', id: 1 })
    const keptJobId = jobIdOpened()

    // With a valid card, so a refusal placed after the draw would show here.
    worker.send(job(2, submissionCard('0:10'), official))
    const reply = await worker.replyTo(2)
    expect(reply).toMatchObject({ kind: 'failed', id: 2, code: 'official-closing-refused' })
    // Nothing of the refused job ran: no inspection, working store, card or encode.
    expect(heavy.inspectFile).toHaveBeenCalledTimes(1)
    expect(heavy.openWorkspace).toHaveBeenCalledTimes(1)
    // The names earlier releases filed their jobs under.
    const names = { rootDirectory: 'uon-video-helper-jobs', lockPrefix: 'opfs-job:' }
    expect(heavy.openWorkspace.mock.calls[0]?.[1]).toEqual(names)
    expect(heavy.sweepOrphanedJobs).toHaveBeenCalledExactlyOnceWith(names)
    // A save may read the finished file for ten minutes before it can be deleted (VH-56).
    expect(heavy.leaseLimitMs).toHaveBeenCalledExactlyOnceWith(600_000)
    expect(heavy.drawTitleCardFrame).not.toHaveBeenCalled()
    expect(heavy.runPipeline).toHaveBeenCalledTimes(1)
    // Its only message is the failure: not even a first progress step.
    expect(worker.posted.filter(isAnyMessageFor(2))).toEqual([reply])
    // The first result was not released by it: it is still there to let go of.
    expect(heavy.dispose).not.toHaveBeenCalled()
    await discard(worker, 3, keptJobId)
    expect(heavy.dispose).toHaveBeenCalledTimes(1)
  })

  it.each([null, ''])(
    'refuses a student closing whose words are malformed (%j), never making it official',
    async (words) => {
      edition.value = 'student'
      const worker = await bootWorker(10)
      const malformed = { ...official, internal: words } as unknown as BrandingChoice
      worker.send(job(1, submissionCard('0:10'), malformed))
      const reply = await worker.replyTo(1)
      expect(reply).toMatchObject({ kind: 'failed', id: 1, code: 'official-closing-refused' })
      expect(heavy.inspectFile).not.toHaveBeenCalled()
      expect(heavy.openWorkspace).not.toHaveBeenCalled()
      expect(heavy.drawTitleCardFrame).not.toHaveBeenCalled()
      expect(heavy.runPipeline).not.toHaveBeenCalled()
      expect(worker.posted.filter(isAnyMessageFor(1))).toEqual([reply])
    },
  )

  it.each([
    ['no closing', 'student', { opening: false, closing: false }],
    ['Internal use only', 'student', internal],
    ['the official closing in the staff edition', 'staff', official],
  ] as const)('lets %s go', async (_name, built, branding) => {
    edition.value = built
    const worker = await bootWorker(10)
    worker.send(job(1, undefined, branding))
    expect(await worker.replyTo(1)).toMatchObject({ kind: 'processed', id: 1 })
    expect(heavy.runPipeline).toHaveBeenCalledWith(expect.objectContaining({ branding }))
  })
})
