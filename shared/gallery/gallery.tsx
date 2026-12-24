/**
 * The page kit's proof page (UVT-25): each part of `shared/ui/` in every state
 * it has, for the accessibility gate to open (`tests/a11y/project.mjs`). No
 * tool links to it and no deploy publishes it.
 */

import { Button, Heading, Section } from '@carbon/react'
import { useLayoutEffect, useRef, useState, type ComponentType } from 'react'
import { flushSync } from 'react-dom'

import { DEFAULT_LANGUAGE, LANGUAGE_NAMES, type LanguageTag } from '../core/language/languages'
import { Choice } from '../ui/choice'
import { FieldGroup } from '../ui/field-group'
import { LanguageSwitcher } from '../ui/language-switcher'
import { MachineNote } from '../ui/machine-note'
import { Notice } from '../ui/notice'
import { PageFrame } from '../ui/page-frame'
import { Question } from '../ui/question'
import { StatusLine } from '../ui/status-line'
import { Step } from '../ui/step'
import { TextField } from '../ui/text-field'
import type { PartProps } from './part'
import { CheckboxProof } from './parts/checkbox'
import { ChoiceProof } from './parts/choice'
import { DialogProof } from './parts/dialog'
import { DisclosureProof } from './parts/disclosure'
import { FilePickerProof } from './parts/file-picker'
import { HelpTipProof } from './parts/help-tip'
import { MendsProof } from './parts/mends'
import { ProgressBarProof } from './parts/progress-bar'
import { ReportDialogProof } from './parts/report-dialog'
import { SelectProof } from './parts/select'
import { TextAreaProof } from './parts/text-area'
import { TextFieldProof } from './parts/text-field'
import { TrimRangeProof } from './parts/trim-range'
import { FEEDBACK_ADDRESS, WORDS } from './words'

/** The class `roles.css` re-assigns the colour roles on. */
const BAND = 'gallery-band'

/** The languages the page offers, in the switcher's order. */
const OFFERED: readonly LanguageTag[] = ['en-GB', 'zh-Hans', 'ms-MY']

/** A stand-in for a tool's logo, drawn inline so its shapes are measured against the band (WCAG 1.4.11). */
function ExampleLogo() {
  return (
    <svg className="brand-logo" viewBox="0 0 96 32" role="img" aria-label="Example logo" lang={DEFAULT_LANGUAGE}>
      <path fill="currentColor" d="M0 0h32v32H0zM48 0l16 32H32zM80 0a16 16 0 1 1 0 32 16 16 0 0 1 0-32z" />
    </svg>
  )
}

/** The question raised as a tool raises it, in the place of the button that asks it, its answer said beneath. */
function StartAgain() {
  const [asked, setAsked] = useState(false)
  const [answer, setAnswer] = useState('')
  const start = useRef<HTMLButtonElement>(null)

  /** An answer: said, and focus put back on the button that asked, drawn again before the key that answered is done. */
  const answered = (says: string) => {
    flushSync(() => {
      setAsked(false)
      setAnswer(says)
    })
    start.current?.focus()
  }

  return (
    <>
      {asked ? (
        <Question
          title="Keep the example you made?"
          keepLabel="Keep it"
          discardLabel="Discard it and start again with a new one"
          onKeep={() => answered('Kept. Nothing has changed.')}
          onDiscard={() => answered('Discarded. You can start again.')}
        >
          Starting again lets go of the example you made. It has not been saved.
        </Question>
      ) : (
        <Button
          ref={start}
          onClick={() => {
            setAnswer('')
            setAsked(true)
          }}
        >
          Start again
        </Button>
      )}
      <StatusLine className="gallery-status" says={answer} />
    </>
  )
}

/** The most the example's title may hold. */
const TITLE_MAX_CHARACTERS = 20

/** How many characters a person sees in `words`: an emoji is one, whatever it is made of. */
const charactersIn = (words: string) => [...new Intl.Segmenter().segment(words)].length

/** The help the two lines share. */
const LINES_HELP = 'gallery-lines-help'

/**
 * Two steps of a form, as a tool draws them: a field with help of its own, whose problem shows once it is left, is
 * said once in a status line no one sees, and goes as it is put right; fields described by their group's help; a
 * group with none; and a choice with help. Nothing typed is kept.
 */
function ExampleForm() {
  const [title, setTitle] = useState('')
  const [lines, setLines] = useState<readonly [string, string]>(['', ''])
  const [ending, setEnding] = useState('')
  const [isLeft, setIsLeft] = useState(false)
  const [said, setSaid] = useState('')
  const [size, setSize] = useState<'large' | 'small'>('large')
  const problem = charactersIn(title) > TITLE_MAX_CHARACTERS ? `This title is too long. Shorten it to ${TITLE_MAX_CHARACTERS} characters.` : undefined
  return (
    <>
      <Step number={1} id="step-words" title="Type the words">
        <TextField
          id="example-title"
          label="Title"
          help={`Up to ${TITLE_MAX_CHARACTERS} characters.`}
          value={title}
          onType={(typed) => {
            setTitle(typed)
            setSaid('')
          }}
          onLeave={() => {
            setIsLeft(true)
            setSaid(problem === undefined ? '' : `Title: ${problem}`)
          }}
          {...(isLeft && problem !== undefined && { problem })}
        />
        <FieldGroup legend="Lines beneath it" help="Leave a line empty to leave it out." helpId={LINES_HELP}>
          <TextField id="example-line-1" label="Line 1" describedBy={LINES_HELP} value={lines[0]} onType={(typed) => setLines([typed, lines[1]])} />
          <TextField id="example-line-2" label="Line 2" describedBy={LINES_HELP} value={lines[1]} onType={(typed) => setLines([lines[0], typed])} />
        </FieldGroup>
        <FieldGroup legend="Ending">
          <TextField id="example-ending" label="Last line" value={ending} onType={setEnding} />
        </FieldGroup>
        <StatusLine className="visually-hidden" says={said} />
      </Step>
      <Step number={2} id="step-size" title="Choose the size">
        <Choice
          label="Size"
          help="Large is sharper. Small is quicker to make."
          options={[
            { id: 'large', name: 'Large' },
            { id: 'small', name: 'Small' },
          ]}
          chosen={size}
          onChoose={setSize}
        />
      </Step>
    </>
  )
}

