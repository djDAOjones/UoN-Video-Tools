/**
 * Choosing one file, or dropping it on the box round the control: the
 * browser's own file input, which stays the primary route and the only
 * keyboard one. A drop is handed to that input and announced with the input's
 * own `change` event, so a dropped file is read by exactly the code a chosen
 * one is. Nothing is sent anywhere; the `File` never leaves the page.
 *
 * The box is Carbon's drop zone in look: a dashed line that turns solid, with
 * a focus-coloured outline and different words, while a file is held over it,
 * never colour alone. A drop it cannot take is refused in words beside the
 * input, announced, and a refusal for what the page was busy with goes when
 * the page stops being busy with it. Its styles are
 * `styles/parts/file-picker.scss`.
 *
 * Not Carbon's drop container, which can lose a dropped file with no word
 * said. The input's button and the words beside it are the browser's, in the
 * browser's own language.
 *
 * From the Finisher's `src/ui/drop-zone.ts` and `chosen-file.ts` at `dff9acbb`
 * (UVT-43): what the page is busy with, and every word, are the tool's to give.
 */

import { useLayoutEffect, useReducer, useRef, useState } from 'react'

/** The parts of a dropped file the decision reads. */
export interface DroppedFile {
  readonly name: string
  readonly type: string
}

/**
 * Whether the input's `accept` list admits a file, by the rule the browser's
 * own picker applies: a MIME wildcard (`video/*`), an exact MIME type, or a
 * file extension. Read from the input rather than restated, so the two routes
 * cannot come to admit different files.
 *
 * An empty list admits anything, as an input without `accept` does.
 */
export function acceptsFile(accept: string, file: DroppedFile): boolean {
  const tokens = accept
    .split(',')
    .map((token) => token.trim().toLowerCase())
    .filter((token) => token.length > 0)
  if (tokens.length === 0) return true

  const type = file.type.toLowerCase()
  const name = file.name.toLowerCase()
  return tokens.some((token) => {
    if (token.startsWith('.')) return name.endsWith(token)
    if (token.endsWith('/*')) return type.startsWith(token.slice(0, -1))
    return type === token
  })
}

/** Why a drop was refused, kept as what it was rather than as words, so it can be said again in another language. */
export type DropProblem<Busy> =
  | { readonly kind: 'busy'; readonly busy: Busy }
  | { readonly kind: 'nothing' }
  | { readonly kind: 'several'; readonly count: number }
  | { readonly kind: 'wrong-kind' }

/**
 * What is wrong with a drop, or `null` when it can be read.
 *
 * Checked in the order the user can do something about: wait, then drop one,
 * then drop the right kind.
 *
 * @param busy - What the page is busy with, in the tool's own terms; `null` when it can take a file.
 */
export function dropProblem<Busy>(files: readonly DroppedFile[], accept: string, busy: Busy | null): DropProblem<Busy> | null {
  if (busy !== null) return { kind: 'busy', busy }
  const [first] = files
  if (first === undefined) return { kind: 'nothing' }
  if (files.length > 1) return { kind: 'several', count: files.length }
  if (!acceptsFile(accept, first)) return { kind: 'wrong-kind' }
  return null
}

/**
 * Whether a refusal has outlived its cause: the drop was refused for what the
 * page was busy with, and the page is no longer busy with that. A refusal for
 * the drop itself (several files, the wrong kind) has no such cause, and
 * stands until the next drag or choice.
 */
export function refusalEnded<Busy>(refused: DropProblem<Busy>, busyNow: Busy | null): boolean {
  return refused.kind === 'busy' && busyNow !== refused.busy
}

/**
 * Whether the chooser closing without a `change` was a file picked again.
 *
 * Chrome compares a pick with the input's list by path. The same path picked
 * again fires `cancel`, not `change`, and the list is given a new `File` all
 * the same; a chooser closed with nothing picked fires `cancel` too, and
 * leaves the list as it was. So the list's file not being the one it held is
 * the only sign that a file was picked: one that failed to read, or was copied
 * again to the same place, can be tried again.
 *
 * @param listed - The first file in the input's list when `cancel` fired.
 * @param held - The one the list held when it was last read or filled, or `null`.
 * @param isShut - Whether the input is locked, when no choice is taken up.
 */
