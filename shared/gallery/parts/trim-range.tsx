/**
 * Trim range's section of the proof page (UVT-44): one a person can use as a
 * tool draws it, its times typed and its whole length kept again without a
 * drag, beside what it last told the page; then each other state it has.
 */

import { Button, Heading } from '@carbon/react'
import { useEffect, useState } from 'react'

import { FieldGroup } from '../../ui/field-group'
import { Step } from '../../ui/step'
import { TextField } from '../../ui/text-field'
import { TrimRange } from '../../ui/trim-range'
import { formatTrimTime, trimFieldValue, type TrimEnd, type TrimFieldProblem, type TrimTyping } from '../../ui/trim-range-times'

const STEPS = { keyStepSeconds: 1, pageStepSeconds: 10, pageStepFraction: 0.01 } as const
const SHORTEST_KEEP_SECONDS = 3
const TYPING: TrimTyping = { fold: 'NFKC', decimalPoint: '.', fullStops: ['。', '｡'], hasHours: true }
const FORM = 'Minutes and seconds, like 1:05.5, or seconds, like 65.5.'

/** A length no tenth of a second holds, so a handle at its end shows whether it keeps an exact time. */
const VIDEO_SECONDS = 130.46
/** An hour, on which the handles at their nearest stand less than a pixel apart. */
const LONG_SECONDS = 3600

/** Why a range is locked. */
const LOCKED = 'Locked while the video is made.'

/** The line that describes both handles from elsewhere. */
const RESULT = 'trim-result'

const written = (seconds: number) => formatTrimTime(seconds, TYPING)

/** A time in words, or the end of the video it stands at. */
const saysIn = (durationSeconds: number) => (seconds: number) => {
  if (seconds <= 0) return 'the beginning'
  if (seconds >= durationSeconds) return 'the end'
  const tenths = Math.round(seconds * 10)
  const minutes = Math.floor(tenths / 600)
  return `${minutes > 0 ? `${minutes} min ` : ''}${(tenths % 600) / 10} sec`
}

const problemWords = (problem: TrimFieldProblem) =>
  problem.kind === 'not-a-time' ? `That is not a time. ${FORM}` : `The video is ${written(problem.durationSeconds)} long. Type an earlier time.`

/** Words for each end's field, null where it has none. */
const NOTHING: Readonly<Record<TrimEnd, string | null>> = { start: null, end: null }

/**
 * The kept part as a tool holds it, with what the range last told it, its time exact. The event `gallery-lock` locks it,
 * as a job begun part-way through a drag does; after `gallery-round` it holds whole seconds alone, and takes the focus
 * away as it is told of a move, as a tool that answers one its own way may.
 */
