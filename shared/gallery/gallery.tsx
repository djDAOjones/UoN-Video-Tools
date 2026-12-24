/**
 * The page kit's proof page (UVT-25): each part of `shared/ui/` in every state
 * it has, for the accessibility gate to open (`tests/a11y/project.mjs`). No
 * tool links to it and no deploy publishes it.
 */

import { Heading } from '@carbon/react'

import { PageFrame } from '../ui/page-frame'

/** The class `roles.css` re-assigns the colour roles on. */
const BAND = 'gallery-band'

/** A stand-in for a tool's logo, drawn inline so its shapes are measured against the band (WCAG 1.4.11). */
function ExampleLogo() {
  return (
    <svg className="brand-logo" viewBox="0 0 96 32" role="img" aria-label="Example logo">
      <path fill="currentColor" d="M0 0h32v32H0zM48 0l16 32H32zM80 0a16 16 0 1 1 0 32 16 16 0 0 1 0-32z" />
    </svg>
  )
}

/** Which form of the page is shown. */
export interface GalleryProps {
  /** The frame with nothing in its header band, as a tool without a logo draws it. */
  readonly plain: boolean
}

/** The page. */
export function Gallery({ plain }: GalleryProps) {
  return (
    <PageFrame
      skipLink="Skip to main content"
      bandClass={BAND}
      header={plain ? null : <ExampleLogo />}
      footer={<p className="version">Page kit, for testing only</p>}
    >
      <Heading className="page-title">Page kit</Heading>
      <div className="lede">
        <p>
          The parts the video tools share, each in every state it has. This page is opened by the
          accessibility checks alone.
        </p>
        <p>The frame is around it: the skip link, the two bands and this column.</p>
      </div>
    </PageFrame>
  )
}
