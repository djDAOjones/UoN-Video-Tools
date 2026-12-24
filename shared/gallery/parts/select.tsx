/**
 * Select's section of the proof page (UVT-40): the part in each state it has,
 * one of them put right by another choice, and two described by lines elsewhere
 * on the page as well as their own words.
 */

import { Heading } from '@carbon/react'
import { useState } from 'react'

import { Select } from '../../ui/select'
import { Step } from '../../ui/step'

const ENDINGS = [
  { id: 'cut', name: 'Cut' },
  { id: 'fade', name: 'Fade' },
  { id: 'slide', name: 'Slide' },
] as const

const LANGUAGES = [
  { id: 'en-GB', name: 'English' },
  { id: 'zh-Hans', name: '中文', lang: 'zh-Hans' },
] as const

/** One of them longer than a phone's line, so the words chosen are seen whole there. */
const ONSETS = [
  { id: 'existing', name: 'The last second of the video you chose' },
  { id: 'freeze', name: 'A held last frame' },
] as const

/** The two lines that describe a select from elsewhere. */
const RULE = 'select-rule'
const RESULT = 'select-result'

/** The section. */
export function SelectProof() {
  const [ending, setEnding] = useState<(typeof ENDINGS)[number]['id'] | null>(null)
  const [language, setLanguage] = useState<(typeof LANGUAGES)[number]['id']>('en-GB')
  const [opening, setOpening] = useState<(typeof ENDINGS)[number]['id']>('slide')
  return (
    <>
      <Heading className="gallery-heading">Lists on a step</Heading>
      <Step number={1} id="select-step" title="Choose how it looks">
        <p className="help" id={RULE}>
          The opening and the ending may differ.
        </p>
        <Select id="select-empty" label="Ending" options={ENDINGS} chosen={ending} unchosen="Choose an ending" onChoose={setEnding} describedBy={`${RULE} ${RESULT}`} />
        <Select
          id="select-helped"
          label="Language"
          help="The language the words are shown in."
          options={LANGUAGES}
          chosen={language}
          onChoose={setLanguage}
        />
        <Select
          id="select-refused"
          label="Opening"
          help="How the video begins."
          options={ENDINGS}
          chosen={opening}
          onChoose={setOpening}
          {...(opening === 'slide' && { problem: 'Slide needs a picture. Choose another opening, or add a picture first.' })}
        />
        <Select
          id="select-locked"
          label="Plays over"
          help="Where the ending is drawn."
          locked="Locked while the video is made."
          options={ONSETS}
          chosen="existing"
          onChoose={() => undefined}
          describedBy={RESULT}
        />
        <p className="help" id={RESULT}>
          The video lasts ten seconds.
        </p>
      </Step>
    </>
  )
}
