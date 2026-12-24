/**
 * One choice among a few, all in view: a group named by its legend, its
 * options native buttons in the segmented look, the chosen one
 * `aria-current`, filled and underlined. Buttons, not radios, by the owner's
 * choice for the lobbies and RE in Schools (2026-12-04, 2026-12-08). Its
 * styles are `choice` in `styles/page.scss`.
 *
 * From Name Graphics' `src/ui/choice.tsx` at `bc59d30f` (UVT-25).
 */

import { useId, type ReactNode } from 'react'

/** One option: its id, its name on the button, and that name's own language where it is not the page's. */
interface ChoiceOption<Id extends string> {
  readonly id: Id
  readonly name: string
  readonly lang?: string
}

/** What a choice shows, and what it does with a press. */
export interface ChoiceProps<Id extends string> {
  readonly label: string
  readonly options: readonly ChoiceOption<Id>[]
  readonly chosen: Id
  /** Called on every press, one on the option already chosen among them. */
  readonly onChoose: (id: Id) => void
  /** Words beneath the options, read as the group's description. */
  readonly help?: string
  readonly className?: string
  /** Anything else that belongs to the group, after its options. */
  readonly children?: ReactNode
}

/** The choice. Focus stays on the option pressed, by key or by pointer. */
export function Choice<Id extends string>({ label, options, chosen, onChoose, help, className, children }: ChoiceProps<Id>) {
  const helpId = useId()
  return (
    <fieldset
      className={className === undefined ? 'segmented' : `segmented ${className}`}
      aria-describedby={help === undefined ? undefined : helpId}
    >
      <legend>{label}</legend>
      <div className="segments">
        {options.map(({ id, name, lang }) => (
          <button
            key={id}
            type="button"
            className="segment"
            lang={lang}
            aria-current={id === chosen ? 'true' : undefined}
            onClick={(event) => {
              // A pointer press in WebKit and Firefox on macOS leaves focus where it was; the pressed button takes it,
              // as a key press leaves it, so the next Tab goes on from the choice in every engine.
              event.currentTarget.focus()
              onChoose(id)
            }}
          >
            {name}
          </button>
        ))}
      </div>
      {help !== undefined && (
        <p className="help" id={helpId}>
          {help}
        </p>
      )}
      {children}
    </fieldset>
  )
}
