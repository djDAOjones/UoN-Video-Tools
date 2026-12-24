/**
 * One choice among a few, all in view: a group named by its legend, its
 * options native buttons in the segmented look, the chosen one
 * `aria-current`, filled and underlined. Buttons, not radios, by the owner's
 * choice for the lobbies and RE in Schools (2026-12-04, 2026-12-08), and for
 * the options with a line under each, a swatch or a lock (2026-12-24). Its
 * styles are `choice` in `styles/page.scss`; those three need
 * `styles/parts/choice.scss` too.
 *
 * From Name Graphics' `src/ui/choice.tsx` at `bc59d30f` (UVT-25); the three
 * additions from what the Finisher's page draws at `af2e6f9e` (UVT-38).
 */

import { useId, type ReactNode } from 'react'

/** One option: its id, its name on the button, and that name's own language where it is not the page's. */
interface ChoiceOption<Id extends string> {
  readonly id: Id
  readonly name: string
  readonly lang?: string
  /** A line under the name, on the button and read with it. The options then stand one beneath another. */
  readonly detail?: string
  /** A colour to show a sample of beside the name, as CSS has it; the name says it in words. */
  readonly swatch?: string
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
  /** Shown, and not to be changed. Tab passes over it, so `help` or `describedBy` says why. */
  readonly isLocked?: boolean
  /** The id of words elsewhere that describe the group, such as a reason it shares with another control; read after its help. */
  readonly describedBy?: string
  readonly className?: string
  /** Anything else that belongs to the group, after its options. A lock reaches the controls among it, but no link. */
  readonly children?: ReactNode
}

/** What an option's button says: its name, after its swatch and over its line where it has them. */
function OptionWords({ name, detail, swatch }: Pick<ChoiceOption<string>, 'name' | 'detail' | 'swatch'>) {
  return (
    <>
      {swatch !== undefined && <span className="segment-swatch" style={{ backgroundColor: swatch }} aria-hidden="true" />}
      {detail === undefined ? (
        name
      ) : (
        <span>
          <span className="segment-name">{name}</span> <span className="segment-detail">{detail}</span>
        </span>
      )}
    </>
  )
}

/** The choice. Focus stays on the option pressed, by key or by pointer. */
export function Choice<Id extends string>({ label, options, chosen, onChoose, help, isLocked = false, describedBy, className, children }: ChoiceProps<Id>) {
  const helpId = useId()
  const description = [help === undefined ? undefined : helpId, describedBy].filter((words) => words !== undefined).join(' ')
  const isDescribed = options.some(({ detail }) => detail !== undefined)
  return (
    <fieldset
      className={className === undefined ? 'segmented' : `segmented ${className}`}
      disabled={isLocked}
      aria-describedby={description === '' ? undefined : description}
    >
      <legend>{label}</legend>
      <div className={isDescribed ? 'segments segments--described' : 'segments'}>
        {options.map(({ id, name, lang, ...more }) => (
          <button
            key={id}
            type="button"
            className="segment"
            lang={lang}
            disabled={isLocked}
            aria-current={id === chosen ? 'true' : undefined}
            onClick={(event) => {
              // A pointer press in WebKit and Firefox on macOS leaves focus where it was; the pressed button takes it,
              // as a key press leaves it, so the next Tab goes on from the choice in every engine.
              event.currentTarget.focus()
              onChoose(id)
            }}
          >
            <OptionWords name={name} {...more} />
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