function Live() {
  const [kept, setKept] = useState({ start: 12.3, end: 40 })
  const [typed, setTyped] = useState(NOTHING)
  const [refused, setRefused] = useState(NOTHING)
  const [previewed, setPreviewed] = useState<number | null>(null)
  const [changes, setChanges] = useState({ count: 0, last: 'none' })
  const [isLocked, setIsLocked] = useState(false)
  const [isRounding, setIsRounding] = useState(false)
  useEffect(() => {
    const lock = () => setIsLocked(true)
    const round = () => setIsRounding(true)
    window.addEventListener('gallery-lock', lock)
    window.addEventListener('gallery-round', round)
    return () => {
      window.removeEventListener('gallery-lock', lock)
      window.removeEventListener('gallery-round', round)
    }
  }, [])
  const drop = (which: TrimEnd) => {
    setTyped((all) => ({ ...all, [which]: null }))
    setRefused((all) => ({ ...all, [which]: null }))
  }
  const take = (which: TrimEnd) => {
    const text = typed[which]
    if (text === null) return
    const read = trimFieldValue(text, which, VIDEO_SECONDS, TYPING)
    if ('problem' in read) {
      setRefused((all) => ({ ...all, [which]: problemWords(read.problem) }))
      return
    }
    setKept((now) => ({ ...now, [which]: read.seconds }))
    drop(which)
  }
  const field = (which: TrimEnd, label: string) => {
    const problem = refused[which]
    return (
      <TextField
        id={`trim-${which}-time`}
        label={label}
        help={FORM}
        value={typed[which] ?? written(kept[which])}
        onType={(text) => setTyped((all) => ({ ...all, [which]: text }))}
        onLeave={() => take(which)}
        {...(problem !== null && { problem })}
      />
    )
  }
  return (
    <>
      <TrimRange
        id="trim-live"
        startLabel="Start"
        endLabel="End"
        durationSeconds={VIDEO_SECONDS}
        startSeconds={kept.start}
        endSeconds={kept.end}
        shortestKeepSeconds={SHORTEST_KEEP_SECONDS}
        steps={STEPS}
        says={saysIn(VIDEO_SECONDS)}
        onMove={(which, seconds) => {
          setKept((now) => ({ ...now, [which]: isRounding ? Math.round(seconds) : seconds }))
          setPreviewed(seconds)
          drop(which)
          if (isRounding) document.getElementById('trim-end-time')?.focus({ preventScroll: true })
        }}
        onCommit={(which, seconds) => setChanges(({ count }) => ({ count: count + 1, last: `${which} at ${seconds}` }))}
        help="Move a handle, or type a time below."
        describedBy={RESULT}
        {...(isLocked && { locked: LOCKED })}
      />
      {field('start', 'Start time')}
      {field('end', 'End time')}
      <Button
        kind="tertiary"
        onClick={() => {
          setKept({ start: 0, end: VIDEO_SECONDS })
          drop('start')
          drop('end')
        }}
      >
        Use the whole video
      </Button>
      <p className="help" id={RESULT}>
        Keeping {written(kept.start)} to {written(kept.end)} of {written(VIDEO_SECONDS)}.
      </p>
      <p className="help" id="trim-told">
        Preview: {previewed === null ? 'not moved' : written(previewed)}. Changes made: {changes.count}. The last: {changes.last}.
      </p>
    </>
  )
}

/** One range at rest in a state it has, moved only by itself. */
function Held({ id, durationSeconds, start, end, locked }: { readonly id: string; readonly durationSeconds: number; readonly start: number; readonly end: number; readonly locked?: string }) {
  const [kept, setKept] = useState({ start, end })
  return (
    <TrimRange
      id={id}
      startLabel="Start"
      endLabel="End"
      durationSeconds={durationSeconds}
      startSeconds={kept.start}
      endSeconds={kept.end}
      shortestKeepSeconds={SHORTEST_KEEP_SECONDS}
      steps={STEPS}
      says={saysIn(durationSeconds)}
      onMove={(which, seconds) => setKept((now) => ({ ...now, [which]: seconds }))}
      onCommit={() => undefined}
      {...(locked !== undefined && { locked })}
    />
  )
}

/** The section. */
export function TrimRangeProof() {
  return (
    <>
      <Heading className="gallery-heading">Trimming on a step</Heading>
      <Step number={1} id="trim-step" title="Choose the part to keep">
        <Live />
      </Step>
      <Step number={2} id="trim-states" title="Each state at rest">
        <FieldGroup legend="The whole length">
          <Held id="trim-whole" durationSeconds={VIDEO_SECONDS} start={0} end={VIDEO_SECONDS} />
        </FieldGroup>
        <FieldGroup legend="Both handles at one end">
          <Held id="trim-met" durationSeconds={LONG_SECONDS} start={LONG_SECONDS - SHORTEST_KEEP_SECONDS} end={LONG_SECONDS} />
        </FieldGroup>
        <FieldGroup legend="Locked">
          <Held id="trim-locked" durationSeconds={VIDEO_SECONDS} start={30} end={90} locked={LOCKED} />
        </FieldGroup>
      </Step>
    </>
  )
}
