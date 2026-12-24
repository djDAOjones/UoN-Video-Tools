/**
 * The help tip's section of the proof page (UVT-41): one beside words, its
 * text holding a link, over a button that says it was pressed, since what is
 * beneath a tip moves as it closes; and one beside a field, on a step.
 * Nothing typed is kept.
 */

import { Button, Heading } from '@carbon/react'
import { useState } from 'react'

import { HelpTip } from '../../ui/help-tip'
import { StatusLine } from '../../ui/status-line'
import { Step } from '../../ui/step'
import { TextField } from '../../ui/text-field'

/** The section. */
export function HelpTipProof() {
  const [title, setTitle] = useState('')
  const [saves, setSaves] = useState(0)
  return (
    <>
      <Heading className="gallery-heading">Beside words</Heading>
      <HelpTip id="example-format" label="About the format" beside={<p>Saves the example in a format that plays on every computer.</p>}>
        <p>The example is one file, which holds its picture and its sound.</p>
        <p>
          If a computer cannot open it, see <a href="https://example.org/format">the page about opening the example on an older computer</a>, which has other ways.
        </p>
      </HelpTip>
      <p style={{ marginBlockStart: 'var(--spacing-05)' }}>
        <Button onClick={() => setSaves(saves + 1)}>Save the example</Button>
      </p>
      <StatusLine className="gallery-status" says={saves === 0 ? '' : `Saved: ${saves}.`} />
      <Heading className="gallery-heading">Beside a field</Heading>
      <Step number={1} id="example-step" title="Name the example">
        <HelpTip id="example-title-tip" label="About the title" beside={<TextField id="example-title" label="Title" value={title} onType={setTitle} />}>
          <p>The title is drawn over the first picture, and is read out where the example is listed.</p>
        </HelpTip>
      </Step>
    </>
  )
}
