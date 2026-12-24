/**
 * Checkbox's section of the proof page (UVT-38): unticked, ticked, with help, with a label longer than a phone's line,
 * and locked both ways, one with a reason of its own and one with a reason that stands elsewhere.
 */

import { useState } from 'react'

import { Checkbox } from '../../ui/checkbox'
import { FieldGroup } from '../../ui/field-group'

/** The reason the last box shares with its group. */
const REASON = 'example-reason'

/** Nothing: a locked box is never pressed. */
const nothing = () => undefined

/** The section. */
export function CheckboxProof() {
  const [ticked, setTicked] = useState<readonly string[]>(['example-music'])
  /** What a live box is given: its id, whether it is ticked, and what a press does. */
  const live = (id: string) => ({
    id,
    isTicked: ticked.includes(id),
    onTick: (isTicked: boolean) => setTicked((before) => (isTicked ? [...before, id] : before.filter((other) => other !== id))),
  })
  return (
    <>
      <FieldGroup legend="Ending">
        <Checkbox {...live('example-add')} label="Add an ending" />
        <Checkbox {...live('example-music')} label="Play music under it" />
        <Checkbox {...live('example-tell')} label="Tell me when it is ready" help="A short sound, if this page is not in view." />
        <Checkbox {...live('example-long')} label="Close with the name of everyone who took part, in the order they first speak" />
      </FieldGroup>
      <FieldGroup legend="Locked" help="There is no picture to change." helpId={REASON}>
        <Checkbox id="example-kept" label="Internal use only" isTicked isLocked onTick={nothing} help="Always so for work handed in." />
        <Checkbox id="example-shared" label="Fade the picture out" isTicked={false} isLocked onTick={nothing} describedBy={REASON} />
      </FieldGroup>
    </>
  )
}
