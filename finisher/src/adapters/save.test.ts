/**
 * The Finisher's names for a finished file, and what it tells the file picker.
 * The save's own cases, a destination that cannot be read among them, are in
 * `shared/media/save.test.ts`.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { saveFile } from '../../../shared/media/save'
import { setLanguage } from '../i18n'
import { pickerSettings, suggestedFileName } from './save'

describe('suggestedFileName', () => {
  it('keeps the name the user recognises and marks it as the new file', () => {
    expect(suggestedFileName('Week 3 Lecture.mp4')).toBe('Week 3 Lecture (branded).mp4')
    expect(suggestedFileName('seminar.mov')).toBe('seminar (branded).mp4')
  })

  it('marks the file with what the job did (U-24, Codex review of VH-114)', () => {
    expect(suggestedFileName('talk.mp4', { branded: true, sound: true })).toBe('talk (branded).mp4')
    expect(suggestedFileName('talk.mp4', { branded: false, sound: true })).toBe('talk (levelled).mp4')
    // Silent, and no branding: nothing was levelled and nothing was branded.
    expect(suggestedFileName('talk.mp4', { branded: false, sound: false })).toBe('talk (converted).mp4')
    // Silent with branding — an opening, say, and no closing — was branded (VH-123).
    expect(suggestedFileName('talk.mp4', { branded: true, sound: false })).toBe('talk (branded).mp4')
  })

  it('always ends up as .mp4, whatever went in', () => {
    for (const name of ['a.mkv', 'b.webm', 'c.MP4', 'd']) {
      expect(suggestedFileName(name).endsWith('.mp4')).toBe(true)
    }
  })

  it('only strips the final extension', () => {
    expect(suggestedFileName('lecture.part2.mp4')).toBe('lecture.part2 (branded).mp4')
  })

  it('falls back to something usable for a nameless file', () => {
    expect(suggestedFileName('')).toBe('video (branded).mp4')
    expect(suggestedFileName('   ')).toBe('video (branded).mp4')
    expect(suggestedFileName('.mp4')).toBe('video (branded).mp4')
  })

  it('never returns a name that could overwrite the source', () => {
    for (const name of ['x.mp4', 'Lecture.mp4']) {
      expect(suggestedFileName(name)).not.toBe(name)
    }
  })
})

describe('what the file picker is told', () => {
  afterEach(() => {
    setLanguage('en-GB')
  })

  it('names the kind of file in the page’s language when Save is pressed', () => {
    expect(pickerSettings().description).toBe('MP4 video (.mp4)')
    setLanguage('zh-Hans')
    expect(pickerSettings().description).toBe('MP4 视频（.mp4）')
  })
})

describe('an empty file at the destination, when the save is stopped (VH-110)', () => {
  const PICKED_AT = Date.UTC(2026, 11, 24, 9)

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'], now: PICKED_AT })
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  /** Stops a save to an empty file of the given age; returns how often that file was removed. */
  async function removedAtAge(ageMs: number): Promise<number> {
    const remove = vi.fn(() => Promise.resolve())
    const stop = new AbortController()
    vi.stubGlobal('showSaveFilePicker', () =>
      Promise.resolve({
        getFile: () => Promise.resolve(new File([], 'out.mp4', { lastModified: PICKED_AT - ageMs })),
        createWritable: () => {
          // The person presses Stop as the writing starts.
          stop.abort()
          return Promise.resolve(new WritableStream())
        },
        remove,
      }),
    )
    const saved = await saveFile(
      new File(['the finished video'], 'made.mp4'),
      'talk (branded).mp4',
      pickerSettings(),
      undefined,
      stop.signal,
    )
    expect(saved.outcome).toBe('cancelled')
    return remove.mock.calls.length
  }

  it('is removed as the picker’s own when written just under ten seconds before', async () => {
    expect(await removedAtAge(9_999)).toBe(1)
  })

  it('is left alone when written ten seconds before', async () => {
    expect(await removedAtAge(10_000)).toBe(0)
  })

  it('never removes an empty file that was there before the save (Codex review)', async () => {
    expect(await removedAtAge(24 * 60 * 60 * 1000)).toBe(0)
  })
})
