/**
 * A line that says what just happened: a polite status, in the page from the
 * start and empty until there is something to say, since a live region added
 * with its words may not be read.
 *
 * From Name Graphics' `src/ui/status-line.tsx` at `bc59d30f` (UVT-25).
 */

/** What the line says, and how it is drawn. */
export interface StatusLineProps {
  /** The class it is drawn by, the tool's or the part's it belongs to. */
  readonly className: string
  /** The words, empty for nothing. */
  readonly says: string
}

/** The line, read out when its words change, without focus moving to it. */
export function StatusLine({ className, says }: StatusLineProps) {
  return (
    <p className={className} role="status">
      {says}
    </p>
  )
}
