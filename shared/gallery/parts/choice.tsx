/**
 * What UVT-38 added to the kit's choice, on the proof page: a line under each option, a swatch beside each, and the
 * two locked, one with a reason of its own and one with a reason that stands elsewhere. A plain choice is on the first
 * page, in its form.
 */

import { Heading } from '@carbon/react'
import { useState } from 'react'

import { Choice } from '../../ui/choice'
import { Step } from '../../ui/step'

const SIZES = [
  { id: 'best', name: 'High quality, to publish', detail: 'For a video site.' },
  { id: 'smaller', name: 'Smaller file, to send', detail: 'For email, messages and work handed in where there is a limit on size.' },
] as const

const COLOURS = [
  { id: 'blue', name: 'Blue', swatch: 'navy' },
  { id: 'white', name: 'White', swatch: 'white' },
] as const

/** The reason the last choice shares with the page. */
const REASON = 'example-reason'

/** Nothing: a locked choice is never pressed. */
const nothing = () => undefined

/** The section. */
export function ChoiceProof() {
  const [size, setSize] = useState<(typeof SIZES)[number]['id']>('best')
  const [colour, setColour] = useState<(typeof COLOURS)[number]['id']>('blue')
  return (
    <>
      <Heading className="gallery-heading">Options with more than a name</Heading>
      <Step number={1} id="step-open" title="Open choices">
        <Choice className="example-size" label="File size" options={SIZES} chosen={size} onChoose={setSize} />
        <Choice className="example-colour" label="Colour" options={COLOURS} chosen={colour} onChoose={setColour} />
      </Step>
      <Step number={2} id="step-locked" title="Locked choices">
        <Choice className="example-locked-colour" label="Colour of the ending" options={COLOURS} chosen="blue" onChoose={nothing} isLocked help="Not used, since there is no ending." />
        <p id={REASON}>The video is being made. Its size cannot change now.</p>
        <Choice className="example-locked-size" label="Size being made" options={SIZES} chosen="smaller" onChoose={nothing} isLocked describedBy={REASON} />
      </Step>
    </>
  )
}
