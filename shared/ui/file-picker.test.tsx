/**
 * The page kit's file picker (UVT-43): which drops are taken, what a refused
 * one is, when a refusal is taken away again, and that the input stays the
 * route a drop feeds. The Finisher's tests of its `src/ui/drop-zone.ts` and
 * `chosen-file.ts`, at `dff9acbb`, with stand-ins for its page's own list and
 * busy states.
 *
 * What only a browser can show, a file held over the zone, handed to the
 * input or dropped outside it, is the accessibility gate's to prove
 * (`tests/a11y/page-kit/file-picker.mjs`).
 */

import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  acceptsFile,
  dropProblem,
  FilePicker,
  installDropZone,
  pickedAgain,
  refusalEnded,
  type Dragged,
  type DragTarget,
  type DropInput,
  type DropProblem,
  type FilePickerProps,
} from './file-picker'

/** What the page can be busy with, here. */
type Busy = 'making' | 'saving' | 'starting' | 'unavailable'

const accept = 'video/*,.mp4,.mov,.m4v,.mkv,.webm'
const mp4 = new File([], 'lecture.mp4', { type: 'video/mp4' })
const pdf = new File([], 'slides.pdf', { type: 'application/pdf' })

describe('acceptsFile', () => {
  it('takes a file by its type, as the picker does', () => {
    expect(acceptsFile(accept, mp4)).toBe(true)
    expect(acceptsFile(accept, { name: 'clip', type: 'video/quicktime' })).toBe(true)
    expect(acceptsFile('application/pdf', pdf)).toBe(true)
  })

  it('takes a file by its extension when the browser gives no type', () => {
    // Some browsers report an MKV with an empty type; the list names it.
    expect(acceptsFile(accept, { name: 'Seminar.MKV', type: '' })).toBe(true)
  })

  it('refuses what the list does not name', () => {
    expect(acceptsFile(accept, pdf)).toBe(false)
    expect(acceptsFile(accept, { name: 'poster.png', type: 'image/png' })).toBe(false)
    // A dropped folder arrives with no type and no extension.
    expect(acceptsFile(accept, { name: 'Lectures', type: '' })).toBe(false)
    // An extension is matched at the end, not anywhere in the name.
    expect(acceptsFile(accept, { name: 'notes.mp4.txt', type: 'text/plain' })).toBe(false)
  })

  it('takes anything when the list is empty, as an input without one does', () => {
    expect(acceptsFile('', { name: 'anything', type: '' })).toBe(true)
  })
})

describe('dropProblem', () => {
  it('takes one file of the right kind', () => {
    expect(dropProblem([mp4], accept, null)).toBeNull()
  })

  it('refuses several files, and says how many', () => {
    expect(dropProblem([mp4, mp4, mp4], accept, null)).toEqual({ kind: 'several', count: 3 })
  })

  it('refuses a file of the wrong kind', () => {
    expect(dropProblem([pdf], accept, null)).toEqual({ kind: 'wrong-kind' })
  })

  it('refuses a drop that carried no file', () => {
    expect(dropProblem([], accept, null)).toEqual({ kind: 'nothing' })
  })

  it('refuses any drop while the page is busy, and says what with', () => {
    // Checked first: one file, three or none, the answer is to wait.
    for (const busy of ['making', 'saving', 'starting', 'unavailable'] as const)
      for (const files of [[mp4], [mp4, mp4], [pdf], []]) expect(dropProblem(files, accept, busy)).toEqual({ kind: 'busy', busy })
  })
})

describe('refusalEnded', () => {
  const causes = ['making', 'saving', 'starting', 'unavailable'] as const

  it('holds while the page is still busy with what the drop was refused for', () => {
    for (const busy of causes) expect(refusalEnded<Busy>({ kind: 'busy', busy }, busy)).toBe(false)
  })

  it('ends when the page is no longer busy with it', () => {
    for (const busy of causes) expect(refusalEnded<Busy>({ kind: 'busy', busy }, null)).toBe(true)
    // The job finished and its save began; the start-up check settled into a block.
    expect(refusalEnded<Busy>({ kind: 'busy', busy: 'making' }, 'saving')).toBe(true)
    expect(refusalEnded<Busy>({ kind: 'busy', busy: 'starting' }, 'unavailable')).toBe(true)
  })

  it('never ends a refusal for the drop itself, whatever the page goes on to do', () => {
    for (const refused of [{ kind: 'nothing' }, { kind: 'several', count: 2 }, { kind: 'wrong-kind' }] as const)
      for (const now of [null, ...causes]) expect(refusalEnded<Busy>(refused, now)).toBe(false)
  })
})

