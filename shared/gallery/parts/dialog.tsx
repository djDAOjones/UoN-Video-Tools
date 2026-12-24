/**
 * Dialog's section of the proof page (UVT-42). Closed, the page has the button
 * that opens it, a control after that, and the line that says what was done;
 * at `&open` it holds the open dialog and nothing else, since the gate's walk
 * counts every control there is, those behind an open dialog too.
 */

import { Button, Heading } from '@carbon/react'
import { useRef, useState } from 'react'

import { Dialog } from '../../ui/dialog'
import { StatusLine } from '../../ui/status-line'
import { TextField } from '../../ui/text-field'
import type { PartProps } from '../part'

/** The section. */
export function DialogProof({ query }: PartProps) {
  const isAlone = query.has('open')
  const [isOpen, setIsOpen] = useState(isAlone)
  const [name, setName] = useState('')
  const [says, setSays] = useState('')
  const opener = useRef<HTMLButtonElement>(null)
  return (
    <>
      {!isAlone && (
        <>
          <Heading className="gallery-heading">Opened by a button</Heading>
          <Button
            ref={opener}
            id="dialog-opener"
            onClick={() => {
              setSays('')
              setIsOpen(true)
            }}
          >
            How the example is made
          </Button>
          <p style={{ marginBlockStart: 'var(--spacing-05)' }}>
            <Button kind="tertiary">After it</Button>
          </p>
        </>
      )}
      <Dialog
        isOpen={isOpen}
        title="How the example is made"
        closeLabel="Close"
        opener={opener}
        onClose={() => setIsOpen(false)}
        actions={
          <Button
            onClick={() => {
              setSays('Another example is made.')
              setIsOpen(false)
            }}
          >
            Make another example
          </Button>
        }
      >
        <p>The example is made in your browser. Nothing you choose leaves this computer, and nothing is kept once the page is closed.</p>
        <p>It takes the picture first, then the words, then the sound. Each is checked before the next is begun, so a part that cannot be used is found early.</p>
        <TextField id="dialog-name" label="Name" value={name} onType={setName} />
        <p>A long example takes longer. You can go on with something else while it is made, as long as this page stays open.</p>
      </Dialog>
      <StatusLine className="gallery-status" says={says} />
    </>
  )
}
