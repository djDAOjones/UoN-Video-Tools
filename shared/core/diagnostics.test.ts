/**
 * The bundle's job-context invariant (VH-77).
 *
 * Context was added so a bundle answers "what file, what device, what did they
 * choose" — the three questions the logs answer only by inference. It is also
 * the largest new surface through which the user's media could escape, so the
 * test that matters is the one proving it cannot.
 */

import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  buildDiagnosticsBundle,
  copyDiagnostics,
  getCapturedErrors,
  installGlobalErrorCapture,
  nameOwnScripts,
  onUncaughtError,
  recordUncaught,
  resetDiagnosticsContext,
  setDiagnosticsContext,
  type CapturedError,
} from './diagnostics'
import { clearLogRecords, getLogRecords } from './logger'
import { describeUncaught } from './problem-report'
import { REDACTED } from './redact'

/** A source report shaped like the real one, with every identifying field populated. */
const sourceReport = {
  container: 'MP4',
  fileSizeBytes: 4_812_004_112,
  durationSeconds: 3612.4,
  video: {
    codec: 'avc1.640028',
    width: 1920,
    height: 1080,
    rotation: 0,
    averageFrameRate: 29.97,
    variableFrameRate: false,
    name: 'Main Presentation',
    language: 'eng',
  },
  audio: { codec: 'mp4a.40.2', sampleRate: 48_000, channels: 2 },
  reportedTrackCount: 2,
  videoTrackCount: 1,
  audioTrackCount: 1,
}

describe('diagnostics context', () => {
  beforeEach(() => {
    resetDiagnosticsContext('idle')
  })

  it('carries what the file is, never which file', () => {
    setDiagnosticsContext({ stage: 'inspected', source: sourceReport })

    const context = buildDiagnosticsBundle().context
    const source = context.source as Record<string, unknown>
    const video = source['video'] as Record<string, unknown>

    expect(context.stage).toBe('inspected')
    expect(source['container']).toBe('MP4')
    expect(source['durationSeconds']).toBe(3612.4)
    expect(video['codec']).toBe('avc1.640028')
    expect(video['width']).toBe(1920)
    expect(video['averageFrameRate']).toBe(29.97)

    // The two fields that name the recording rather than describe it.
    expect(video['name']).toBe(REDACTED)
    expect(JSON.stringify(context)).not.toContain('Main Presentation')
  })

  it('never carries a filename, a path, or the media itself', () => {
    setDiagnosticsContext({
      stage: 'processing',
      source: {
        filename: 'Week 3 Lecture - Prof Smith.mp4',
        path: '/Users/someone/Movies/Week 3 Lecture.mp4',
        sample: new Uint8Array(4096),
      },
      job: { subtitleVtt: 'WEBVTT\n\n00:00.000 --> 00:02.000\nGood morning everyone.' },
    })

    const serialised = JSON.stringify(buildDiagnosticsBundle())

    expect(serialised).not.toContain('Prof Smith')
    expect(serialised).not.toContain('/Users/someone')
    expect(serialised).not.toContain('Good morning everyone')
    expect(serialised).toContain('[binary: 4096 bytes]')
  })

  it('keeps the choices, which is the point of carrying the job at all', () => {
    setDiagnosticsContext({
      stage: 'processing',
      job: {
        presetId: 'quality',
        closing: 'crossfade',
        style: 'build',
        colour: 'blue',
        subtitleSupplied: true,
      },
    })

    const job = buildDiagnosticsBundle().context.job as Record<string, unknown>

    expect(job['presetId']).toBe('quality')
    expect(job['closing']).toBe('crossfade')
    expect(job['colour']).toBe('blue')
    expect(job['subtitleSupplied']).toBe(true)
  })

  it('merges, so a stage change does not erase the file it happened to', () => {
    setDiagnosticsContext({ stage: 'inspected', source: sourceReport })
    setDiagnosticsContext({ stage: 'processing' })

    const context = buildDiagnosticsBundle().context

    expect(context.stage).toBe('processing')
    expect((context.source as Record<string, unknown>)['container']).toBe('MP4')
  })

  it('forgets the previous file when a new one is chosen', () => {
    setDiagnosticsContext({ stage: 'ready', source: sourceReport, capability: { verdict: 'ok' } })
    resetDiagnosticsContext('inspecting')

    const context = buildDiagnosticsBundle().context

    expect(context.stage).toBe('inspecting')
    expect(context.source).toBeUndefined()
    expect(context.capability).toBeUndefined()
  })
})

