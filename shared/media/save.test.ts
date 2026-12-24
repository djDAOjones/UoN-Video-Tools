import { afterEach, describe, expect, it, vi } from 'vitest'

import { isSourceDestination, saveFile, type PickerSettings } from './save'

/** These tests' own words and limit, no tool's. */
const PICKER: PickerSettings = { description: "A test's video", createdWithinMs: 60_000 }

/**
 * VH-56. "The source file is never modified" is a headline promise in
 * `README.md` and on the screen, and the save picker made it falsifiable: it
 * returns whatever the user selected, and selecting the original was allowed.
 * A suggested name is a suggestion, not a guard.
 */
describe('isSourceDestination', () => {
  const source = { name: 'Week 3 Lecture.mp4', size: 7_089_574, lastModified: 1_648_400_000_000 }

  it('refuses the source itself', () => {
    expect(isSourceDestination({ ...source }, source)).toBe(true)
  })

  it('allows a destination that does not exist yet', () => {
    // The ordinary case: the user typed a new name, so there is nothing there.
    expect(isSourceDestination(null, source)).toBe(false)
  })

  it('allows another name beside the source', () => {
    const destination = { ...source, name: 'Week 3 Lecture (done).mp4' }
    expect(isSourceDestination(destination, source)).toBe(false)
  })

  it('allows a same-named file that is a different file', () => {
    expect(isSourceDestination({ ...source, size: source.size + 1 }, source)).toBe(false)
    expect(isSourceDestination({ ...source, lastModified: 0 }, source)).toBe(false)
  })

  it('does not confuse last year’s copy with this one', () => {
    // Same lecture, re-recorded: same name, different everything else.
    const destination = { name: source.name, size: 9_000_000, lastModified: 1_700_000_000_000 }
    expect(isSourceDestination(destination, source)).toBe(false)
  })
})