/** Which form of the page is shown. */
export interface GalleryProps {
  /** The page as a tool with the least draws it: no logo, one language, and no address for better wording. */
  readonly plain: boolean
  /** The language the page opens in. */
  readonly opensIn: LanguageTag
  /** A language chosen waits for the event `gallery-language` that names it, as a tool's does while its words are on their way. */
  readonly isHeld: boolean
}

/** The page. */
export function Gallery({ plain, opensIn, isHeld }: GalleryProps) {
  const [shown, setShown] = useState(opensIn)
  const showLater = (tag: LanguageTag) => {
    const show = (event: Event) => {
      if (!(event instanceof CustomEvent) || event.detail !== tag) return
      window.removeEventListener('gallery-language', show)
      setShown(tag)
    }
    window.addEventListener('gallery-language', show)
  }
  useLayoutEffect(() => {
    document.documentElement.lang = shown
  }, [shown])
  const words = WORDS[shown]
  return (
    <PageFrame
      skipLink={words.skipLink}
      bandClass={BAND}
      header={
        <>
          {!plain && <ExampleLogo />}
          <LanguageSwitcher
            label={words.languageLabel}
            offered={plain ? [shown] : OFFERED}
            shown={shown}
            switched={words.switched}
            onSwitch={isHeld ? showLater : setShown}
          />
        </>
      }
      footer={
        <p className="version" lang={DEFAULT_LANGUAGE}>
          Page kit, for testing only
        </p>
      }
    >
      {words.machine !== null && (
        <MachineNote
          title={words.machine.title}
          text={words.machine.text}
          feedback={
            plain
              ? null
              : {
                  words: words.machine.link,
                  address: FEEDBACK_ADDRESS,
                  subject: `Page kit translation: ${LANGUAGE_NAMES[shown]}`,
                }
          }
        />
      )}
      <div lang={DEFAULT_LANGUAGE}>
        <Heading className="page-title">Page kit</Heading>
        <div className="lede">
          <p>
            The parts the video tools share, each in every state it has. This page is opened by the
            accessibility checks alone.
          </p>
          <p>The frame is around it: the skip link, the two bands and this column.</p>
        </div>
        <Section>
          <Heading className="gallery-heading">Notices</Heading>
          <Notice kind="info" title="This is worth knowing.">
            <p>A fact about the page, with nothing to do.</p>
          </Notice>
          <Notice kind="success" title="The example is ready." />
          <Notice kind="warning" title="Check the example before you use it.">
            <p>It was made before your latest changes.</p>
            <p>Make it again to bring them in.</p>
          </Notice>
          <Notice kind="error" title="The example could not be made.">
            <p>Try again. Nothing you typed was lost.</p>
          </Notice>
        </Section>
        <Section>
          <Heading className="gallery-heading">A question before something is let go</Heading>
          <StartAgain />
        </Section>
        <Section>
          <Heading className="gallery-heading">Steps and fields</Heading>
          <ExampleForm />
        </Section>
      </div>
    </PageFrame>
  )
}

/**
 * The parts shown one at a time, at `?part=` with the name each has here (UVT-25, stage 5). Each has a section in
 * `parts/`, a style sheet in `../styles/parts/` and its declarations in `tests/a11y/page-kit/`, all under its name, so
 * two builders never write the same file; `mends`, which draws rules of the page's own styles, has no sheet.
 */
export const PARTS: Readonly<Record<string, { readonly title: string; readonly Proof: ComponentType<PartProps> }>> = {
  checkbox: { title: 'Checkbox', Proof: CheckboxProof },
  'progress-bar': { title: 'Progress bar', Proof: ProgressBarProof },
  'text-area': { title: 'Text area', Proof: TextAreaProof },
  select: { title: 'Select', Proof: SelectProof },
  'text-field': { title: 'Two-line field', Proof: TextFieldProof },
  disclosure: { title: 'Opening panel', Proof: DisclosureProof },
  'help-tip': { title: 'Help tip', Proof: HelpTipProof },
  dialog: { title: 'Dialog', Proof: DialogProof },
  'report-dialog': { title: 'Problem report', Proof: ReportDialogProof },
  'file-picker': { title: 'File picker', Proof: FilePickerProof },
  'trim-range': { title: 'Trim range', Proof: TrimRangeProof },
  choice: { title: 'Choice', Proof: ChoiceProof },
  mends: { title: 'Mends', Proof: MendsProof },
}

/** Which part is shown alone. */
export interface PartAloneProps extends PartProps {
  readonly name: string
}

/**
 * One part alone under its name: no band, switcher or skip link, so nothing but the part's own takes focus, as the
 * gate's walk of an open dialog needs. A section's own headings begin a level below it.
 */
export function PartAlone({ name, query }: PartAloneProps) {
  const part = PARTS[name]
  if (part === undefined) throw new Error(`the proof page has no part named ${name}`)
  const { title, Proof } = part
  useLayoutEffect(() => {
    document.title = `${title}: page kit`
  }, [title])
  return (
    <main id="main" className="main">
      <Heading className="page-title">{title}</Heading>
      <Section>
        <Proof query={query} />
      </Section>
    </main>
  )
}