export function pickedAgain(listed: File | undefined, held: File | null, isShut: boolean): boolean {
  return !isShut && listed !== undefined && listed !== held
}

/** What of a drag's event the zone reads and answers. */
export interface Dragged {
  readonly target: EventTarget | null
  readonly defaultPrevented: boolean
  readonly dataTransfer: { readonly types: readonly string[]; readonly files: ArrayLike<File>; dropEffect: DataTransfer['dropEffect'] } | null
  preventDefault(): void
}

/** What the drag's events are heard on: an element, or the window. */
export interface DragTarget {
  addEventListener(type: 'dragenter' | 'dragleave' | 'dragover' | 'drop', listener: (event: Dragged) => void, options: { readonly signal: AbortSignal }): void
}

/** What of the file input the zone reads, fills and tells. */
export interface DropInput {
  readonly accept: string
  files: FileList | null
  addEventListener(type: 'change', listener: () => void, options: { readonly signal: AbortSignal }): void
  dispatchEvent(event: Event): boolean
}

/** Whether a drag is carrying files rather than text or a link. */
function carriesFiles(event: Dragged): boolean {
  return event.dataTransfer?.types.includes('Files') ?? false
}

/** What the page does with a drop zone once it is there. */
export interface DropZone {
  /**
   * Takes away the refusal showing, if its cause has ended, and shows or
   * hides that a file held over the zone would be taken: called whenever what
   * the page is busy with may have changed. A refusal whose cause still holds
   * stays, and so does one for the drop itself.
   */
  settle(): void
  /** Takes every listener away again. */
  remove(): void
}

/**
 * Makes `zone` a drop target that hands one file to `input`.
 *
 * Also stops a file dropped ANYWHERE on the page from replacing it. A browser
 * opens a file dropped outside a target, which navigates away, and takes
 * unsaved work with it. Outside every zone the pointer shows that a drop will
 * do nothing; a drag another part of the page has answered is left to it.
 *
 * @param busy - Read at the moment of the drop, so work started since the drag began is respected.
 * @param onHeld - Told whether a file the zone would take is held over it.
 * @param onProblem - Told each refusal, and `null` when the last one no longer stands.
 */
