/**
 * A one-line text field with its help, or what is wrong with what was typed:
 * Carbon's text input. Its styles are `fields` in `styles/page.scss`, over
 * Carbon's `form` and `text-input`, which the tool loads; a tool that keeps
 * its help in view or locks it adds `styles/parts/text-field.scss` (UVT-40).
 *
 * From Name Graphics' `src/ui/text-field.tsx` at `62ee1d10` (UVT-25).
 */

import { TextInput } from '@carbon/react'

/** What a field shows, and what it tells whoever uses it. */
export interface TextFieldProps {
  readonly id: string
  readonly label: string
  readonly value: string
  readonly onType: (typed: string) => void
  /** Called when focus leaves the field. */
  readonly onLeave?: () => void
  readonly help?: string
  /** Whether the help stays in view beneath a problem or a lock's reason, a line of its own, in place of giving way to it. */
  readonly keepsHelp?: boolean
  /** What is wrong and what to do about it, shown in the help's place; none where all is well. */
  readonly problem?: string
  /** Why nothing can be typed now, shown in the help's place and before any problem; the field is locked while it is given. */
  readonly locked?: string
  /**
   * The id of words elsewhere that describe the field, such as its group's help, or several with spaces between: read
   * where it has no help or problem of its own; and after its own words where it is locked or keeps its help.
   */
  readonly describedBy?: string
  /** What the browser may offer to fill in; nothing, unless said. */
  readonly autoComplete?: string
}

/** The field, its label over it and its help, its problem or its lock's reason beneath. */
export function TextField({ id, label, value, onType, onLeave, help, keepsHelp = false, problem, locked, describedBy, autoComplete = 'off' }: TextFieldProps) {
  const isLocked = locked !== undefined
  const isRefused = problem !== undefined && !isLocked
  // What Carbon draws beneath the field where nothing is refused; help that stays is this part's own line, since Carbon
  // shows its error in its help's place.
  const helper = locked ?? (keepsHelp ? undefined : help)
  const hasOwnHelp = keepsHelp && help !== undefined && help !== ''
  const ownHelpId = `${id}-help`
  // Carbon's own ids for the words it draws; it draws none for empty help.
  const shown = isRefused ? `${id}-error-msg` : helper !== undefined && helper !== '' ? `${id}-helper-text` : undefined
  const every = [shown, hasOwnHelp ? ownHelpId : undefined, describedBy].filter((each) => each !== undefined)
  const description = isLocked || keepsHelp ? every.join(' ') || undefined : (shown ?? describedBy)
  const input = (
    <TextInput
      id={id}
      className={isLocked ? 'text-field text-field--locked' : 'text-field'}
      labelText={label}
      helperText={helper}
      // Typed in any script: the field runs the way its own first letter does.
      dir="auto"
      autoComplete={autoComplete}
      value={value}
      disabled={isLocked}
      invalid={isRefused}
      invalidText={problem ?? ''}
      // Carbon points a refused field at its error by `aria-errormessage` alone, which a screen reader is not bound to
      // read (RE in Schools, UVT-13): the error is its description too.
      aria-describedby={description}
      onChange={(event) => onType(event.target.value)}
      onBlur={onLeave}
    />
  )
  if (!keepsHelp) return input
  // The wrapper is there with no help too: were it to come and go, so would the field in it, and the caret with it.
  return (
    <div className="text-field-two-line">
      {input}
      {hasOwnHelp && (
        <p className="help" id={ownHelpId}>
          {help}
        </p>
      )}
    </div>
  )
}
