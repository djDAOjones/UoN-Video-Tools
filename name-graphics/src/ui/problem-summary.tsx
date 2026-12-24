/**
 * Everything to put right before going on (VNG-6; the app opinion's forms
 * line): a named panel, given focus when a press was refused, each problem a
 * link that puts focus in the field it is about.
 */

import { Heading, Section } from '@carbon/react'
import { useId, type Ref } from 'react'

/** One problem in words, and the id of its field. */
interface SummaryProblem {
  readonly fieldId: string
  readonly words: string
}

/** What the summary shows. */
export interface ProblemSummaryProps {
  readonly title: string
  readonly problems: readonly SummaryProblem[]
  /** The panel, to give it focus. */
  readonly ref: Ref<HTMLElement>
}

/** The summary. */
export function ProblemSummary({ title, problems, ref }: ProblemSummaryProps) {
  const titleId = useId()
  return (
    <Section ref={ref} className="notification notification--problem" aria-labelledby={titleId} tabIndex={-1}>
      <Heading id={titleId} className="notification-title">
        {title}
      </Heading>
      <ul>
        {problems.map(({ fieldId, words }) => (
          <li key={fieldId}>
            <a
              href={`#${fieldId}`}
              onClick={(event) => {
                // The field takes focus itself, in every engine, and the page's address stays as it was.
                event.preventDefault()
                document.getElementById(fieldId)?.focus()
              }}
            >
              {words}
            </a>
          </li>
        ))}
      </ul>
    </Section>
  )
}