export function installDropZone<Busy>(options: {
  readonly zone: DragTarget
  readonly input: DropInput
  /** Where a drop outside every zone is heard: the window. */
  readonly page: DragTarget
  readonly busy: () => Busy | null
  readonly onHeld: (isHeld: boolean) => void
  readonly onProblem: (problem: DropProblem<Busy> | null) => void
}): DropZone {
  const { zone, input, page, busy, onHeld, onProblem } = options
  const listeners = new AbortController()
  const { signal } = listeners

  let refused: DropProblem<Busy> | null = null
  const refuse = (problem: DropProblem<Busy> | null): void => {
    refused = problem
    onProblem(problem)
  }

  // What the pointer entered last, not a flag: `dragleave` fires for every
  // child it crosses, after the next one's `dragenter`, so the zone is left
  // when what is left is what was entered last. Not a count, which a child
  // taken away or locked in the middle of a drag would leave too high.
  let over: EventTarget | null = null
  // The last `dragover` the zone heard, by which one from anywhere else on the page is told.
  let heard: Dragged | null = null
  let isHeld = false
  const showHeld = (): void => {
    const next = over !== null && busy() === null
    if (next === isHeld) return
    isHeld = next
    onHeld(next)
  }

  zone.addEventListener(
    'dragenter',
    (event) => {
      if (!carriesFiles(event)) return
      // A new drag starts fresh: the last refusal described the last drop.
      if (over === null) refuse(null)
      over = event.target
      showHeld()
    },
    { signal },
  )
  zone.addEventListener(
    'dragleave',
    (event) => {
      if (!carriesFiles(event)) return
      if (event.target !== over) return
      over = null
      showHeld()
    },
    { signal },
  )
  zone.addEventListener(
    'dragover',
    (event) => {
      if (!carriesFiles(event) || !event.dataTransfer) return
      heard = event
      // Accepted even while busy, so the drop arrives and can be refused in
      // words; a "not allowed" pointer alone would not say why.
      event.preventDefault()
      event.dataTransfer.dropEffect = 'copy'
    },
    { signal },
  )
  zone.addEventListener(
    'drop',
    (event) => {
      if (!carriesFiles(event) || !event.dataTransfer) return
      event.preventDefault()
      over = null
      showHeld()

      const files = Array.from(event.dataTransfer.files)
      const [first] = files
      const problem = dropProblem(files, input.accept, busy())
      refuse(problem)
      if (problem !== null || first === undefined) return

      const chosen = new DataTransfer()
      chosen.items.add(first)
      input.files = chosen.files
      input.dispatchEvent(new Event('change', { bubbles: true }))
    },
    { signal },
  )
  // A file chosen through the input answers any refusal still showing.
  input.addEventListener(
    'change',
    () => {
      if (input.files?.length) refuse(null)
    },
    { signal },
  )

  page.addEventListener(
    'dragover',
    (event) => {
      if (!carriesFiles(event) || !event.dataTransfer) return
      // The file is held elsewhere, though the zone may not have heard it leave: a child taken away under the pointer
      // has no zone round it to tell.
      if (event !== heard) {
        over = null
        showHeld()
      }
      // Answered already: by this zone, by another on the page, or by a target of the tool's own.
      if (event.defaultPrevented) return
      event.preventDefault()
      event.dataTransfer.dropEffect = 'none'
    },
    { signal },
  )
  page.addEventListener(
    'drop',
    (event) => {
      if (!carriesFiles(event)) return
      event.preventDefault()
      over = null
      showHeld()
    },
    { signal },
  )
  return {
    settle() {
      if (refused !== null && refusalEnded(refused, busy())) refuse(null)
      showHeld()
    },
    remove() {
      listeners.abort()
    },
  }
}

/** What a refused drop is told, each saying what to do next. */
export interface RefusalWords<Busy extends string> {
  /** More than one file at once: how many there were. */
  readonly several: (count: number) => string
  readonly wrongKind: string
  /** A drop with no file in it that could be read. */
  readonly nothing: string
  /** For each thing the page can be busy with. */
  readonly busy: Readonly<Record<Busy, string>>
}

/** The input's name: its own label over it, or the id of words that name it already, such as its step's heading. */
type Named = { readonly label: string; readonly labelledBy?: never } | { readonly label?: never; readonly labelledBy: string }

/** What a picker shows, and what it does with a file. */
export type FilePickerProps<Busy extends string> = Named & {
  readonly id: string
  /** The kinds of file it takes, as the input's own `accept` has them: types and extensions, commas between. */
  readonly accept: string
  /** The file the page has, whose name the input shows; null while it has none. The input is put back to it when the tool does not take up a file just chosen. */
  readonly chosen: File | null
  /** Called with a file chosen or dropped, before the page has it. */
  readonly onChoose: (file: File) => void
  /** The line that invites a drop; not shown on a touch screen, where a finger cannot drag a file in. */
  readonly hint: string
  /** What that line says while a file is held over the box. */
  readonly held: string
  readonly refusals: RefusalWords<Busy>
  /**
   * What the page is busy with, or null when it can take a file: asked at the moment of a drop. A refusal for it goes
   * when the picker is next drawn with the page no longer busy with that, so a change of it must draw the picker again.
   */
  readonly busy: () => Busy | null
  readonly help?: string
  /** Why no file can be chosen now, shown in the help's place; the picker is locked while it is given. */
  readonly locked?: string
  /** Whether its button is the page's one filled action; as long as the page has no file, unless said. */
  readonly leads?: boolean
}

/** What a drop is refused for where the picker is locked and the tool names nothing it is busy with. */
const LOCKED = Symbol('locked')

