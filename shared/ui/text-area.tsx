/**
 * A field for more than one line, with its help, what is wrong with what was
 * typed, or why it is locked: the browser's own text area in Carbon's styles.
 * Its own styles are `styles/parts/text-area.scss`, which loads Carbon's.
 *
 * Not Carbon's component, which drops every id a caller describes it by, leaves
 * a refused field described by nothing, and holds a live counter that speaks
 * English (UVT-40).
 */

import { WarningFilled } from '@carbon/react/icons'

/** What a text area shows, and what it tells whoever uses it. */
export interface TextAreaProps {
  readonly id: string
  readonly label: string
  readonly value: string
  readonly onType: (typed: string) => void
  /** Called when focus leaves the field. */
  readonly onLeave?: () => void
  /** How many lines it shows before it scrolls. */
  readonly rows: number
  readonly help?: string
  /** What is wrong and what to do about it, shown in the help's place; none where all is well. */
  readonly problem?: string
  /** Why nothing can be typed now, shown in the help's place and before any problem; the field is locked while it is given. */
  readonly locked?: string
  /** The id of words elsewhere that describe the field too, or several with spaces between, read after its own. */
  readonly describedBy?: string
}

/** The field, its label over it and its help, its problem or its lock's reason beneath. */
export function TextArea({ id, label, value, onType, onLeave, rows, help, problem, locked, describedBy }: TextAreaProps) {
  const isLocked = locked !== undefined
  const isRefused = problem !== undefined && !isLocked
  const words = locked ?? problem ?? help ?? ''
  // The ids the kit's one-line field gives the same words, so a tool finds them in the same place on each.
  const wordsId = isRefused ? `${id}-error-msg` : `${id}-helper-text`
  const description = [words === '' ? '' : wordsId, describedBy ?? ''].filter((each) => each !== '').join(' ')
  return (
    <div className="cds--form-item text-area">
      <label className="cds--label" htmlFor={id}>
        {label}
      </label>
      <div className="cds--text-area__wrapper" data-invalid={isRefused ? true : undefined}>
        {isRefused && <WarningFilled className="cds--text-area__invalid-icon" />}
        <textarea
          id={id}
          className={isRefused ? 'cds--text-area cds--text-area--invalid' : 'cds--text-area'}
          // Typed in any script: the field runs the way its own first letter does.
          dir="auto"
          autoComplete="off"
          rows={rows}
          value={value}
          disabled={isLocked}
          aria-invalid={isRefused ? true : undefined}
          aria-describedby={description === '' ? undefined : description}
          onChange={(event) => onType(event.target.value)}
          onBlur={onLeave}
        />
      </div>
      {words !== '' && (
        <div className={isRefused ? 'cds--form-requirement' : 'cds--form__helper-text'} id={wordsId}>
          {words}
        </div>
      )}
    </div>
  )
}
