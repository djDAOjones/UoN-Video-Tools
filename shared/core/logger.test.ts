/**
 * The logger's invariant is that it is *bounded*. A one-hour encode must not
 * be able to grow the diagnostics buffer without limit.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest'

import {
  LOG_BUFFER_CAPACITY,
  adoptLogRecords,
  clearLogRecords,
  getLogRecords,
  log,
  setMinimumLogLevel,
} from './logger'

describe('logger', () => {
  beforeEach(() => {
    clearLogRecords()
    setMinimumLogLevel('debug')
  })

  it('records scope, level and message', () => {
    log.info('pipeline', 'pass 1 complete', { integratedLufs: -18.2 })
    const [entry] = getLogRecords()
    expect(entry?.scope).toBe('pipeline')
    expect(entry?.level).toBe('info')
    expect(entry?.message).toBe('pass 1 complete')
    expect(entry?.data).toEqual({ integratedLufs: -18.2 })
  })

  it('drops the oldest records rather than growing without bound', () => {
    for (let i = 0; i < LOG_BUFFER_CAPACITY + 250; i++) log.debug('test', `record ${i}`)
    const records = getLogRecords()
    expect(records).toHaveLength(LOG_BUFFER_CAPACITY)
    expect(records[0]?.message).toBe('record 250')
    expect(records.at(-1)?.message).toBe(`record ${LOG_BUFFER_CAPACITY + 249}`)
  })

  it('honours the minimum level so debug never reaches a user console', () => {
    setMinimumLogLevel('info')
    log.debug('test', 'suppressed')
    log.warn('test', 'kept')
    const records = getLogRecords()
    expect(records).toHaveLength(1)
    expect(records[0]?.message).toBe('kept')
  })

  it("adopts the worker's records once, however many times they are handed over", () => {
    // `drainLogs` answers with a copy of the worker's whole buffer each time
    // (VH-93: a second feedback report showed every worker line twice).
    log.info('main', 'on the main thread')
    const worker = [
      { ts: 1, level: 'info' as const, scope: 'worker', message: 'one' },
      { ts: 2, level: 'info' as const, scope: 'worker', message: 'two' },
    ]
    adoptLogRecords(worker)
    adoptLogRecords([...worker, { ts: 3, level: 'info' as const, scope: 'worker', message: 'three' }])
    expect(getLogRecords().map((entry) => entry.message)).toEqual(['one', 'two', 'three', 'on the main thread'])
  })

  it('keeps and prints an error by its kind alone, however deep in its data and from whichever thread (UVT-42)', () => {
    const typed = 'Amina Bello\n20412345'
    const safe = { name: 'TypeError', message: '[redacted]' }
    const data = { cause: new TypeError(typed), tried: [{ failed: new Map([['save', new TypeError(typed)]]) }], bytes: 3 }
    const printed = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    log.warn('save', 'could not save', data)
    adoptLogRecords([{ ts: 1, level: 'warn', scope: 'worker', message: 'could not read', data }])
    const cleaned = { cause: safe, tried: [{ failed: '[1 held]' }], bytes: 3 }
    expect(getLogRecords().map((entry) => entry.data)).toEqual([cleaned, cleaned])
    expect(printed.mock.calls).toEqual([['[save]', 'could not save', cleaned]])
    expect(data.cause.message).toBe(typed)
    printed.mockRestore()
  })

  it('leaves no way round: a list\'s own fields, one held twice, a thrown object, one that throws as it is read', () => {
    const typed = 'Amina Bello'
    const cause = new TypeError(typed)
    const twice = { cause }
    const failure = { message: typed }
    const refuses = (key: string) =>
      Object.defineProperty({ name: 'x' }, key, {
        enumerable: true,
        get: () => {
          throw cause
        },
      })
    const data = {
      lists: [Object.assign([1], { cause }), Object.assign([1], { '-1': cause }), Object.assign(new Map([['a', 1]]), { 1: cause }), Object.assign(new Set([1]), { cause })],
      bytes: Object.assign(new Uint8Array(2), { cause }),
      call: Object.assign(() => 1, { cause }),
      twice: [twice, twice],
      thrown: { name: 'TypeError', message: typed },
      tried: [failure],
      reason: failure,
      after: [failure],
      refused: [refuses('message'), refuses('size')],
    }
    const printed = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    log.warn('save', 'could not save', data)
    adoptLogRecords([{ ts: 1, level: 'warn', scope: 'worker', message: 'could not read', data }])
    const safe = { cause: { name: 'TypeError', message: '[redacted]' } }
    const unknown = { name: 'Unknown kind', message: '[redacted]' }
    const cleaned = {
      lists: [[1], [1], '[1 held]', '[1 held]'],
      bytes: '[binary: 2 bytes]',
      call: '[function]',
      twice: [safe, safe],
      thrown: unknown,
      tried: [unknown],
      reason: unknown,
      after: [unknown],
      refused: [unknown, '[unreadable]'],
    }
    expect(getLogRecords().map((entry) => entry.data)).toEqual([cleaned, cleaned])
    expect(printed.mock.calls).toEqual([['[save]', 'could not save', cleaned]])
    printed.mockRestore()
    // One cleaned already, in the worker, keeps its kind as it is adopted.
    clearLogRecords()
    adoptLogRecords([{ ts: 1, level: 'warn', scope: 'worker', message: 'could not read', data: safe }])
    expect(getLogRecords()[0]?.data).toEqual(safe)
  })

  it('keeps data with no error in it as it was, and cuts data that holds itself', () => {
    const data = { sizes: [1, Number.NaN], message: 'as it is', none: undefined, deep: { reason: 'too long', codec: null } }
    log.debug('test', 'plain', data)
    expect(getLogRecords()[0]?.data).toStrictEqual(data)
    const round: Record<string, unknown> = {}
    round['self'] = round
    log.debug('test', 'round', round)
    expect(getLogRecords()[1]?.data).toEqual({ self: '[circular]' })
  })
})
