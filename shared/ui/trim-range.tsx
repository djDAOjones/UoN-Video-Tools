/**
 * Where a video starts and ends: two handles on one bar, each the browser's own
 * range input, named for its end and saying its time in words. Its own styles
 * are `styles/parts/trim-range.scss`; its times are `trim-range-times.ts`.
 *
 * From the Finisher's page and `src/main.ts` at `ca50fd31` (UVT-44). Its two
 * inputs lie over each other, so where they meet one hides the other; here the
 * start's is above the bar and the end's below it, each whole wherever they
 * stand (WCAG 2.4.12, 2.5.5). Not Carbon's two-handle slider, which speaks no
 * time for its upper handle and cannot hold an exact one.
 *
 * Nothing here needs a drag: the keys do all it does, and a tool sets a field
 * and a button beside each end.
 */

import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react'

import { trimKeyTarget, trimReach, trimRest, type TrimEnd, type TrimKeySteps, type TrimReach } from './trim-range-times'

/** What a range shows, and what it does as a handle moves. */
export interface TrimRangeProps {
  /** The handles' ids are this with `-start` and `-end` after it. */
  readonly id: string
  readonly startLabel: string
  readonly endLabel: string
  /** The video's exact length; nought while there is none, when the range is locked too. */
  readonly durationSeconds: number
  readonly startSeconds: number
  readonly endSeconds: number
  /** How near each other the handles may come: nought or more. */
  readonly shortestKeepSeconds: number
  readonly steps: TrimKeySteps
  /** A time in words, as a handle says it. */
  readonly says: (seconds: number) => string
  /** A handle moved, by a key or part-way through a drag, and came to rest here: for the page to give back at once as that end's time, and to show in a preview. */
  readonly onMove: (which: TrimEnd, seconds: number) => void
  /**
   * The move is done: at each key, and once when a drag is let go, taken away or locked part-way. It comes once the page
   * has answered `onMove`, with the time that end then has, which is the page's where it rounds or refuses a move.
   */
  readonly onCommit: (which: TrimEnd, seconds: number) => void
  readonly help?: string
  /** Why neither end can be moved now, shown in the help's place; both are locked while it is given. */
  readonly locked?: string
  /** The id of words elsewhere that describe both handles too, or several with spaces between, read after its own. */
  readonly describedBy?: string
}

/** One handle: its end, where it stands and how far it may go. */
interface HandleProps extends Pick<TrimRangeProps, 'durationSeconds' | 'steps' | 'says' | 'onMove' | 'onCommit'> {
  readonly id: string
  readonly which: TrimEnd
  readonly label: string
  readonly seconds: number
  readonly reach: TrimReach
  readonly isLocked: boolean
  readonly description: string | undefined
}

