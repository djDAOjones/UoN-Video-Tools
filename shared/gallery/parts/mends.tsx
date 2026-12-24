/**
 * The rules stage 5 of UVT-25 added to the page's styles for what the kit did not draw yet, each in its own place: a
 * locked control; the secondary and the danger button; a notice and a question on a step; a heading and a list in a
 * notice; and a Chinese passage on an English page. Then what UVT-48 mended: the question's answers and the hidden
 * status line in a narrow window at a large text size, and a control right under a group's name. Its buttons do
 * nothing: how each is drawn is what is proved.
 */

import { Button, Heading, Section, TextInput } from '@carbon/react'

import { FieldGroup } from '../../ui/field-group'
import { Notice } from '../../ui/notice'
import { Question } from '../../ui/question'
import { StatusLine } from '../../ui/status-line'
import { Step } from '../../ui/step'

const KINDS = ['primary', 'secondary', 'tertiary', 'danger'] as const

/** What each kind of button says here. */
const LABELS = { primary: 'Make the example', secondary: 'Save a copy', tertiary: 'Look at it first', danger: 'Delete the example' }

/** Nothing: see above. */
const nothing = () => undefined

/** The section. */
export function MendsProof() {
  return (
    <div className="gallery-mends">
      <Heading className="gallery-heading">Buttons</Heading>
      <div className="gallery-row">
        {KINDS.map((kind) => (
          <Button key={kind} id={`live-${kind}`} kind={kind}>
            {LABELS[kind]}
          </Button>
        ))}
      </div>
      <Heading className="gallery-heading">Locked controls</Heading>
      <div className="gallery-row">
        {KINDS.map((kind) => (
          <Button key={kind} id={`locked-${kind}`} kind={kind} disabled>
            {LABELS[kind]}
          </Button>
        ))}
      </div>
      <TextInput
        id="locked-field"
        className="text-field"
        labelText="Title"
        helperText="Locked while the example is made."
        defaultValue="Week 1"
        disabled
      />
      <Heading className="gallery-heading">On a step</Heading>
      <Step number={1} id="mends-step" title="Make the example">
        <Notice kind="warning" title="Two things to check first.">
          <p>The example is made without them.</p>
          <Section>
            <Heading>What is missing</Heading>
            <ul>
              <li>A title, which stands at the top.</li>
              <li>An ending, which may be left out.</li>
            </ul>
          </Section>
        </Notice>
        <Question title="Keep the example you made?" keepLabel="Keep it" discardLabel="Discard it" onKeep={nothing} onDiscard={nothing}>
          Starting again lets go of it.
        </Question>
        <FieldGroup legend="Ending">
          <Button id="under-a-name" kind="tertiary" onClick={nothing}>
            Choose a page
          </Button>
        </FieldGroup>
        <StatusLine className="visually-hidden" says="The example is ready, and it has not been saved." />
      </Step>
      <Heading className="gallery-heading">A passage in Chinese</Heading>
      <p id="chinese" lang="zh-Hans">
        本页面的其余部分为英文。
      </p>
    </div>
  )
}
