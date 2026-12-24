/**
 * The page kit's proof page (UVT-25): each part of `shared/ui/` in every state
 * it has, for the accessibility gate to open (`tests/a11y/project.mjs`). No
 * tool links to it and no deploy publishes it.
 */

import { Button, Heading, Section } from '@carbon/react'
import { useLayoutEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'

import { DEFAULT_LANGUAGE, LANGUAGE_NAMES, type LanguageTag } from '../core/language/languages'
import { LanguageSwitcher } from '../ui/language-switcher'
import { MachineNote } from '../ui/machine-note'
import { Notice } from '../ui/notice'
import { PageFrame } from '../ui/page-frame'
import { Question } from '../ui/question'
import { StatusLine } from '../ui/status-line'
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
      </div>
    </PageFrame>
  )
}
