/**
 * How far a job has got: the browser's own `<progress>` under its name, with
 * its detail in words beneath. It says nothing itself: a screen reader reads
 * the name, the detail and the share when it is taken to the bar, and the
 * tool's own `StatusLine` alone announces how the job goes. Its styles are
 * `styles/parts/progress-bar.scss`.
 *
 * Not Carbon's progress bar: given help, it keeps a hidden live region that
 * says "Loading" and "Done" in English on a page in any language, with no way
 * to change them, and its label is cut with an ellipsis. From the Finisher's, in its
 * `index.html` and `src/styles/app.css` at `af2e6f9e` (UVT-39).
 */

import { useId } from 'react'

/** What the bar shows. */
export interface ProgressBarProps {
  /** What is being done, shown above the bar, whose name it is. */
  readonly label: string
  /** How much of it is done, out of `max`; null while that is not known. */
  readonly value: number | null
  /** What `value` is when all of it is done. */
  readonly max: number
  /** How far it has got, or what to do meanwhile, shown beneath the bar and read as its description. */
  readonly help?: string
}

/** The bar. */
export function ProgressBar({ label, value, max, help = '' }: ProgressBarProps) {
  const id = useId()
  const [labelId, helpId] = [`${id}-label`, `${id}-help`]
  return (
    <div className="progress-bar">
      <p className="progress-bar-label" id={labelId}>
        {label}
      </p>
      {/* With no value the browser itself says that the share is not known. Named by reference, as the Finisher's is: a
          `<label>` names a `<progress>` too, but not every tool that reads a page knows it. */}
      <progress className="progress-bar-track" max={max} value={value ?? undefined} aria-labelledby={labelId} aria-describedby={help === '' ? undefined : helpId} />
      {help !== '' && (
        <p className="progress-bar-help" id={helpId}>
          {help}
        </p>
      )}
    </div>
  )
}
