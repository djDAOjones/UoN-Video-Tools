/**
 * The switch's side, remembered (VH-131): read back only when it is a side
 * the config knows, never thrown over by a store that refuses, and kept under
 * the one key the config names. And the line beneath, quoting the words the
 * card would carry.
 */

import { describe, expect, it } from 'vitest'

import { VIDEO_KIND_PREFERENCE_KEY } from '../../config/video-kind'
import { setLanguage, t } from '../../i18n'
import { readVideoKindPreference, videoKindResultText, writeVideoKindPreference } from './video-kind'

/** A store over a map, so what was written can be read straight back. */
function memoryStore(initial: Record<string, string> = {}): Pick<Storage, 'getItem' | 'setItem'> & {
  readonly entries: Map<string, string>
} {
  const entries = new Map(Object.entries(initial))
  return {
    entries,
    getItem: (key) => entries.get(key) ?? null,
    setItem: (key, value) => void entries.set(key, value),
  }
}

/** A private window's store, or one whose site data is blocked: every call throws. */
const refusing: Pick<Storage, 'getItem' | 'setItem'> = {
  getItem: () => {
    throw new Error('blocked')
  },
  setItem: () => {
    throw new Error('blocked')
  },
}

describe('reading the remembered side, in the student edition', () => {
  it('gives back a side the student edition has', () => {
    for (const kind of ['submission', 'other'] as const) {
      const store = memoryStore({ [VIDEO_KIND_PREFERENCE_KEY]: kind })
      expect(readVideoKindPreference(store, 'student')).toBe(kind)
    }
  })

  it('ignores anything else, a legacy Staff video among it (VH-129)', () => {
    for (const junk of ['', 'Submission', 'student', 'staff', 'staff ', 'other ', '{"kind":"staff"}']) {
      expect(
        readVideoKindPreference(memoryStore({ [VIDEO_KIND_PREFERENCE_KEY]: junk }), 'student'),
        junk,
      ).toBeNull()
    }
  })

  it('reads nothing from a store that is empty, missing or refuses', () => {
    expect(readVideoKindPreference(memoryStore(), 'student')).toBeNull()
    expect(readVideoKindPreference(null, 'student')).toBeNull()
    expect(readVideoKindPreference(refusing, 'student')).toBeNull()
  })
})

describe('remembering the side, in the student edition', () => {
  it('reads back what it wrote, under the config’s key, and the latest choice wins', () => {
    const store = memoryStore()
    writeVideoKindPreference(store, 'submission', 'student')
    expect(store.entries.get(VIDEO_KIND_PREFERENCE_KEY)).toBe('submission')
    expect(readVideoKindPreference(store, 'student')).toBe('submission')
    writeVideoKindPreference(store, 'other', 'student')
    expect(readVideoKindPreference(store, 'student')).toBe('other')
    expect([...store.entries.keys()]).toEqual([VIDEO_KIND_PREFERENCE_KEY])
  })

  it('never writes a side the student edition does not have', () => {
    const store = memoryStore({ [VIDEO_KIND_PREFERENCE_KEY]: 'other' })
    writeVideoKindPreference(store, 'staff', 'student')
    expect(store.entries.get(VIDEO_KIND_PREFERENCE_KEY)).toBe('other')
  })

  it('carries on when the store refuses, or there is none', () => {
    expect(() => writeVideoKindPreference(refusing, 'submission', 'student')).not.toThrow()
    expect(() => writeVideoKindPreference(null, 'submission', 'student')).not.toThrow()
  })
})

describe('the staff edition and the shared store (VH-129)', () => {
  // One origin on the preview and on Xerte: the two editions share one store.
  it('never reads the store: a refusing one is not even asked', () => {
    let asked = false
    const watching: Pick<Storage, 'getItem'> = {
      getItem: () => {
        asked = true
        return 'submission'
      },
    }
    expect(readVideoKindPreference(watching, 'staff')).toBeNull()
    expect(readVideoKindPreference(refusing, 'staff')).toBeNull()
    expect(asked).toBe(false)
  })

  it('never writes it', () => {
    const store = memoryStore()
    writeVideoKindPreference(store, 'staff', 'staff')
    writeVideoKindPreference(store, 'submission', 'staff')
    expect(store.entries.size).toBe(0)
    expect(() => writeVideoKindPreference(refusing, 'staff', 'staff')).not.toThrow()
  })

  it('leaves the student’s side for the student edition: Other, then the staff page, then the student page', () => {
    const shared = memoryStore()
    writeVideoKindPreference(shared, 'other', 'student')
    // The staff page opens, reads nothing, and its one side writes nothing.
    expect(readVideoKindPreference(shared, 'staff')).toBeNull()
    writeVideoKindPreference(shared, 'staff', 'staff')
    // The student page opens where the student left it.
    expect(readVideoKindPreference(shared, 'student')).toBe('other')
  })

  it('reads nothing in this run, which is the staff edition’s by Vite’s `test` mode', () => {
    expect(readVideoKindPreference(memoryStore({ [VIDEO_KIND_PREFERENCE_KEY]: 'other' }))).toBeNull()
  })
})

describe('the line under the switch', () => {
  it('says what each side means for the closing, in English', () => {
    expect(videoKindResultText('staff')).toBe(
      'You choose the closing graphics, and whether they say “Internal use only”.',
    )
    for (const kind of ['submission', 'other'] as const) {
      expect(videoKindResultText(kind)).toBe(
        'If the video has closing graphics, they say “Internal use only”.',
      )
    }
  })

  it('quotes the words the card carries, in each language', () => {
    for (const tag of ['zh-Hans', 'ms-MY', 'en-GB'] as const) {
      setLanguage(tag)
      for (const kind of ['staff', 'submission', 'other'] as const) {
        expect(videoKindResultText(kind), `${tag} ${kind}`).toContain(t().closing.internalWords)
      }
    }
  })
})
