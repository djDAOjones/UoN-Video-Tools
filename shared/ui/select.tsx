/**
 * One choice from a list that opens, with its help, what is wrong with it, or
 * why it is locked: the browser's own select in Carbon's styles. Its own
 * styles are `styles/parts/select.scss`, which loads Carbon's.
 *
 * Not Carbon's component, which drops every id a caller describes it by, keeps
 * a tooltip of the option chosen that goes stale when the page changes
 * language, and names itself in English unless told (UVT-40).
 */

import { ChevronDown, WarningFilled } from '@carbon/react/icons'

/** One option: its id, its name in the list, and that name's own language where it is not the page's. */
export interface SelectOption<Id extends string> {
  readonly id: Id
  readonly name: string
  readonly lang?: string
}

/**
 * What is chosen: an option's id; or null while nothing is, with what the field reads until something is. `NoInfer`, so
 * the ids are read from the options, never from what is chosen, whose null is none of them.
 */
type Chosen<Id extends string> =
  | { readonly chosen: NoInfer<Id>; readonly unchosen?: string }
  | { readonly chosen: NoInfer<Id> | null; readonly unchosen: string }

/** What a select shows, and what it does with a choice. */
export type SelectProps<Id extends string> = Chosen<Id> & {
  readonly id: string
  readonly label: string
  readonly options: readonly SelectOption<Id>[]
  readonly onChoose: (id: Id) => void
  /** Called when focus leaves the field. */
  readonly onLeave?: () => void
  readonly help?: string
  /** What is wrong and what to do about it, shown in the help's place; none where all is well. */
  readonly problem?: string
  /** Why nothing else can be chosen now, shown in the help's place and before any problem; the field is locked while it is given. */
  readonly locked?: string
  /** The id of words elsewhere that describe the field too, or several with spaces between, read after its own. */
  readonly describedBy?: string
}

/** The select, its label over it and its help, its problem or its lock's reason beneath. */
export function Select<Id extends string>({ id, label, options, chosen, unchosen, onChoose, onLeave, help, problem, locked, describedBy }: SelectProps<Id>) {
  const isLocked = locked !== undefined
  const isRefused = problem !== undefined && !isLocked
  const words = locked ?? problem ?? help ?? ''
  // The ids the kit's one-line field gives the same words, so a tool finds them in the same place on each.
  const wordsId = isRefused ? `${id}-error-msg` : `${id}-helper-text`
  const description = [words === '' ? '' : wordsId, describedBy ?? ''].filter((each) => each !== '').join(' ')
  return (
    <div className="cds--form-item select-field">
      <div className={isRefused ? 'cds--select cds--select--invalid' : 'cds--select'}>
        <label className="cds--label" htmlFor={id}>
          {label}
        </label>
        <div className="cds--select-input__wrapper" data-invalid={isRefused ? true : undefined}>
          <select
            id={id}
            className="cds--select-input"
            autoComplete="off"
            value={chosen ?? ''}
            disabled={isLocked}
            aria-invalid={isRefused ? true : undefined}
            aria-describedby={description === '' ? undefined : description}
            onChange={(event) => {
              const picked = options.find((option) => option.id === event.target.value)
              if (picked !== undefined) onChoose(picked.id)
            }}
            onBlur={onLeave}
          >
            {/* Read until something is chosen, then gone: it is no answer, so it cannot be gone back to. */}
            {chosen === null && (
              <option value="" disabled>
                {unchosen}
              </option>
            )}
            {options.map((option) => (
              <option key={option.id} value={option.id} lang={option.lang}>
                {option.name}
              </option>
            ))}
          </select>
          <ChevronDown className="cds--select__arrow" />
          {isRefused && <WarningFilled className="cds--select__invalid-icon" />}
        </div>
        {words !== '' && (
          <div className={isRefused ? 'cds--form-requirement' : 'cds--form__helper-text'} id={wordsId}>
            {words}
          </div>
        )}
      </div>
    </div>
  )
}