/** The handle and its label. */
function Handle({ id, which, label, seconds, reach, durationSeconds, steps, says, isLocked, description, onMove, onCommit }: HandleProps) {
  // The press that holds the handle, where it began, whether it has moved since and whether its pointer is up; whether a
  // drag has moved the handle and is not done yet; how many moves are done; and how many of those were committed.
  const press = useRef<{ readonly x: number; hasMoved: boolean; isUp: boolean } | null>(null)
  const isDragged = useRef(false)
  const [done, setDone] = useState(0)
  const committed = useRef(0)
  const finish = () => {
    isDragged.current = false
    setDone((count) => count + 1)
  }
  const letGo = () => {
    press.current = null
    if (isDragged.current) finish()
  }
  // Chromium fires `change` as the focus is taken away in the middle of a drag, which ends nothing.
  const letGoUnlessHeld = () => {
    if (press.current?.isUp !== false) letGo()
  }
  // Committed once the page has answered the move, so with the time it holds: never one it rounded, refused or has
  // replaced since, as with a new video. Locked part-way through a drag, an input may never say it was let go. In the
  // same turn as the key or the release, so what the page says of the change is never behind the next key.
  useLayoutEffect(() => {
    if (isLocked) press.current = null
    if (committed.current === done && !(isLocked && isDragged.current)) return
    committed.current = done
    isDragged.current = false
    onCommit(which, seconds)
  })
  return (
    <>
      <label className={`trim-range-label trim-range-label--${which}`} htmlFor={id}>
        {label}
      </label>
      <input
        // The browser's own `change` comes as a drag is let go, after the pointer is up, but not always: see
        // `onPointerDown`. React's `onChange` is its `input`, at every move.
        ref={(input) => {
          input?.addEventListener('change', letGoUnlessHeld)
          return () => input?.removeEventListener('change', letGoUnlessHeld)
        }}
        id={id}
        className={`trim-range-handle trim-range-handle--${which}`}
        type="range"
        autoComplete="off"
        min={0}
        max={durationSeconds}
        step="any"
        value={seconds}
        disabled={isLocked}
        aria-valuetext={says(seconds)}
        aria-describedby={description}
        onChange={(event) => {
          // A press alone moves nothing, though Chromium brings the handle to a finger and Firefox to a mouse; nor does a
          // pointer that is up, when Firefox takes the handle to it once more, over a time the page may have replaced.
          if (press.current !== null && (!press.current.hasMoved || press.current.isUp)) return
          isDragged.current = true
          onMove(which, trimRest(event.target.valueAsNumber, reach))
        }}
        onKeyDown={(event) => {
          const target = trimKeyTarget(event.key, seconds, reach, durationSeconds, steps)
          if (target === null) return
          event.preventDefault()
          isDragged.current = false
          onMove(which, target)
          finish()
        }}
        // A drag ends where its pointer comes up, anywhere on the page. No `change` may follow: Chromium spent it as the
        // focus went, and WebKit fires none for a time the page set, such as the end of a handle's reach. So the drag is
        // let go in the next turn, if `change` has not done so. A browser that takes a finger's drag over, to scroll the
        // page, cancels it; and a pointer let go over a menu is seen by its next move, with no button down.
        onPointerDown={({ pointerId, clientX }) => {
          const held = { x: clientX, hasMoved: false, isUp: false }
          press.current = held
          const over = new AbortController()
          const up = (event: PointerEvent) => {
            if (event.pointerId !== pointerId) return
            over.abort()
            held.isUp = true
            setTimeout(() => {
              if (press.current === held) letGo()
            })
          }
          window.addEventListener('pointerup', up, { capture: true, signal: over.signal })
        }}
        onPointerMove={(event) => {
          if (event.buttons === 0) letGo()
          else if (press.current !== null && event.clientX !== press.current.x) press.current.hasMoved = true
        }}
        onPointerCancel={letGo}
        onBlur={letGoUnlessHeld}
      />
    </>
  )
}

/** The range: each handle in its own lane, the bar between them with the part kept filled, and its words beneath. */
export function TrimRange({
  id,
  startLabel,
  endLabel,
  durationSeconds,
  startSeconds,
  endSeconds,
  shortestKeepSeconds,
  steps,
  says,
  onMove,
  onCommit,
  help,
  locked,
  describedBy,
}: TrimRangeProps) {
  const isLocked = locked !== undefined
  const words = locked ?? help ?? ''
  const wordsId = `${id}-helper-text`
  const description = [words === '' ? '' : wordsId, describedBy ?? ''].filter((each) => each !== '').join(' ') || undefined
  const share = (seconds: number) => (durationSeconds > 0 ? Math.min(1, Math.max(0, seconds / durationSeconds)) : 0)
  const places: CSSProperties & Record<`--${string}`, number> = { '--trim-range-start': share(startSeconds), '--trim-range-end': share(endSeconds) }
  const kept = { startSeconds, endSeconds }
  const both = { durationSeconds, steps, says, onMove, onCommit, isLocked, description }
  return (
    <div className={isLocked ? 'trim-range trim-range--locked' : 'trim-range'}>
      <Handle {...both} id={`${id}-start`} which="start" label={startLabel} seconds={startSeconds} reach={trimReach('start', kept, durationSeconds, shortestKeepSeconds)} />
      <div className="trim-range-bar" style={places} aria-hidden="true">
        <div className="trim-range-kept" />
      </div>
      <Handle {...both} id={`${id}-end`} which="end" label={endLabel} seconds={endSeconds} reach={trimReach('end', kept, durationSeconds, shortestKeepSeconds)} />
      {words !== '' && (
        <p className="trim-range-help" id={wordsId}>
          {words}
        </p>
      )}
    </div>
  )
}
