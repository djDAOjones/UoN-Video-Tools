/**
 * Fields that belong together: a group named by its legend, with one line of
 * help for them all. Its styles are `fields` in `styles/page.scss`.
 *
 * From the lines of Name Graphics' `src/ui/graphic-form.tsx` at `62ee1d10`
 * (UVT-25), made a part of its own.
 */

import type { ReactNode } from 'react'

/** What a group shows. */
export interface FieldGroupProps {
  readonly legend: string
  readonly help: string
  /** The help's id on the page, for each field's `describedBy`. */
  readonly helpId: string
  /** The fields. */
  readonly children: ReactNode
}

/** The group. */
export function FieldGroup({ legend, help, helpId, children }: FieldGroupProps) {
  return (
    <fieldset className="field-group" aria-describedby={helpId}>
      <legend>{legend}</legend>
      <p className="help" id={helpId}>
        {help}
      </p>
      {children}
    </fieldset>
  )
}