describe('copyDiagnostics', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('writes the redacted bundle to the clipboard and says so', async () => {
    const written: string[] = []
    const clipboard = {
      writeText(this: unknown, text: string) {
        expect(this).toBe(clipboard)
        written.push(text)
        return Promise.resolve()
      },
    }
    vi.stubGlobal('navigator', { userAgent: 'test', clipboard })
    setDiagnosticsContext({ stage: 'inspected', source: sourceReport })
    expect(await copyDiagnostics()).toBe(true)
    const copied = JSON.parse(written[0] ?? '') as Record<string, unknown>
    expect(Object.keys(copied)).toEqual(Object.keys(buildDiagnosticsBundle()))
    expect(written[0]).not.toContain(sourceReport.video.name)
  })

  it('says it could not where there is no clipboard, as in a worker, or the browser refuses', async () => {
    vi.stubGlobal('navigator', { userAgent: 'test' })
    expect(await copyDiagnostics()).toBe(false)
    vi.stubGlobal('navigator', {
      userAgent: 'test',
      clipboard: { writeText: () => Promise.reject(new Error('refused')) },
    })
    expect(await copyDiagnostics()).toBe(false)
  })

  it('logs a refused copy by its kind, whatever the refusal says', async () => {
    for (const [refusal, kind] of [[new DOMException(TYPED, 'NotAllowedError'), 'NotAllowedError'], [TYPED, 'Unknown kind']] as const) {
      clearLogRecords()
      // eslint-disable-next-line @typescript-eslint/prefer-promise-reject-errors -- a browser may reject with anything
      vi.stubGlobal('navigator', { userAgent: 'test', clipboard: { writeText: () => Promise.reject(refusal) } })
      expect(await copyDiagnostics()).toBe(false)
      expect(getLogRecords().at(-1)?.data).toEqual({ reason: kind })
    }
  })
})

/** Words somebody typed, over several lines, one of them like a line of a stack that names the tool's own script. */
const SCRIPT = 'https://example.org/assets/index-Ab1.js'
const TYPED = `Amina Bello\n    at ${SCRIPT}:20412345:1\nWeek 3`

/** An event as the capture is given it. A plain object, since no script can make one the browser vouches for (`isTrusted`). */
type Given = Readonly<Record<string, unknown>> & { readonly type: string }

/** What a browser's own `error` event gives, thrown at a place in the tool's script. */
const thrownEvent = (error: unknown, at = { filename: SCRIPT, lineno: 1, colno: 204 }, message = `Uncaught ${String(error)}`): Given => ({
  type: 'error',
  isTrusted: true,
  preventDefault: () => undefined,
  message,
  error,
  ...at,
})
const rejectedEvent = (reason: unknown): Given => ({ type: 'unhandledrejection', isTrusted: true, reason })

