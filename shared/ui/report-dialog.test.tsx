import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

import { ReportDialog, type ReportDialogProps, type ReportEmailSettings, type ReportWords } from './report-dialog'

const WORDS: ReportWords = {
  title: 'Report',
  intro: 'You see it first.',
  whatSent: 'What goes',
  whatSentDetail: 'These go.',
  copy: 'Copy',
  copied: 'Copied.',
  couldNotCopy: 'Not copied.',
  close: 'Close',
}
const EMAIL: ReportEmailSettings = {
  address: 'help@example.org',
  subject: 's',
  maxCharacters: 1800,
  open: 'Email',
  opened: 'Opened.',
  openedShort: 'Opened short.',
  tooLong: 'Too long.',
  onlyInCopy: 'In a copy alone:',
}
const DETAILS = ['Tool: 1.0', 'Errors:', 'Error (main): TypeError']

/** The report's markup, with `props` over the least it is given. */
const drawn = (props: Partial<ReportDialogProps> = {}) =>
  renderToStaticMarkup(
    <ReportDialog
      isOpen
      opener={{ current: null }}
      onClose={vi.fn()}
      words={WORDS}
      message={{ label: 'Message', fixFirst: 'Fix this.', writeFirst: 'Write first.' }}
      email={EMAIL}
      gather={() => DETAILS}
      headings={['Errors:']}
      detailsLanguage="en-GB"
      {...props}
    />,
  )

const buttonsIn = (html: string) => [...html.matchAll(/<button [^>]*>([^<]*)<\/button>/g)].map(([, name]) => name)
const linesIn = (html: string) => [...html.matchAll(/<pre lang="en-GB">([^<]*)<\/pre>/g)].map(([, lines]) => lines?.split('\n'))

// What a press does, where focus goes and what is said are proved in the browser
// (`tests/a11y/page-kit/report-dialog.mjs`).
describe('ReportDialog', () => {
  it('draws and gathers nothing while it is closed, and gathers once as it opens', () => {
    const gather = vi.fn(() => DETAILS)
    expect(drawn({ isOpen: false, gather })).toBe('')
    expect(gather).not.toHaveBeenCalled()
    drawn({ gather })
    expect(gather).toHaveBeenCalledTimes(1)
  })

  it('offers an email, a copy and a way out; with no address, the copy alone, as the main button', () => {
    expect(buttonsIn(drawn())).toEqual(['Email', 'Copy', 'Close'])
    const html = drawn({ email: null })
    expect(buttonsIn(html)).toEqual(['Copy', 'Close'])
    expect(html).toMatch(/<button [^>]*cds--btn--primary[^>]*>Copy</)
  })

  it('has a labelled field for a message only where the tool asks for one', () => {
    const [, field] = /<textarea id="([^"]+)"/.exec(drawn()) ?? []
    expect(field).toBeTruthy()
    expect(drawn()).toContain(`for="${field}">Message</label>`)
    expect(drawn({ message: null })).not.toMatch(/<textarea|Message/)
  })

  it('shows every detail it would send, and says which go only in a copy', () => {
    expect(linesIn(drawn())).toEqual([DETAILS])
    expect(drawn()).not.toContain('In a copy alone:')
    // Room for the first line alone: a heading is not left with nothing under it.
    const html = drawn({ email: { ...EMAIL, maxCharacters: 130 } })
    expect(linesIn(html)).toEqual([['Tool: 1.0'], ['Errors:', 'Error (main): TypeError']])
    expect(html.indexOf('In a copy alone:')).toBeGreaterThan(html.indexOf('Tool: 1.0'))
    expect(linesIn(drawn({ email: { ...EMAIL, maxCharacters: 1 } }))).toEqual([DETAILS])
    expect(linesIn(drawn({ email: null }))).toEqual([DETAILS])
  })

  it('says what a press came to before the buttons, in a line that is there and empty from the start', () => {
    expect(drawn()).toMatch(/<span class="report-status" role="status"><\/span>(<span class="report-room" aria-hidden="true">[^<]*<\/span>)*<\/div><div class="dialog-actions">/)
  })

  it('keeps room for each thing it may say, out of sight and out of hearing', () => {
    const roomIn = (html: string) => [...html.matchAll(/<span class="report-room" aria-hidden="true">([^<]*)<\/span>/g)].map(([, words]) => words)
    expect(roomIn(drawn())).toEqual(['Copied.', 'Not copied.', 'Opened.', 'Opened short.', 'Too long.'])
    expect(roomIn(drawn({ email: null }))).toEqual(['Copied.', 'Not copied.'])
  })

  it('has no words but those it is given', () => {
    const words = drawn({ gather: () => ['Tool: 1.0'] }).replace(/<span class="report-room"[^>]*>[^<]*<\/span>/g, '').replace(/<[^>]*>/g, '|').split('|').filter((each) => each !== '')
    expect(words).toEqual(['Report', 'You see it first.', 'Message', 'What goes', 'These go.', 'Tool: 1.0', 'Email', 'Copy', 'Close'])
  })
})
