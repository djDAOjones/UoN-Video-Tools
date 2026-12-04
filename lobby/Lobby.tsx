// The lobbies (UVT-11), the markup's one source: a staff and a student lobby,
// each for its homes (lobby/tools.ts), in the UoN look as the Finisher draws
// it, from the mock-up the owner approved on 2026-12-04. It is rendered to
// static HTML at build time by scripts/build-lobby.mjs, which inlines the
// styles and the logo, so each lobby is one file. The logo is drawn inline in
// the band's text colour, white on the blue, so its contrast can be measured. The page ships no script, so
// it registers no service worker: on the preview, a worker at the top address
// would take over every tool below it (rules, Always). The student lobby names
// nothing of the staff side.
import type { ReactElement } from 'react'
import {
  EDITION_TOOLS,
  HELP_LINKS,
  LOBBY_ADDRESSES,
  TOOLS,
  type Edition,
  type Home,
  type ToolId,
} from './tools'
import { WORDS, toolWords, type LanguageWords } from './words'

/** What the build gives the page. */
export interface LobbyProps {
  /** Which lobby: staff or student. */
  readonly edition: Edition
  /** Where it is served: the preview or Xerte. */
  readonly home: Home
  /** The page's whole style sheet: Carbon's tokens, the brand's, the heading face and the lobby's own. */
  readonly styles: string
  /** The white logo, as one path in its view box: the brand's file's shapes (scripts/build-lobby.mjs). */
  readonly logo: { readonly viewBox: string; readonly path: string }
}

/** The page is rendered in English; the other languages are its words' (lobby/words.ts). */
const PAGE_LANGUAGE = 'en-GB'

/**
 * Carbon's arrow--right icon at 24 px (@carbon/icons-react 11.92.0's ArrowRight),
 * drawn as the clickable tile's cue. It is hidden from assistive technology,
 * the link's name saying where it goes, and a drawing, not a glyph, has no
 * text contrast left for a checker to doubt.
 */
const ARROW_RIGHT = 'M14 4 12.9 5.1 18.9 11.2 2 11.2 2 12.8 18.9 12.8 12.9 18.9 14 20 22 12z'

/** One tool's tile: its name, a link over the whole tile, or "Coming soon" where it has no address here. */
function ToolTile({
  edition,
  home,
  id,
  words,
}: {
  readonly edition: Edition
  readonly home: Home
  readonly id: ToolId
  readonly words: LanguageWords
}): ReactElement {
  const tool = TOOLS[id]
  const href = tool.href[home]
  const { name, text, nameLang } = toolWords(words, edition, id)
  const marks: { readonly text: string; readonly filled: boolean }[] =
    edition === 'staff'
      ? [
          tool.audience === 'staff'
            ? { text: words.staff.staffOnly, filled: true }
            : { text: words.staff.everyone, filled: false },
        ]
      : []
  const soon = href === null
  return (
    <li className={soon ? 'tool tool--soon' : 'tool'}>
      <h2 className="tool-name" lang={nameLang}>
        {href === null ? (
          name
        ) : (
          <a href={href} target="_top">
            {name}
          </a>
        )}
      </h2>
      <p className="tool-text">{text}</p>
      <div className="tool-foot">
        {marks.length > 0 || soon ? (
          <ul className="tool-tags">
            {marks.map((mark) => (
              <li key={mark.text} className={mark.filled ? 'tag tag--filled' : 'tag'}>
                {mark.text}
              </li>
            ))}
            {soon ? <li className="tag tag--soon">{words.common.soon}</li> : null}
          </ul>
        ) : null}
        {soon ? null : (
          <svg className="tool-arrow" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path d={ARROW_RIGHT} />
          </svg>
        )}
      </div>
    </li>
  )
}

/** The whole page, from `<html>` down; the build adds the doctype. */
export function Lobby({ edition, home, styles, logo }: LobbyProps): ReactElement {
  const words = WORDS[PAGE_LANGUAGE]
  const own = edition === 'staff' ? words.staff : words.student
  return (
    <html lang={PAGE_LANGUAGE}>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        {home === 'preview' ? <meta name="robots" content="noindex, nofollow" /> : null}
        <title>{own.title}</title>
        <style dangerouslySetInnerHTML={{ __html: styles }} />
      </head>
      <body>
        <header className="band band--header on-brand-blue">
          <a className="skip-link" href="#main">
            {words.common.skip}
          </a>
          <div className="band-inner">
            <svg
              className="brand-logo"
              viewBox={logo.viewBox}
              role="img"
              aria-label="University of Nottingham"
              lang="en-GB"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path fill="currentColor" fillRule="evenodd" d={logo.path} />
            </svg>
          </div>
        </header>

        <main id="main" className="main" tabIndex={-1}>
          <h1 className="page-title">{own.title}</h1>
          <p className="lede">{own.lede}</p>
          <ul className="tools">
            {EDITION_TOOLS[edition].map((id) => (
              <ToolTile key={id} edition={edition} home={home} id={id} words={words} />
            ))}
          </ul>
          {edition === 'staff' ? (
            <section className="panel" aria-labelledby="share-heading">
              <h2 id="share-heading">{words.staff.shareHeading}</h2>
              <p>{words.staff.shareText}</p>
              <p className="snippet">
                <span className="snippet-text" id="student-lobby-address" lang="en-GB">
                  {LOBBY_ADDRESSES.student}
                </span>
              </p>
            </section>
          ) : null}
        </main>

        <footer className="band band--footer on-brand-blue">
          <div className="band-inner">
            <details className="footer-panel">
              <summary>
                <h2>{words.common.statementSummary}</h2>
              </summary>
              <div>
                {words.common.statement.map((paragraph) => (
                  <p key={paragraph}>{paragraph}</p>
                ))}
              </div>
            </details>
            <div className="footer-help">
              <h2>{words.common.helpHeading}</h2>
              <h3>{words.common.helpQuestion}</h3>
              <ul className="footer-help-list">
                <li>
                  <a
                    className="footer-contact-link"
                    href={HELP_LINKS[edition]}
                    target="_blank"
                    rel="noopener"
                  >
                    {own.help}
                  </a>
                </li>
              </ul>
            </div>
          </div>
        </footer>
      </body>
    </html>
  )
}
