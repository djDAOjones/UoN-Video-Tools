/**
 * The note on a page a computer translated, for the top of its content: a
 * `Notice`, with a link to send better wording where the tool has an address
 * for it. The tool draws it on such a page alone.
 *
 * From Name Graphics' `src/ui/machine-note.tsx` at `bc59d30f` (UVT-25), with
 * the link its `src/core/translation-feedback.ts` makes.
 */

import { Notice } from './notice'

/** Where better wording is sent. */
export interface WordingFeedback {
  /** The link's words, in the page's language, the address among them so it can be read and copied. */
  readonly words: string
  /** One plain email address. */
  readonly address: string
  /** The email's subject, for whoever sorts the mailbox. */
  readonly subject: string
}

/** What the note says, in the page's language. */
export interface MachineNoteProps {
  readonly title: string
  readonly text: string
  /** Null where the tool has no address, and then no link. */
  readonly feedback: WordingFeedback | null
}

/** The email link: a `%` in the address is written `%25`, so the mail program reads the address given; no body is filled in. */
const mailto = ({ address, subject }: WordingFeedback) =>
  `mailto:${address.replaceAll('%', '%25')}?subject=${encodeURIComponent(subject)}`

/** The note. */
export function MachineNote({ title, text, feedback }: MachineNoteProps) {
  return (
    <Notice kind="info" title={title}>
      <p>{text}</p>
      {feedback !== null && (
        <p>
          <a href={mailto(feedback)}>{feedback.words}</a>
        </p>
      )}
    </Notice>
  )
}
