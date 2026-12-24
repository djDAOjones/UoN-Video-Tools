/**
 * Two-line field's section of the proof page (UVT-40): help shown beside its
 * problem, and the field locked; the field as it was built is on the first
 * page. One is put right as it is typed in. Nothing typed is kept.
 */

import { Heading } from '@carbon/react'
import { useState } from 'react'

import { Step } from '../../ui/step'
import { TextField } from '../../ui/text-field'

/** The most the title may hold. */
const TITLE_MAX_CHARACTERS = 20

/** The words two of the fields share. */
const NOTE = 'text-field-note'

/** The section. */
export function TextFieldProof() {
  const [speaker, setSpeaker] = useState('')
  const [place, setPlace] = useState('Nottingham')
  const [title, setTitle] = useState('A title well past its twenty characters')
  return (
    <>
      <Heading className="gallery-heading">Fields on a step</Heading>
      <Step number={1} id="field-step" title="Type the words">
        <p className="help" id={NOTE}>
          Nothing typed here is kept.
        </p>
        <TextField id="field-empty" label="Speaker" keepsHelp help={speaker === '' ? '' : 'Check the spelling.'} value={speaker} onType={setSpeaker} />
        <TextField id="field-helped" label="Place" keepsHelp help="Where it was filmed." value={place} onType={setPlace} describedBy={NOTE} />
        <TextField
          id="field-both"
          label="Title"
          keepsHelp
          help="It stands at the top of the video."
          value={title}
          onType={setTitle}
          describedBy={NOTE}
          {...(title.length > TITLE_MAX_CHARACTERS && { problem: `This title is too long. Shorten it to ${TITLE_MAX_CHARACTERS} characters.` })}
        />
        <TextField
          id="field-locked"
          label="File name"
          help="Letters and numbers."
          locked="Locked while the video is made."
          value="week-1"
          onType={() => undefined}
        />
        <TextField
          id="field-locked-both"
          label="Folder"
          keepsHelp
          help="Where the video is saved."
          locked="Locked while IntroductionToEnvironmentalScienceWeekOneMasterRecording.mp4 is read."
          value="Videos"
          onType={() => undefined}
        />
      </Step>
    </>
  )
}
