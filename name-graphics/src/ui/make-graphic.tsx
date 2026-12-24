/**
 * Making the graphic and saving it (VNG-6): one main button at a time, to make
 * it and then to save it; while it is being made, how far it has got and a way
 * to stop. One status line says the start, a few milestones and the outcome,
 * never every percent, and a box turns the milestones off (UI-STANDARDS.md,
 * System status; WCAG 2.2.4).
 */

import { Button, Checkbox, ProgressBar } from '@carbon/react'
import { useLayoutEffect, useRef, useState, type FocusEvent } from 'react'

import { ANNOUNCED_PERCENTS, BYTES_PER_MEGABYTE, SMALLEST_MEGABYTES_SHOWN } from '../config/output'
import type { GraphicForm } from '../core/name-graphic'
import { t } from '../i18n'
import { StatusLine } from './status-line'
import type { GraphicJobState } from './use-graphic-job'
import { useLanguage } from './use-language'

/** A percentage's hundred. */
const PERCENT = 100

/** Where the job stands, the size it is made at, and the page's two answers to a press. */
export interface MakeGraphicProps {
  readonly state: GraphicJobState
  readonly size: GraphicForm['size']
  readonly output: GraphicForm['output']
  readonly onMake: () => void
  readonly onCancel: () => void
}

/** The button, the progress, the finished file and the words about them. */
export function MakeGraphic({ state, size, output, onMake, onCancel }: MakeGraphicProps) {
  const shown = useLanguage()
  const { make: words, preview: previewWords } = t().graphic
  const [tellMe, setTellMe] = useState(true)
  const controls = useRef<HTMLDivElement>(null)

  // The button goes when the state changes, and focus with it where it had it: the one in its place takes it. A reader
  // who has left the button, for another control or for nothing by a press on the page, is not brought back to it.
  const before = useRef(state.status)
  const isHeld = useRef(false)
  useLayoutEffect(() => {
    if (before.current !== state.status && isHeld.current && document.activeElement === document.body)
      controls.current?.querySelector<HTMLElement>('a, button')?.focus()
    before.current = state.status
  }, [state.status])

  const hold = (): void => {
    isHeld.current = true
  }
  // Left for another window, the button still has the page's focus. Its own removal is not told here: React hears no
  // event while it changes the page.
  const release = (event: FocusEvent<HTMLElement>): void => {
    isHeld.current = document.activeElement === event.target
  }

  const percent = state.status === 'working' ? Math.floor(state.share * PERCENT) : 0
  const said = (): string => {
    // The advice fits what was chosen: a smaller size only where there is one, and only a video needs the encoder.
    const isLarge = size === 'uhd' && output === 'video'
    switch (state.status) {
      case 'idle':
        return ''
      case 'working': {
        const milestone = ANNOUNCED_PERCENTS.findLast((at) => at <= percent)
        if (milestone === undefined) return words.working
        return tellMe ? words.share({ percent: milestone }) : ''
      }
      case 'done': {
        const megabytes = Math.max(SMALLEST_MEGABYTES_SHOWN, state.bytes / BYTES_PER_MEGABYTE)
        return words.ready({
          file: state.fileName,
          megabytes: new Intl.NumberFormat(shown, { maximumFractionDigits: 1 }).format(megabytes),
        })
      }
      case 'cancelled':
        return words.cancelled
      case 'stopped':
        return words.stopped
      case 'outdated':
        return words.again
      case 'failed':
        if (state.why === 'no-logo') return previewWords.noLogo
        if (state.why === 'no-encoder') return isLarge ? words.noEncoderLarge : words.noEncoder
        return isLarge ? words.failedLarge : words.failed
    }
  }

  return (
    <div className="make">
      {state.status === 'working' && (
        <ProgressBar label={words.working} helperText={words.share({ percent })} max={PERCENT} value={percent} />
      )}
      <StatusLine className={state.status === 'working' ? 'visually-hidden' : 'make-status'} says={said()} />
      <div ref={controls} className="make-controls">
        {state.status === 'working' ? (
          <Button key="cancel" onFocus={hold} onBlur={release} kind="tertiary" onClick={onCancel}>
            {words.cancel}
          </Button>
        ) : state.status === 'done' ? (
          <Button key="save" onFocus={hold} onBlur={release} as="a" href={state.url} download={state.fileName}>
            {state.output === 'video' ? words.saveVideo : words.saveStill}
          </Button>
        ) : (
          <Button key="make" onFocus={hold} onBlur={release} onClick={onMake}>
            {words.start}
          </Button>
        )}
      </div>
      <Checkbox id="tell-progress" labelText={words.tellMe} checked={tellMe} onChange={(_, { checked }) => setTellMe(checked)} />
    </div>
  )
}
