/**
 * A problem report over the page: every detail that would go with it, and two
 * ways to send it, the person's own email app or a copy. The page sends
 * nothing and cannot know whether the person did, so no words of a tool's may
 * say "sent". Its styles are `styles/parts/report-dialog.scss`, with those of
 * `dialog`, `text-area` and `disclosure` beside it and `notice` in
 * `styles/page.scss`; its text and link are `core/problem-report.ts`.
 *
 * After the Finisher's problem report (`finisher/index.html` and `src/main.ts`
 * at `ca50fd31`; UVT-42). What a press did is said before the buttons, not
 * after them, so it is beside the button pressed however short the window; and
 * an empty message is answered by a summary that links to the field.
 */

import { Button, Heading, Section } from '@carbon/react'
import { useEffect, useId, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { flushSync } from 'react-dom'

import { errorKind } from '../core/error-kind'
import { reportMailto, reportText } from '../core/problem-report'
import { Dialog } from './dialog'
import { Disclosure } from './disclosure'
import { TextArea } from './text-area'

/** What the report says, whichever ways of sending it there are. */
export interface ReportWords {
  readonly title: string
  /** Where the report goes, and that the person sees it first. */
  readonly intro: string
  /** Over the details, kept closed until they are asked for. */
  readonly whatSent: string
  /** What the details are, and what they never hold. */
  readonly whatSentDetail: string
  readonly copy: string
  /** Said once it is copied: where to paste it. */
  readonly copied: string
  /** Said when the browser refuses: how to copy it by hand. */
  readonly couldNotCopy: string
  readonly close: string
}

/** The message field's words. */
export interface ReportMessageWords {
  readonly label: string
  /** Over the summary of what is to be put right. */
  readonly fixFirst: string
  /** In the summary and beside the field, when there is no message. */
  readonly writeFirst: string
}

/** Where an email goes, and its words. */
export interface ReportEmailSettings {
  /** One plain address. */
  readonly address: string
  readonly subject: string
  /** The longest link made: an email app cuts a longer one, and the message with it. */
  readonly maxCharacters: number
  readonly open: string
  /** Said once the app was asked to open: that it should have, and what to do if it did not. */
  readonly opened: string
  /** The same, where some details had no room. */
  readonly openedShort: string
  /** Said when the message alone has no room, or without one no detail has, and no app was asked: to copy it. */
  readonly tooLong: string
  /** Over the details an email has no room for. */
  readonly onlyInCopy: string
  /** Follows the link. For a tool that must first lift its own "Leave site?"; the browser is left to it where none is given. */
  readonly follow?: (url: string) => void
}

/** What a tool gives the report. */
export interface ReportDialogProps {
  readonly isOpen: boolean
  /** The control that opened it, to have focus back. */
  readonly opener: RefObject<HTMLElement | null>
  readonly onClose: () => void
  readonly words: ReportWords
  /** Null for no field: the report is then its details alone. */
  readonly message: ReportMessageWords | null
  /** Null for no address: the report is then offered as a copy alone. */
  readonly email: ReportEmailSettings | null
  /** Gathers the details, a line each, once at each opening. */
  readonly gather: () => readonly string[]
  /** Those of the details that only head the ones under them. */
  readonly headings: readonly string[]
  /** The language the details are written in, whatever the page's. */
  readonly detailsLanguage: string
  /** Told of a refused copy, whether or not the report is still open, by its error's kind alone. */
  readonly onCopyFailed?: (kind: string) => void
}

/** What the last press came to. */
type Outcome = 'opened' | 'openedShort' | 'tooLong' | 'copied' | 'couldNotCopy'

/** The browser's own way to an email app. */
const followLink = (url: string) => {
  const link = document.createElement('a')
  link.href = url
  link.click()
}

/**
 * Brings what was just said wholly into view in its dialog, by the least
 * scroll: in a short window they may stand above the part in view. The control the keys are on wins where the two do
 * not fit (2.4.12).
 */
const reveal = (said: HTMLElement) => {
  const dialog = said.closest('dialog')
  if (dialog === null) return
  const top = dialog.getBoundingClientRect().top + dialog.clientTop
  const bottom = top + dialog.clientHeight
  /** The scroll nearest `by` that has `element` in view, and `room` round it. */
  const within = (by: number, element: Element, room: number) => {
    const box = element.getBoundingClientRect()
    return Math.min(box.top - room - top, Math.max(box.bottom + room - bottom, by))
  }
  let by = within(0, said, 0)
  const on = dialog.querySelector(':focus-visible')
  if (on !== null) {
    // Its own scroll margin, or as much of that as fits, as the dialog brings a control into view.
    const spare = (dialog.clientHeight - on.getBoundingClientRect().height) / 2
    by = within(by, on, Math.max(0, Math.min(spare, parseFloat(getComputedStyle(on).scrollMarginBlockStart) || 0)))
  }
  if (by !== 0) dialog.scrollTop += by
}

/** The report, closed or open as the tool says. A message not yet sent is kept while it is closed. */
export function ReportDialog(props: ReportDialogProps) {
  const [typed, setTyped] = useState('')
  // Drawn anew at each opening, so nothing said or gathered in the last is left in it, and a clipboard that answers
  // once it has closed has nowhere to say so.
  return props.isOpen && <OpenReport {...props} typed={typed} onType={setTyped} />
}

/** One opening of the report. */
function OpenReport({
  isOpen,
  opener,
  onClose,
  words,
  message,
  email,
  gather,
  headings,
  detailsLanguage,
  onCopyFailed,
  typed,
  onType,
}: ReportDialogProps & { readonly typed: string; readonly onType: (typed: string) => void }) {
  const id = useId()
  // A copy of the lines, so a list the tool goes on adding to does not change what was shown.
  const [details] = useState(() => [...gather()])
  const [outcome, setOutcome] = useState<Outcome | null>(null)
  /** How many presses found no message, since each gives the summary focus again; none once there is one. */
  const [refusals, setRefusals] = useState(0)
  /** Counts the edits, so a copy of words since changed is not said to be of these. */
  const edits = useRef(0)
  const summary = useRef<HTMLElement>(null)
  const isRefused = refusals > 0
  useEffect(() => {
    if (refusals > 0) summary.current?.focus()
  }, [refusals])
  // Whether the person has done anything since they pressed a button here. A clipboard can answer late, and what it says
  // must not then move the page under a press, or away from the control they have gone on to: it is read out alone.
  const hasGoneOn = useRef(false)
  useEffect(() => {
    const goOn = () => {
      hasGoneOn.current = true
    }
    const doings = ['pointerdown', 'keydown', 'wheel'] as const
    for (const doing of doings) document.addEventListener(doing, goOn, { capture: true, passive: true })
    return () => {
      for (const doing of doings) document.removeEventListener(doing, goOn, { capture: true })
    }
  }, [])
  const line = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    if (outcome !== null && line.current !== null && !hasGoneOn.current) reveal(line.current)
  }, [outcome])

  const written = message === null ? '' : typed
  const mail = email && reportMailto({ address: email.address, subject: email.subject, message: written, details, headings, maxCharacters: email.maxCharacters })
  const kept = mail === null ? details.length : mail.keptDetails

  /** Says what a press came to, from an empty line, so the same words twice are read out twice; each at once, so two that end together are both said. */
  const say = (what: Outcome) => {
    flushSync(() => setOutcome(null))
    flushSync(() => setOutcome(what))
  }

  /** Begins a press: whether there is what the tool asks for; where there is no message, says so in the summary and at the field. */
  const isReady = (): boolean => {
    hasGoneOn.current = false
    if (message === null || typed.trim() !== '') return true
    setOutcome(null)
    setRefusals((count) => count + 1)
    return false
  }

  const send = () => {
    if (email === null || mail === null || !isReady()) return
    // No link holds the message; or, where there is none, not one detail fits, and the email would be empty.
    if (mail.url === null || (message === null && kept === 0)) {
      say('tooLong')
      return
    }
    ;(email.follow ?? followLink)(mail.url)
    say(kept < details.length ? 'openedShort' : 'opened')
  }

  // Each of two copies says how it ended, in the order they end (the Finisher's VH-235).
  const copy = async () => {
    if (!isReady()) return
    const mine = edits.current
    let ended: Outcome = 'copied'
    try {
      await navigator.clipboard.writeText(reportText(written, details))
    } catch (cause) {
      ended = 'couldNotCopy'
      onCopyFailed?.(errorKind(cause))
    }
    if (edits.current === mine) say(ended)
  }

  const said: Readonly<Partial<Record<Outcome, string>>> = {
    copied: words.copied,
    couldNotCopy: words.couldNotCopy,
    ...(email && { opened: email.opened, openedShort: email.openedShort, tooLong: email.tooLong }),
  }
  return (
    <Dialog
      isOpen={isOpen}
      title={words.title}
      closeLabel={words.close}
      opener={opener}
      onClose={onClose}
      actions={
        <>
          {email !== null && <Button onClick={send}>{email.open}</Button>}
          <Button kind={email === null ? 'primary' : 'tertiary'} onClick={() => void copy()}>
            {words.copy}
          </Button>
        </>
      }
    >
      <p>{words.intro}</p>
      {message !== null && isRefused && (
        <Section ref={summary} className="notification report-problem" data-kind="error" aria-labelledby={`${id}-problem`} tabIndex={-1}>
          <Heading id={`${id}-problem`}>{message.fixFirst}</Heading>
          <ul>
            <li>
              <a
                href={`#${id}-message`}
                onClick={(event) => {
                  // The field takes focus itself, in every engine, and the page's address stays as it was.
                  event.preventDefault()
                  document.getElementById(`${id}-message`)?.focus()
                }}
              >
                {message.writeFirst}
              </a>
            </li>
          </ul>
        </Section>
      )}
      {message !== null && (
        <div className="report-message">
          <TextArea
            id={`${id}-message`}
            label={message.label}
            rows={6}
            value={typed}
            {...(isRefused && { problem: message.writeFirst })}
            onType={(next) => {
              edits.current += 1
              onType(next)
              setOutcome(null)
              if (next.trim() !== '') setRefusals(0)
            }}
          />
        </div>
      )}
      <Section as="div" className="report-details">
        <Disclosure title={words.whatSent}>
          <p>{words.whatSentDetail}</p>
          {kept > 0 && <pre lang={detailsLanguage}>{details.slice(0, kept).join('\n')}</pre>}
          {email !== null && kept < details.length && (
            <>
              <p>{email.onlyInCopy}</p>
              <pre lang={detailsLanguage}>{details.slice(kept).join('\n')}</pre>
            </>
          )}
        </Disclosure>
      </Section>
      {/* Room for the longest of what may be said, kept from the start: a line that grew would move the buttons under it,
          perhaps from under a press or out of view, whenever the clipboard answered. The line is a span as its room is, not the kit's `StatusLine`, a paragraph,
          to which a reader's own spacing gives a margin the room would not have. */}
      <div className="report-outcome">
        <span ref={line} className="report-status" role="status">
          {(outcome && said[outcome]) ?? ''}
        </span>
        {Object.entries(said).map(([each, itsWords]) => (
          <span key={each} className="report-room" aria-hidden="true">
            {itsWords}
          </span>
        ))}
      </div>
    </Dialog>
  )
}
