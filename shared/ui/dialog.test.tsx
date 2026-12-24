import { Button, Section } from '@carbon/react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

import { Dialog, type DialogProps } from './dialog'

/** The dialog's markup, with `props` over the least it is given. */
const drawn = (props: Partial<DialogProps> = {}) =>
  renderToStaticMarkup(
    <Dialog isOpen title="How it is made" closeLabel="Close" opener={{ current: null }} onClose={vi.fn()} {...props}>
      <p>In your browser.</p>
    </Dialog>,
  )

const buttonsIn = (html: string) => [...html.matchAll(/<button [^>]*>([^<]*)<\/button>/g)].map(([, name]) => name)

// Opening it, where focus goes and what closes it are the browser's, for the accessibility gate to prove
// (`tests/a11y/page-kit/dialog.mjs`).
describe('Dialog', () => {
  it("is the browser's own dialog, named by its heading, which takes focus but is no stop for Tab", () => {
    const [, named] = /^<dialog class="dialog" aria-labelledby="([^"]+)">/.exec(drawn()) ?? []
    expect(named).toBeTruthy()
    expect(drawn()).toMatch(new RegExp(`<h2 id="${named}" class="dialog-title" tabindex="-1">How it is made</h2>`, 'i'))
  })

  it('has its heading a level below the section it is in', () => {
    const html = renderToStaticMarkup(
      <Section level={3}>
        <Dialog isOpen title="How it is made" closeLabel="Close" opener={{ current: null }} onClose={vi.fn()}>
          In your browser.
        </Dialog>
      </Section>,
    )
    expect(html).toContain('<h4 ')
  })

  it('leaves opening to the browser, so it is never drawn open but not over the page', () => {
    expect(drawn()).not.toMatch(/<dialog[^>]* open/)
  })

  it('holds nothing while it is closed', () => {
    expect(drawn({ isOpen: false })).toMatch(/^<dialog [^>]*><\/dialog>$/)
  })

  it('holds what it is given, then its buttons, the one that closes last', () => {
    expect(drawn()).toContain('</h2><p>In your browser.</p><div class="dialog-actions">')
    expect(buttonsIn(drawn())).toEqual(['Close'])
    expect(buttonsIn(drawn({ actions: <Button>Make another</Button> }))).toEqual(['Make another', 'Close'])
  })

  it('has no words but those it is given', () => {
    expect(drawn().replace(/<[^>]*>/g, ' ').trim().split(/\s{2,}/)).toEqual(['How it is made', 'In your browser.', 'Close'])
  })
})