describe('pickedAgain', () => {
  /** A new object each time, as Chrome's list holds after every pick. */
  const talk = () => new File(['the same bytes'], 'talk-30s.mp4', { type: 'video/mp4' })

  it('is a pick when the list holds a new object for the same file', () => {
    expect(pickedAgain(talk(), talk(), false)).toBe(true)
  })

  it('is no pick when the list still holds the file it held', () => {
    const held = talk()
    expect(pickedAgain(held, held, false)).toBe(false)
  })

  it('is no pick when the list is empty, whatever it held', () => {
    expect(pickedAgain(undefined, talk(), false)).toBe(false)
    expect(pickedAgain(undefined, null, false)).toBe(false)
  })

  it('is a pick when it held nothing yet and the list has a file', () => {
    expect(pickedAgain(talk(), null, false)).toBe(true)
  })

  it('takes up nothing while the picker is locked', () => {
    const held = talk()
    expect(pickedAgain(talk(), held, true)).toBe(false)
    expect(pickedAgain(held, held, true)).toBe(false)
    expect(pickedAgain(undefined, held, true)).toBe(false)
  })
})

describe('the drop zone installed on a page', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  /** A stand-in for an element or the window: the listeners on it that have not been taken away, and a way to send it a drag's event. */
  class Target implements DragTarget {
    readonly listeners = new Map<string, (event: Dragged) => void>()
    addEventListener(type: string, listener: (event: Dragged) => void, { signal }: { readonly signal: AbortSignal }): void {
      this.listeners.set(type, listener)
      signal.addEventListener('abort', () => this.listeners.delete(type))
    }
    /** Sends an event, and gives it back with what was made of it; its target is this, unless it is said to come from a child. */
    send(type: string, files: readonly File[], { target = this, types = ['Files'], answered = false }: { target?: EventTarget | Target; types?: readonly string[]; answered?: boolean } = {}) {
      const event = {
        target: target instanceof Target ? target.self : target,
        dataTransfer: { types, files, dropEffect: 'copy' as DataTransfer['dropEffect'] },
        defaultPrevented: answered,
        preventDefault() {
          this.defaultPrevented = true
        },
      }
      this.listeners.get(type)?.(event)
      return event
    }
    private readonly self = new EventTarget()
  }

  /** A stand-in for the file input: its list, and each `change` it was sent. */
  class Input implements DropInput {
    readonly accept = accept
    readonly listeners = new Map<string, () => void>()
    readonly changes: { readonly bubbles: boolean; readonly files: FileList | null }[] = []
    files: FileList | null = null
    addEventListener(type: string, listener: () => void, { signal }: { readonly signal: AbortSignal }): void {
      this.listeners.set(type, listener)
      signal.addEventListener('abort', () => this.listeners.delete(type))
    }
    dispatchEvent({ type, bubbles }: Event): boolean {
      this.changes.push({ bubbles, files: this.files })
      this.listeners.get(type)?.()
      return true
    }
  }

  /** The zone installed on stand-ins, everything it says logged, and the page's state to move. */
  function zoneFor(busy: Busy | null) {
    const [zone, input, page] = [new Target(), new Input(), new Target()]
    vi.stubGlobal(
      'DataTransfer',
      class {
        readonly files: unknown[] = []
        readonly items = { add: (file: unknown) => this.files.push(file) }
      },
    )
    const said: (DropProblem<Busy> | null)[] = []
    const held: boolean[] = []
    const state = { busy }
    const drops = installDropZone<Busy>({
      zone,
      input,
      page,
      busy: () => state.busy,
      onHeld: (isHeld) => held.push(isHeld),
      onProblem: (problem) => said.push(problem),
    })
    return { state, drops, zone, input, page, said, held, drop: (files: readonly File[]) => zone.send('drop', files) }
  }

  it('hands a file it takes to the input, with the change a choice makes', () => {
    const { input, drop, said } = zoneFor(null)
    drop([mp4])
    expect(input.changes).toEqual([{ bubbles: true, files: [mp4] }])
    expect(said.at(-1)).toBeNull()
  })

  it('hands nothing to the input when a drop is refused', () => {
    const { input, drop } = zoneFor(null)
    for (const files of [[], [pdf], [mp4, mp4]]) drop(files)
    expect([input.files, input.changes]).toEqual([null, []])
  })

  it('asks what the page is busy with at the drop, not when the drag began', () => {
    const { zone, state, drop, said, held } = zoneFor(null)
    zone.send('dragenter', [mp4])
    state.busy = 'saving'
    drop([mp4])
    expect(said.at(-1)).toEqual({ kind: 'busy', busy: 'saving' })
    expect(held).toEqual([true, false])
  })

  it('is left only when the last of its children the pointer crossed is left', () => {
    const { zone, held } = zoneFor(null)
    const [button, line] = [new EventTarget(), new EventTarget()]
    zone.send('dragenter', [])
    for (const [into, from] of [
      [button, zone],
      [line, button],
      [zone, line],
    ] as const) {
      zone.send('dragenter', [], { target: into })
      zone.send('dragleave', [], { target: from })
    }
    expect(held).toEqual([true])
    zone.send('dragleave', [])
    expect(held).toEqual([true, false])
  })

  it('is left though a child under the pointer was taken away, or locked, and never said that it was left', () => {
    const { zone, held } = zoneFor(null)
    zone.send('dragenter', [], { target: new EventTarget() })
    zone.send('dragenter', [])
    zone.send('dragleave', [])
    expect(held).toEqual([true, false])
  })

  it('is left when the file is held elsewhere on the page, though a child taken away under it could not say so', () => {
    const { zone, page, held } = zoneFor(null)
    zone.send('dragenter', [mp4], { target: new EventTarget() })
    // Its own drag goes on up to the page, and leaves it as it is.
    page.listeners.get('dragover')?.(zone.send('dragover', [mp4]))
    expect(held).toEqual([true])
    page.send('dragover', [mp4])
    expect(held).toEqual([true, false])
  })

  it('does not show itself ready while the page is busy, and forgets the last refusal at a new drag', () => {
    const { zone, drop, said, held } = zoneFor('making')
    drop([mp4])
    zone.send('dragenter', [mp4])
    expect(said.at(-1)).toBeNull()
    expect(held).toEqual([])
  })

  it('shows itself ready, or not, as the page’s work ends or begins under a file held still', () => {
    const { zone, state, drops, held } = zoneFor('saving')
    zone.send('dragenter', [mp4])
    for (const busy of [null, 'making', null] as const) {
      state.busy = busy
      drops.settle()
    }
    expect(held).toEqual([true, false, true])
    zone.send('dragleave', [mp4])
    drops.settle()
    expect(held.at(-1)).toBe(false)
  })

  it('leaves a drag of text or a link alone, over it and outside it', () => {
    const { zone, page, said, held } = zoneFor(null)
    for (const target of [zone, page])
      for (const type of target.listeners.keys()) expect(target.send(type, [], { types: ['text/plain'] }).defaultPrevented).toBe(false)
    expect([...said, ...held]).toEqual([])
  })

  it('keeps a file dropped anywhere else from replacing the page, and shows that a drop there does nothing', () => {
    const { page, input } = zoneFor(null)
    const [over, dropped] = [page.send('dragover', [mp4]), page.send('drop', [mp4])]
    expect([over.defaultPrevented, over.dataTransfer.dropEffect, dropped.defaultPrevented]).toEqual([true, 'none', true])
    expect(input.files).toBeNull()
  })

  it('leaves the pointer to another zone, or a target of the page’s own, that has answered', () => {
    expect(zoneFor(null).page.send('dragover', [mp4], { answered: true }).dataTransfer.dropEffect).toBe('copy')
  })

  it('takes every listener away when it goes', () => {
    const { zone, input, page, drops } = zoneFor(null)
    drops.remove()
    expect([zone, input, page].map(({ listeners }) => listeners.size)).toEqual([0, 0, 0])
  })

  it.each(['making', 'saving', 'starting'] as const)('a drop refused while %s stays while that holds, and goes when it ends', (busy) => {
    const { state, drops, drop, said } = zoneFor(busy)
    drop([mp4])
    expect(said).toEqual([{ kind: 'busy', busy }])

    // Asked for other reasons while the cause holds: nothing is said, so the alert is not said a second time.
    drops.settle()
    expect(said).toHaveLength(1)

    state.busy = null
    drops.settle()
    expect(said.at(-1)).toBeNull()
    // Forgotten, not only taken away: busy with the same again, the page does not bring it back.
    state.busy = busy
    drops.settle()
    expect(said).toHaveLength(2)
  })

  it('goes when the job finishes into its save, and when start-up settles into a block', () => {
    for (const [from, to] of [
      ['making', 'saving'],
      ['starting', 'unavailable'],
    ] as const) {
      const { state, drops, drop, said } = zoneFor(from)
      drop([mp4])
      state.busy = to
      drops.settle()
      expect(said.at(-1)).toBeNull()
    }
  })

  it('stays for a cause that does not end', () => {
    const { drops, drop, said } = zoneFor('unavailable')
    drop([mp4])
    drops.settle()
    expect(said).toEqual([{ kind: 'busy', busy: 'unavailable' }])
  })

  it('leaves a refusal for the drop itself through a later job and its end', () => {
    for (const files of [[mp4, mp4], [pdf], []]) {
      const { state, drops, drop, said } = zoneFor(null)
      drop(files)
      for (const busy of [null, 'making', 'saving', null] as const) {
        state.busy = busy
        drops.settle()
      }
      expect(said).toHaveLength(1)
      expect(said[0]).not.toBeNull()
    }
  })

  it('says nothing when no refusal is showing', () => {
    const { state, drops, said } = zoneFor('making')
    state.busy = null
    drops.settle()
    expect(said).toEqual([])
  })
})

