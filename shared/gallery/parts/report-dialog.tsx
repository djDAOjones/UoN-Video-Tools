/**
 * Problem report's section of the proof page (UVT-42). Closed, the page has
 * the button that opens it; at `&open` it holds the open report and nothing
 * else, as the dialog's own section does. `&details-alone` draws it with no
 * message field, `&copy-alone` with no address, and `&no-room` with an email
 * that holds nothing. A `gallery-detail` event is an error come after the
 * details were gathered, added to the page's own list of them.
 */

import { Button } from '@carbon/react'
import { useEffect, useRef, useState } from 'react'

import { ReportDialog, type ReportEmailSettings, type ReportMessageWords, type ReportWords } from '../../ui/report-dialog'
import type { PartProps } from '../part'

const WORDS: ReportWords = {
  title: 'Report a problem',
  intro: 'Nothing goes until you send it yourself. You will see all of it first.',
  whatSent: 'What goes with it',
  whatSentDetail: 'These details help to find a problem. They never hold a word you typed in the example.',
  copy: 'Copy the report',
  copied: 'Copied. Paste it into an email to help@example.org.',
  couldNotCopy: 'It could not be copied. Open “What goes with it”, select the details, and copy them by hand.',
  close: 'Close',
}

const MESSAGE: ReportMessageWords = {
  label: 'Your message',
  fixFirst: 'There is one thing to put right',
  writeFirst: 'Write a message, then choose again.',
}

const EMAIL: ReportEmailSettings = {
  address: 'help@example.org',
  subject: 'A problem with the example',
  // Room for these details and a short message; a long one takes the place of some of them.
  maxCharacters: 540,
  open: 'Open your email app',
  opened: 'Your email app should have opened with the report in it. If it did not, copy the report instead.',
  openedShort: 'Your email app should have opened with the report in it, but for some details that had no room. A copy holds them all.',
  tooLong: 'Your message is too long for your email app. Copy the report, and paste it into an email to help@example.org.',
  onlyInCopy: 'There is no room for these in the email, so they go only in a copy:',
}

/** The same, of a report with no message. */
const NO_ROOM = 'These details are too long for your email app. Copy the report, and paste it into an email to help@example.org.'

const HEADING = 'What went wrong:'
const detailsOf = (gathering: number) => ['Tool: the example, 1.0', `Gathered: ${gathering}`, 'Browser: Chrome 140 on macOS', 'Page language: en-GB', 'Got as far as: the words', HEADING, 'Error (main): TypeError at example.js:12:34', 'Error (worker): RangeError at an unknown place']

/** The section. */
export function ReportDialogProof({ query }: PartProps) {
  const isAlone = query.has('open')
  const [isOpen, setIsOpen] = useState(isAlone)
  const [failed, setFailed] = useState('')
  const opener = useRef<HTMLButtonElement>(null)
  // Counted into the details themselves, so a report that gathers them more than once at an opening shows it.
  const gathered = useRef(0)
  const details = useRef<string[]>([])
  useEffect(() => {
    const add = () => void details.current.push('Error (main): Error at example.js:56:78')
    window.addEventListener('gallery-detail', add)
    return () => window.removeEventListener('gallery-detail', add)
  }, [])
  return (
    <div className="gallery-report" data-failed={failed}>
      {!isAlone && (
        <Button
          ref={opener}
          id="report-opener"
          onClick={() => setIsOpen(true)}
        >
          Report a problem
        </Button>
      )}
      <ReportDialog
        isOpen={isOpen}
        opener={opener}
        onClose={() => setIsOpen(false)}
        words={WORDS}
        message={query.has('details-alone') ? null : MESSAGE}
        email={query.has('copy-alone') ? null : { ...EMAIL, ...(query.has('no-room') && { maxCharacters: 80, tooLong: NO_ROOM }) }}
        gather={() => {
          gathered.current += 1
          details.current = detailsOf(gathered.current)
          return details.current
        }}
        headings={[HEADING]}
        detailsLanguage="en-GB"
        onCopyFailed={setFailed}
      />
    </div>
  )
}
