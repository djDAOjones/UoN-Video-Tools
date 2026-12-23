/**
 * A line that says what just happened (VNG-5, out of the language switcher's
 * of VNG-4): a polite status, in the page from the start and empty until
 * there is something to say, since a live region added with its words may not
 * be read. The page's one place that writes the role.
 */

/** Where the line is drawn, or `visually-hidden` where its words are also seen elsewhere; and what it says, empty for nothing. */
export interface StatusLineProps {
  readonly className: string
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