describe('FilePicker', () => {
  const words = {
    hint: 'Or drop it here.',
    held: 'Let go to read it.',
    refusals: { several: (count: number) => `That was ${count} files.`, wrongKind: 'Not a video.', nothing: 'Nothing there.', busy: { saving: 'Being saved.' } },
  }
  const drawn = (props: Partial<Pick<FilePickerProps<'saving'>, 'help' | 'locked' | 'leads' | 'chosen'>> = {}) =>
    renderToStaticMarkup(<FilePicker id="file" label="Your video" accept=".mp4" chosen={null} onChoose={() => {}} busy={() => null} {...words} {...props} />)

  // The whole markup, so a second control, a live region or a word of the part's own fails here.
  it('is the browser’s own input, named by its label, with the drop invited beneath and an empty place for a refusal', () => {
    expect(drawn()).toBe(
      '<div class="file-picker"><label class="file-picker-label" for="file">Your video</label>' +
        '<input id="file" class="file-picker-input file-picker-input--leads" type="file" autoComplete="off" accept=".mp4" aria-describedby="file-error-msg"/>' +
        '<div class="file-picker-hint">Or drop it here.</div><div class="file-picker-refusal" id="file-error-msg" role="alert"></div></div>',
    )
  })

  it('is named by words the page has already, with no label of its own', () => {
    const html = renderToStaticMarkup(<FilePicker id="file" labelledBy="heading" accept="" chosen={null} onChoose={() => {}} busy={() => null} {...words} />)
    expect(html).toContain('aria-labelledby="heading"')
    expect(html).not.toContain('<label')
  })

  it('is described by its help and then by a refusal', () => {
    const html = drawn({ help: 'An MP4.' })
    expect(html).toContain('aria-describedby="file-helper-text file-error-msg"')
    expect(html).toContain('<div class="file-picker-help" id="file-helper-text">An MP4.</div>')
  })

  it('locked, is off, says why in the help’s place, and invites no drop', () => {
    const html = drawn({ help: 'An MP4.', locked: 'Locked while it is saved.' })
    expect(html).toContain(' disabled=""')
    expect(html).toContain('id="file-helper-text">Locked while it is saved.</div>')
    expect(html).not.toContain('An MP4.')
    expect(html).not.toContain('Or drop it here.')
  })

  it('leads until the page has a file, unless told', () => {
    const file = new File([], 'a.mp4')
    expect(drawn({ chosen: file })).not.toContain('--leads')
    expect(drawn({ chosen: file, leads: true })).toContain('--leads')
    expect(drawn({ leads: false })).not.toContain('--leads')
  })
})