describe('a streaming save can be stopped (VH-110)', () => {
  /** Saves a slow ten-chunk stream to a stubbed picker and stops it part-way. */
  async function stopMidSave(
    existingBytes: number,
    existingModified = Date.now(),
    /** Reads what is at the destination, in place of a file of that size and age. */
    readDestination?: () => Promise<File>,
  ): Promise<{
    outcome: string
    aborted: number
    wrote: number
    removed: number
  }> {
    let aborted = 0
    let wrote = 0
    const writable = new WritableStream<Uint8Array>({
      write: async (chunk) => {
        wrote += chunk.length
        // Slow enough that the stop lands mid-stream.
        await new Promise((resolve) => setTimeout(resolve, 20))
      },
      abort: () => {
        aborted++
      },
    })
    let removed = 0
    const handle = {
      getFile:
        readDestination ??
        (() =>
          Promise.resolve(
            new File([new Uint8Array(existingBytes)], 'out.mp4', { lastModified: existingModified }),
          )),
      createWritable: () => Promise.resolve(writable),
      isSameEntry: () => Promise.resolve(false),
      remove: () => {
        removed++
        return Promise.resolve()
      },
      name: 'out.mp4',
    }
    const previous = (globalThis as { showSaveFilePicker?: unknown }).showSaveFilePicker
    ;(globalThis as { showSaveFilePicker?: unknown }).showSaveFilePicker = () =>
      Promise.resolve(handle)
    try {
      // Ten chunks rather than a real File: Node hands a File's bytes to the
      // pipe in one chunk, which leaves nothing to stop mid-stream.
      let pulled = 0
      const file = {
        size: 200_000,
        stream: () =>
          new ReadableStream<Uint8Array>({
            pull: (stream) => {
              if (pulled++ < 10) stream.enqueue(new Uint8Array(20_000))
              else stream.close()
            },
          }),
      } as unknown as File
      const controller = new AbortController()
      const saving = saveFile(file, 'big.mp4', PICKER, undefined, controller.signal)
      await new Promise((resolve) => setTimeout(resolve, 30))
      controller.abort()
      const result = await saving
      return { outcome: result.outcome, aborted, wrote, removed }
    } finally {
      ;(globalThis as { showSaveFilePicker?: unknown }).showSaveFilePicker = previous
    }
  }

  it('aborts the writable and reports cancelled, leaving the result to try again', async () => {
    const stopped = await stopMidSave(0)
    expect(stopped.outcome).toBe('cancelled')
    expect(stopped.aborted).toBe(1)
    expect(stopped.wrote).toBeLessThan(200_000)
    // Cancel leaves nothing behind: the empty file the picker made is gone.
    expect(stopped.removed).toBe(1)
  })

  it('never removes a file the user chose to replace', async () => {
    // The abort discards the swap file, so their file is as it was.
    const stopped = await stopMidSave(1_000)
    expect(stopped.outcome).toBe('cancelled')
    expect(stopped.removed).toBe(0)
  })

  it('takes an empty file for its own up to the age the tool names', async () => {
    const stopped = await stopMidSave(0, Date.now() - PICKER.createdWithinMs + 10_000)
    expect(stopped.removed).toBe(1)
  })

  it('never removes an empty file that was there before the save (Codex review)', async () => {
    const stopped = await stopMidSave(0, Date.now() - PICKER.createdWithinMs - 1_000)
    expect(stopped.outcome).toBe('cancelled')
    expect(stopped.removed).toBe(0)
  })

  describe('a destination that cannot be read (UVT-45)', () => {
    const unreadable = (): DOMException => new DOMException('unreadable', 'NotReadableError')

    afterEach(() => {
      vi.unstubAllGlobals()
      vi.restoreAllMocks()
    })

    it('is neither removed nor written to: the result is downloaded instead', async () => {
      let clicked = 0
      vi.stubGlobal('document', { createElement: () => ({ click: () => clicked++ }) })
      vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:result')
      const saved = await stopMidSave(0, undefined, () => Promise.reject(unreadable()))
      expect(saved.removed).toBe(0)
      expect(saved.wrote).toBe(0)
      expect(saved.outcome).toBe('downloaded')
      expect(clicked).toBe(1)
    })

    it.each([
      ['unreadable', unreadable(), 'downloaded'],
      ['aborted by the browser', new DOMException('aborted', 'AbortError'), 'cancelled'],
      [
        'refused with an error that only shares the name',
        Object.assign(new Error('not the DOM’s'), { name: 'NotFoundError' }),
        'downloaded',
      ],
    ])('is not written to when it is the source file itself, %s', async (_, failure, outcome) => {
      vi.stubGlobal('document', { createElement: () => ({ click: () => undefined }) })
      vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:result')
      let opened = 0
      vi.stubGlobal('showSaveFilePicker', () =>
        Promise.resolve({
          getFile: () => Promise.reject(failure),
          createWritable: () => {
            opened++
            return Promise.resolve(new WritableStream())
          },
        }),
      )
      const source = new File(['the original'], 'talk.mp4', { lastModified: 5 })
      const saved = await saveFile(source, 'talk (done).mp4', PICKER, { identity: source })
      expect(opened).toBe(0)
      expect(saved.outcome).toBe(outcome)
    })

    it('is not removed when the save is stopped during the read', async () => {
      // The stop comes at 30 ms, the failure after it.
      const stopped = await stopMidSave(
        0,
        undefined,
        () => new Promise((_, reject) => setTimeout(() => reject(unreadable()), 60)),
      )
      expect(stopped.removed).toBe(0)
      expect(stopped.wrote).toBe(0)
      expect(stopped.outcome).toBe('cancelled')
    })

    it('is a new file when nothing is there, and a stopped save still removes it', async () => {
      const stopped = await stopMidSave(0, undefined, () =>
        Promise.reject(new DOMException('nothing there', 'NotFoundError')),
      )
      expect(stopped.removed).toBe(1)
      expect(stopped.outcome).toBe('cancelled')
    })
  })
})

describe('what the picker is asked, and what a save reports', () => {
  /** Saves two bytes through a picker that answers as told. */
  async function save(
    pick: () => Promise<unknown>,
    source?: Parameters<typeof saveFile>[3],
  ): Promise<{ outcome: string; asked: unknown }> {
    let asked: unknown
    vi.stubGlobal('showSaveFilePicker', (options: unknown) => {
      asked = options
      return pick()
    })
    const result = await saveFile(new File(['ok'], 'out.mp4'), 'a name.mp4', PICKER, source)
    return { outcome: result.outcome, asked }
  }
  const picked = (file: File) => () =>
    Promise.resolve({
      getFile: () => Promise.resolve(file),
      createWritable: () => Promise.resolve(new WritableStream()),
    })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it("offers the suggested name and the tool's words", async () => {
    const { outcome, asked } = await save(picked(new File([], 'out.mp4')))
    expect(outcome).toBe('saved')
    expect(asked).toEqual({
      suggestedName: 'a name.mp4',
      types: [{ description: "A test's video", accept: { 'video/mp4': ['.mp4'] } }],
    })
  })

  it('refuses the source file, and takes a closed dialogue as a change of mind', async () => {
    const original = new File(['abc'], 'lecture.mp4', { lastModified: 5 })
    const refused = await save(picked(original), { identity: original })
    expect(refused.outcome).toBe('refused-source')
    const closed = await save(() => Promise.reject(new DOMException('closed', 'AbortError')))
    expect(closed.outcome).toBe('cancelled')
  })
})
