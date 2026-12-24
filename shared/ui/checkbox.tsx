/**
 * A checkbox with its label beside it and, where it has some, its help or the
 * reason it is locked on a line beneath: Carbon's checkbox, drawn as the
 * system's own box. Its styles are `styles/parts/checkbox.scss`, its help's
 * the `fields` of `styles/page.scss`.
 *
 * From RE in Schools' `src/ui/App.tsx` at `af2e6f9e`, which wrote Carbon's
 * where it stood; the help and the lock are the kit's (UVT-38).
 */

import { Checkbox as CarbonCheckbox } from '@carbon/react'

/** What a checkbox shows, and what it does with a press. */
export interface CheckboxProps {
  readonly id: string
  /** Words alone, no link or button among them: a press on them ticks the box. */
  readonly label: string
  readonly isTicked: boolean
  readonly onTick: (isTicked: boolean) => void
  /** Words beneath, read as the box's description. */
  readonly help?: string
  /** Shown, and not to be changed. Tab passes over it, so `help` or `describedBy` says why. */
  readonly isLocked?: boolean
  /** The id of words elsewhere that describe the box, such as a reason it shares with another control; read after its help. */
  readonly describedBy?: string
}

/** The checkbox. */
export function Checkbox({ id, label, isTicked, onTick, help, isLocked = false, describedBy }: CheckboxProps) {
  // Carbon's own help is not tied to its box, so the words and their id are the kit's.
  const helpId = help === undefined ? undefined : `${id}-help`
  const description = [helpId, describedBy].filter((words) => words !== undefined).join(' ')
  return (
    <div className="checkbox">
      <CarbonCheckbox
        id={id}
        labelText={label}
        checked={isTicked}
        disabled={isLocked}
        // The page says what is ticked, not what the browser kept from the last visit.
        autoComplete="off"
        aria-describedby={description === '' ? undefined : description}
        onChange={(_event, { checked }) => onTick(checked)}
      />
      {help !== undefined && (
        <p className="help" id={helpId}>
          {help}
        </p>
      )}
    </div>
  )
}
