/**
 * A one-line text field with its help, or what is wrong with what was typed:
 * Carbon's text input. Its styles are `fields` in `styles/page.scss`, over
 * Carbon's `form` and `text-input`, which the tool loads.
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
  /** What is wrong and what to do about it, shown in the help's place; none where all is well. */
  readonly problem?: string
  /** The id of words elsewhere that describe the field, such as its group's help, read where it has no help or problem of its own. */
  readonly describedBy?: string
  /** What the browser may offer to fill in; nothing, unless said. */
  readonly autoComplete?: string
}

/** The field, its label over it and its help or its problem beneath. */
export function TextField({ id, label, value, onType, onLeave, help, problem, describedBy, autoComplete = 'off' }: TextFieldProps) {
  // Carbon's own ids for the words it draws beneath the field; it draws none for empty help.
  const description = problem !== undefined ? `${id}-error-msg` : help !== undefined && help !== '' ? `${id}-helper-text` : describedBy
  return (
    <TextInput
      id={id}
      className="text-field"
      labelText={label}
      helperText={help}
      // Typed in any script: the field runs the way its own first letter does.
      dir="auto"
      autoComplete={autoComplete}
      value={value}
      invalid={problem !== undefined}
      invalidText={problem ?? ''}
      // Carbon points a refused field at its error by `aria-errormessage` alone, which a screen reader is not bound to
      // read (RE in Schools, UVT-13): the error is its description too.
      aria-describedby={description}
      onChange={(event) => onType(event.target.value)}
      onBlur={onLeave}
    />
  )
}