describe('what is kept of an uncaught error (UVT-42)', () => {
  /** A thread of its own to install the capture on, and what throws there. */
  let thread: { readonly dispatchEvent: (event: Given) => void }
  const heard: CapturedError[] = []
  const stop = onUncaughtError((error) => heard.push(error))

  beforeEach(() => {
    const hooks = new Map<string, (event: Given) => void>()
    thread = { dispatchEvent: (event) => hooks.get(event.type)?.(event) }
    vi.stubGlobal('addEventListener', (type: string, hook: (event: Given) => void) => hooks.set(type, hook))
    nameOwnScripts([SCRIPT])
    clearLogRecords()
    heard.length = 0
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    nameOwnScripts([])
  })
  afterAll(() => stop())

  /** The last error kept, and everything there is of it anywhere but on the page: the record, the log, the bundle and its line in a report. */
  const kept = () => {
    const bundle = buildDiagnosticsBundle()
    const record = getCapturedErrors().at(-1)
    return { record, all: JSON.stringify([record, getLogRecords(), bundle, describeUncaught(bundle.errors.at(-1), [SCRIPT])]) }
  }
  /** Nothing of the typed words, not a line of them. */
  const holdsNoWords = (all: string) => {
    for (const word of ['Amina', 'Bello', '20412345', 'Week 3']) expect(all).not.toContain(word)
  }

  it.each([
    ['an error made of typed words', new TypeError(TYPED), 'TypeError'],
    ['a thrown string', TYPED, 'Unknown kind'],
    ['a thrown word that is a kind', 'TypeError', 'Unknown kind'],
    ['an error named by typed words', Object.assign(new Error('x'), { name: TYPED }), 'Unknown kind'],
  ])('keeps the kind of %s, thrown or rejected, and the page has it as it came', (_, thrown, kind) => {
    installGlobalErrorCapture('main')
    thread.dispatchEvent(thrownEvent(thrown))
    expect(kept().record).toEqual({ ts: expect.any(Number) as number, message: kind, place: 'index-Ab1.js:1:204', origin: 'error', thread: 'main' })
    holdsNoWords(kept().all)
    expect(getLogRecords().at(-1)?.data).toEqual({ message: kind, place: 'index-Ab1.js:1:204' })
    thread.dispatchEvent(rejectedEvent(thrown))
    expect(kept().record).toEqual({ ts: expect.any(Number) as number, message: kind, origin: 'unhandledrejection', thread: 'main' })
    holdsNoWords(kept().all)

    const words = thrown instanceof Error ? thrown.message : thrown
    expect(heard.map((error) => error.message)).toEqual([`Uncaught ${String(thrown)}`, words])
    expect(heard.map((error) => error.stack)).toEqual(thrown instanceof Error ? [thrown.stack, thrown.stack] : [undefined, undefined])
  })

  it("keeps a worker's error the same, its kind and place sent on with it", () => {
    const sent: CapturedError[] = []
    const range = new RangeError(TYPED)
    const quota = new DOMException(TYPED, 'QuotaExceededError')
    installGlobalErrorCapture('worker', (error) => sent.push(structuredClone(error)))
    for (const thrown of [range, TYPED]) thread.dispatchEvent(thrownEvent(thrown))
    for (const reason of [quota, TYPED]) thread.dispatchEvent(rejectedEvent(reason))
    expect(getLogRecords().filter((entry) => entry.level === 'error')).toEqual([])
    for (const error of sent) recordUncaught(error)
    expect(getCapturedErrors().slice(-4).map(({ message, place, thread: on }) => ({ message, place, on }))).toEqual([
      { message: 'RangeError', place: 'index-Ab1.js:1:204', on: 'worker' },
      { message: 'Unknown kind', place: 'index-Ab1.js:1:204', on: 'worker' },
      { message: 'QuotaExceededError', place: undefined, on: 'worker' },
      { message: 'Unknown kind', place: undefined, on: 'worker' },
    ])
    holdsNoWords(kept().all)
    // The page has each as it came, by what was thrown and not by what was sent.
    expect(heard.map(({ message, stack }) => ({ message, stack }))).toEqual([
      { message: `Uncaught ${String(range)}`, stack: range.stack },
      { message: `Uncaught ${TYPED}`, stack: undefined },
      { message: TYPED, stack: quota.stack },
      { message: TYPED, stack: undefined },
    ])
  })

  it('captures what cannot be made into words, or throws as it is read, by its kind', () => {
    installGlobalErrorCapture('main')
    const refuses = (key: string) =>
      Object.defineProperty(new TypeError('x'), key, {
        get: () => {
          throw new Error(TYPED)
        },
      })
    for (const [reason, kind] of [[Object.create(null), 'Unknown kind'], [refuses('message'), 'TypeError'], [refuses('stack'), 'TypeError']] as const) {
      const before = heard.length
      thread.dispatchEvent(rejectedEvent(reason))
      expect(heard.length).toBe(before + 1)
      expect(kept().record?.message).toBe(kind)
      holdsNoWords(kept().all)
    }
    thread.dispatchEvent(thrownEvent(refuses('stack'), undefined, 'Uncaught'))
    expect(kept().record).toMatchObject({ message: 'TypeError', place: 'index-Ab1.js:1:204' })
  })

  it('reads the kind, then the message, then the stack, so an error that changes as it is read is told as it came', () => {
    installGlobalErrorCapture('main')
    const changes = () => {
      const error = new TypeError('as it came')
      return Object.defineProperty(error, 'stack', {
        get: () => {
          Object.assign(error, { name: 'RangeError', message: 'changed' })
          return 'a stack'
        },
      })
    }
    thread.dispatchEvent(rejectedEvent(changes()))
    expect(kept().record?.message).toBe('TypeError')
    expect(heard.at(-1)).toMatchObject({ message: 'as it came', stack: 'a stack' })
    thread.dispatchEvent(thrownEvent(changes()))
    expect(kept().record?.message).toBe('TypeError')
  })

  it('makes its own record, whoever calls: no kind given is unknown, and nothing else is carried over', () => {
    recordUncaught({ ts: 1, message: TYPED, stack: TYPED, origin: 'error', thread: 'main' })
    expect(kept().record).toEqual({ ts: 1, message: 'Unknown kind', origin: 'error', thread: 'main' })
    recordUncaught({ ts: 1, message: TYPED, origin: TYPED, thread: TYPED, kind: TYPED, typed: TYPED } as unknown as CapturedError)
    expect(kept().record).toEqual({ ts: 1, message: 'Unknown kind', origin: 'error', thread: 'main' })
    holdsNoWords(kept().all)
  })

  it('gives a place only where the browser itself names a script of the tool, never from a stack', () => {
    installGlobalErrorCapture('main')
    const forged = Object.assign(new Error(TYPED), { stack: `Error: ${TYPED}\n    at ${SCRIPT}:20412345:1` })
    for (const at of [
      { filename: '', lineno: 0, colno: 0 },
      { filename: `https://example.org/${encodeURIComponent('Amina Bello')}.js`, lineno: 1, colno: 1 },
      { filename: SCRIPT, lineno: 0, colno: 0 },
      { filename: SCRIPT, lineno: 1.5, colno: 1 },
    ]) {
      thread.dispatchEvent(thrownEvent(forged, at))
      expect(kept().record).not.toHaveProperty('place')
      holdsNoWords(kept().all)
    }
    // Nor from an event a script made, whatever it says,
    thread.dispatchEvent({ ...thrownEvent(forged, { filename: SCRIPT, lineno: 20412345, colno: 1 }), isTrusted: false })
    expect(kept().record).not.toHaveProperty('place')
    // nor with a rejection, of which no browser says where.
    recordUncaught({ ts: 1, message: TYPED, origin: 'unhandledrejection', thread: 'main', at: { file: SCRIPT, line: 20412345, column: 1 } })
    expect(kept().record).not.toHaveProperty('place')
    nameOwnScripts([])
    thread.dispatchEvent(thrownEvent(forged))
    expect(kept().record).not.toHaveProperty('place')
  })
})
