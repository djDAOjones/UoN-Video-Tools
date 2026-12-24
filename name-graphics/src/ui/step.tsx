/**
 * A numbered step (VNG-5), in the Finisher's step pattern
 * (`finisher/index.html`, its VH-91): a panel, every one in view, its number
 * part of the heading's own text, so it is read out with the words rather
 * than drawn and not heard. Only the pattern is the Finisher's: its page is
 * plain HTML, so no code is shared.
 */

import { Heading, Section } from '@carbon/react'
import type { ReactNode } from 'react'

/** What a step shows. */
export interface StepProps {
  readonly number: number
  /** The step's id on the page: its heading's, by which the panel is named. */
  readonly id: string
  readonly title: string
  readonly children: ReactNode
}

/** A step: a region named by its numbered heading, the page's next level down. */
export function Step({ number, id, title, children }: StepProps) {
  return (
    <Section className="panel step" aria-labelledby={id}>
      <Heading id={id}>
        <span className="step-number">{number}.</span> {title}
      </Heading>
      {children}
    </Section>
  )
}
