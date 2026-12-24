/**
 * Text area's section of the proof page (UVT-40): the part in each state it
 * has, one of them put right as it is typed in, and one described by words
 * elsewhere on the page as well as its own. Nothing typed is kept.
 */

import { Heading } from '@carbon/react'
import { useState } from 'react'

import { Step } from '../../ui/step'
import { TextArea } from '../../ui/text-area'

/** The most the summary may hold. */
const SUMMARY_MAX_CHARACTERS = 40

/** The words two of the fields share. */
const NOTE = 'text-area-note'

/** The section. */
export function TextAreaProof() {
  const [notes, setNotes] = useState('')
  const [subtitle, setSubtitle] = useState('Week 1\nHow the course works')
  const [summary, setSummary] = useState('A summary that runs on well past the forty characters it may have')
  return (
    <>
      <Heading className="gallery-heading">Fields on a step</Heading>
      <Step number={1} id="area-step" title="Type the words">
        <p className="help" id={NOTE}>
          Nothing typed here is kept.
        </p>
        <TextArea id="area-empty" label="Notes" rows={1} value={notes} onType={setNotes} describedBy={NOTE} />
        <TextArea
          id="area-helped"
          label="Subtitle"
          rows={3}
          help="Press Enter to start a new line."
          value={subtitle}
          onType={setSubtitle}
          describedBy={NOTE}
        />
        <TextArea
          id="area-refused"
          label="Summary"
          rows={2}
          help={`Up to ${SUMMARY_MAX_CHARACTERS} characters.`}
          value={summary}
          onType={setSummary}
          {...(summary.length > SUMMARY_MAX_CHARACTERS && { problem: `This summary is too long. Shorten it to ${SUMMARY_MAX_CHARACTERS} characters.` })}
        />
        <TextArea
          id="area-locked"
          label="Credits"
          rows={2}
          help="One name on each line."
          locked="Locked while the video is made."
          value={'Ada Example\nBen Example'}
          onType={() => undefined}
        />
      </Step>
    </>
  )
}
