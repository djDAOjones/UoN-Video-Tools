import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { MachineNote } from './machine-note'

describe('MachineNote', () => {
  it('is an info notice with its words, and no link where the tool has no address', () => {
    const html = renderToStaticMarkup(<MachineNote title="Machine" text="By a computer." feedback={null} />)
    expect(html).toContain('data-kind="info"')
    expect(html).toContain('>Machine</p><p>By a computer.</p></section>')
    expect(html).not.toContain('<a')
  })

  it('writes the email link so the mail program reads the address and the subject given', () => {
    const html = renderToStaticMarkup(
      <MachineNote title="Machine" text="By a computer." feedback={{ words: 'Write to us', address: 'a%b@example.org', subject: 'Tool & page: 中文?' }} />,
    )
    const [, href, words] = /<a href="([^"]+)">([^<]*)<\/a>/.exec(html) ?? []
    expect(words).toBe('Write to us')
    const link = new URL(href ?? '')
    expect(decodeURIComponent(link.pathname)).toBe('a%b@example.org')
    expect([...link.searchParams]).toEqual([['subject', 'Tool & page: 中文?']])
  })
})
