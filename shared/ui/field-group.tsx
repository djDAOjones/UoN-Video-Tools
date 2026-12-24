/**
 * Fields that belong together: a group named by its legend, with one line of
 * help for them all where they need it. Its styles are `fields` in `styles/page.scss`.
 *
 * From the lines of Name Graphics' `src/ui/graphic-form.tsx` at `62ee1d10`
 * (UVT-25), made a part of its own.
 */

import type { ReactNode } from 'react'

/** A group's help and its id on the page, for each field's `describedBy`: both or neither. */
type GroupHelp = { readonly help: string; readonly helpId: string } | { readonly help?: never; readonly helpId?: never }

/** What a group shows. */
export type FieldGroupProps = GroupHelp & {
  readonly legend: string
  /** The fields. */
  readonly children: ReactNode
}

/** The group. */
export function FieldGroup({ legend, help, helpId, children }: FieldGroupProps) {
  return (
    <fieldset className="field-group" aria-describedby={helpId}>
      <legend>{legend}</legend>
      {help !== undefined && (
        <p className="help" id={helpId}>
          {help}
        </p>
      )}
      {children}
    </fieldset>
  )
}