/** The picker: its label, the input, the line that invites a drop, its help or its lock's reason, and the refusal's place. */
export function FilePicker<Busy extends string>({
  id,
  label,
  labelledBy,
  accept,
  chosen,
  onChoose,
  hint,
  held,
  refusals,
  busy,
  help,
  locked,
  leads = chosen === null,
}: FilePickerProps<Busy>) {
  const isLocked = locked !== undefined
  const zone = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const [isHeld, setIsHeld] = useState(false)
  const [refused, setRefused] = useState<DropProblem<Busy | typeof LOCKED> | null>(null)
  const [, drawAgain] = useReducer((times: number) => times + 1, 0)
  const cause = () => busy() ?? (isLocked ? LOCKED : null)

  // The page's file whose name the input shows, and the input's own object for it, which a browser may make anew.
  const holds = useRef<File | null>(null)
  const listed = useRef<File | null>(null)

  const latestCause = useRef(cause)
  const drops = useRef<DropZone>(null)
  useLayoutEffect(() => {
    const control = input.current
    if (zone.current === null || control === null) return
    // The same file picked again, said as the `change` it is, so it is read by the code a first choice is.
    const again = () => {
      if (pickedAgain(control.files?.[0], listed.current, control.disabled)) control.dispatchEvent(new Event('change', { bubbles: true }))
    }
    control.addEventListener('cancel', again)
    const installed = installDropZone<Busy | typeof LOCKED>({
      zone: zone.current,
      input: control,
      page: window,
      busy: () => latestCause.current(),
      onHeld: setIsHeld,
      onProblem: setRefused,
    })
    drops.current = installed
    return () => {
      control.removeEventListener('cancel', again)
      installed.remove()
    }
  }, [])

  // The page's file is put in the input after each drawing: one chosen and not taken up, or let go of since, would
  // otherwise still be named beside the button.
  useLayoutEffect(() => {
    latestCause.current = cause
    drops.current?.settle()
    if (input.current === null || holds.current === chosen) return
    const files = new DataTransfer()
    if (chosen !== null) files.items.add(chosen)
    input.current.files = files.files
    holds.current = chosen
    listed.current = input.current.files[0] ?? null
  })

  /** A refusal in words, in the language of this drawing. */
  const say = (problem: DropProblem<Busy | typeof LOCKED>): string => {
    if (problem.kind === 'nothing') return refusals.nothing
    if (problem.kind === 'several') return refusals.several(problem.count)
    if (problem.kind === 'wrong-kind') return refusals.wrongKind
    return problem.busy === LOCKED ? (locked ?? '') : refusals.busy[problem.busy]
  }
  const refusal = refused === null ? '' : say(refused)
  // A lock's reason is said once: in the refusal's place while a drop is refused for it, or in the help's.
  const words = (isLocked && refusal === locked ? '' : (locked ?? help)) ?? ''
  const [wordsId, refusalId] = [`${id}-helper-text`, `${id}-error-msg`]
  return (
    <div ref={zone} className={['file-picker', isHeld && 'file-picker--held', isLocked && 'file-picker--locked'].filter(Boolean).join(' ')}>
      {label !== undefined && (
        <label className="file-picker-label" htmlFor={id}>
          {label}
        </label>
      )}
      <input
        ref={input}
        id={id}
        className={leads ? 'file-picker-input file-picker-input--leads' : 'file-picker-input'}
        type="file"
        // After Back or Forward the browser may put a chosen file back with no `change`, and name one the page has not read.
        autoComplete="off"
        accept={accept}
        disabled={isLocked}
        aria-labelledby={labelledBy}
        aria-describedby={words === '' ? refusalId : `${wordsId} ${refusalId}`}
        onChange={(event) => {
          const file = event.target.files?.[0] ?? null
          holds.current = file
          listed.current = file
          if (file !== null) onChoose(file)
          drawAgain()
        }}
      />
      {/* Lines of a control's own, as the kit's other fields have beneath them, and not paragraphs of a text. */}
      {!isLocked && <div className={isHeld ? 'file-picker-hint file-picker-hint--held' : 'file-picker-hint'}>{isHeld ? held : hint}</div>}
      {words !== '' && (
        <div className="file-picker-help" id={wordsId}>
          {words}
        </div>
      )}
      {/* There whether or not it has anything to say, so that a refusal is announced. */}
      <div className="file-picker-refusal" id={refusalId} role="alert">
        {refusal}
      </div>
    </div>
  )
}
