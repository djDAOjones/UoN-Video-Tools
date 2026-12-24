/**
 * A numbered step: a panel, every one in view, its number part of the
 * heading's own text, so it is read out with the words rather than drawn and
 * not heard. Its styles are `step` in `styles/page.scss`.
 *
 * From Name Graphics' `src/ui/step.tsx` at `62ee1d10` (UVT-25), itself in the
 * Finisher's step pattern.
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

/** The step: a region named by its numbered heading, the page's next level down. */
export function Step({ number, id, title, children }: StepProps) {
  return (
    <Section className="step" aria-labelledby={id}>
      <Heading id={id} className="step-title">
        <span className="step-number">{number}.</span> {title}
      </Heading>
      {children}
    </Section>
  )
}
