// The lobbies (UVT-11), the markup's one source: a staff and a student lobby,
// each for its homes (lobby/tools.ts), in the UoN look as the Finisher draws
// it, from the mock-up the owner approved on 2026-12-04. It is rendered to
// static HTML at build time by scripts/build-lobby.mjs, which inlines the
// styles and the logo, so each lobby is one file. The logo is drawn inline in
// the band's text colour, white on the blue, so its contrast can be measured.
// The page is rendered in English; its one script, inline (lobby/page-script.ts),
// switches its language, remembers the choice under the key every tool shares
// and copies the student lobby's address. It registers no service worker: on
// the preview, a worker at the top address would take over every tool below
// it (rules, Always). Without the script the page stays in English and every
// link works. The student lobby names nothing of the staff side, its script's
// words included.
import type { ReactElement } from 'react'
import { LANGUAGE_PREFERENCE_KEY } from '../shared/core/language-preference'
import { startLobby, type LobbyScriptData } from './page-script'
import {
  EDITION_TOOLS,
  HELP_LINKS,
  LOBBY_ADDRESSES,
  TOOLS,
  TRANSLATION_FEEDBACK_ADDRESS,
  type Edition,
  type Home,
  type ToolId,
} from './tools'
import {
  LANGUAGES,
  LANGUAGE_NAMES,
  MACHINE_TRANSLATED,
  WORDS,
  pageWords,
  toolWords,
  type LanguageTag,
} from './words'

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

/** The page is rendered in English; its script shows the other languages (lobby/words.ts). */
const PAGE_LANGUAGE: LanguageTag = 'en-GB'

/**
 * A machine-translated page's link for better wording: an email to the
 * Finisher's address, its subject the lobby's English name and the language,
 * as the Finisher's subject is its edition's name and the language. A page in
 * English, written by a person, has none.
 */
function feedbackLink(edition: Edition, tag: LanguageTag): string | null {
  if (!MACHINE_TRANSLATED.includes(tag)) return null
  const subject = `${WORDS[PAGE_LANGUAGE][edition].title} translation: ${LANGUAGE_NAMES[tag]}`
  return `mailto:${TRANSLATION_FEEDBACK_ADDRESS}?subject=${encodeURIComponent(subject)}`
}

/**
 * A script element's text: a function's source called once with its data, as
 * JSON a script element cannot end early or turn into a comment, and that
 * reads the same as JavaScript, the two line separators JSON allows escaped.
 *
 * @param source a function's source, as `toString` gives it
 * @param data what it is called with
 * @returns the element's text
 * @throws {Error} if the source would end its script element or open a comment
 */
export function inlineScript(source: string, data: unknown): string {
  if (/<\/|<!--/.test(source)) throw new Error('the page script holds "</" or "<!--", which would break its element')
  const json = JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029')
  return `(${source})(${json});`
}

/** The page's one script: `startLobby`'s own source, called with this lobby's words in every language. */
function lobbyScript(edition: Edition): string {
  const words: Partial<Record<LanguageTag, Readonly<Record<string, string>>>> = {}
  const feedback: Partial<Record<LanguageTag, string | null>> = {}
  for (const tag of LANGUAGES) {
    words[tag] = pageWords(tag, edition, TRANSLATION_FEEDBACK_ADDRESS)
    feedback[tag] = feedbackLink(edition, tag)
  }
  const data = { key: LANGUAGE_PREFERENCE_KEY, languages: LANGUAGES, words, feedback } as LobbyScriptData
  return inlineScript(startLobby.toString(), data)
}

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
  readonly words: Readonly<Record<string, string>>
}): ReactElement {
  const tool = TOOLS[id]
  const href = tool.href[home]
  const { nameLang } = toolWords(WORDS[PAGE_LANGUAGE], edition, id)
  const name = `tool.${id}.name`
  const marks: { readonly key: string; readonly filled: boolean }[] =
    edition === 'staff' ? [tool.audience === 'staff' ? { key: 'staffOnly', filled: true } : { key: 'everyone', filled: false }] : []
  const soon = href === null
  // A name kept in English in every language has no key: the script leaves it be.
  const nameKey = nameLang === undefined ? name : undefined
  return (
    <li className={soon ? 'tool tool--soon' : 'tool'}>
      <h2 className="tool-name" lang={nameLang} data-text={soon ? nameKey : undefined}>
        {href === null ? (
          words[name]
        ) : (
          <a href={href} target="_top" data-text={nameKey}>
            {words[name]}
          </a>
        )}
      </h2>
      <p className="tool-text" data-text={`tool.${id}.text`}>
        {words[`tool.${id}.text`]}
      </p>
      <div className="tool-foot">
        {marks.length > 0 || soon ? (
          <ul className="tool-tags">
            {marks.map((mark) => (
              <li key={mark.key} className={mark.filled ? 'tag tag--filled' : 'tag'} data-text={mark.key}>
                {words[mark.key]}
              </li>
            ))}
            {soon ? (
              <li className="tag tag--soon" data-text="soon">
                {words.soon}
              </li>
            ) : null}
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
  const words = pageWords(PAGE_LANGUAGE, edition, TRANSLATION_FEEDBACK_ADDRESS)
  return (
    <html lang={PAGE_LANGUAGE}>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        {home === 'preview' ? <meta name="robots" content="noindex, nofollow" /> : null}
        <title>{words.title}</title>
        <style dangerouslySetInnerHTML={{ __html: styles }} />
      </head>
      <body>
        <header className="band band--header on-brand-blue">
          <a className="skip-link" href="#main" data-text="skip">
            {words.skip}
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
            {/* The page language, in the Finisher's segmented look: a button for each language, each named in
                its own, the page's own marked current, and below them what the page now says, seen and heard.
                Shown by the script. */}
            <fieldset className="segmented language-switcher" id="language-switcher" hidden>
              <legend data-text="language">{words.language}</legend>
              <div className="segments">
                {LANGUAGES.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    className="segment"
                    lang={tag}
                    data-language={tag}
                    aria-current={tag === PAGE_LANGUAGE ? 'true' : undefined}
                  >
                    {LANGUAGE_NAMES[tag]}
                  </button>
                ))}
              </div>
              <p className="language-status" id="language-status" role="status" />
            </fieldset>
          </div>
        </header>

        <main id="main" className="main" tabIndex={-1}>
          {/* The Finisher's note on a machine-translated page, in its info form; shown by the script. */}
          <section className="notification" id="machine-note" aria-labelledby="machine-note-title" hidden>
            <p className="notification-title" id="machine-note-title" data-text="machineTitle">
              {words.machineTitle}
            </p>
            <p data-text="machineText">{words.machineText}</p>
            <p>
              <a id="machine-note-link" href={`mailto:${TRANSLATION_FEEDBACK_ADDRESS}`} data-text="machineLink">
                {words.machineLink}
              </a>
            </p>
          </section>
          <h1 className="page-title" data-text="title">
            {words.title}
          </h1>
          <p className="lede" data-text="lede">
            {words.lede}
          </p>
          <ul className="tools">
            {EDITION_TOOLS[edition].map((id) => (
              <ToolTile key={id} edition={edition} home={home} id={id} words={words} />
            ))}
          </ul>
          {edition === 'staff' ? (
            <section className="panel" aria-labelledby="share-heading">
              <h2 id="share-heading" data-text="shareHeading">
                {words.shareHeading}
              </h2>
              <p data-text="shareText">{words.shareText}</p>
              {/* Carbon's single-line code snippet: the address, and a button that copies it, shown by the script. */}
              <p className="snippet">
                <span className="snippet-text" id="student-lobby-address" lang="en-GB">
                  {LOBBY_ADDRESSES.student}
                </span>
                <button type="button" className="button" id="copy-address" data-text="copy" hidden>
                  {words.copy}
                </button>
              </p>
              <p className="copy-status" id="copy-status" role="status" />
            </section>
          ) : null}
        </main>

        <footer className="band band--footer on-brand-blue">
          <div className="band-inner">
            <details className="footer-panel">
              <summary>
                <h2 data-text="statementSummary">{words.statementSummary}</h2>
              </summary>
              <div>
                {WORDS[PAGE_LANGUAGE].common.statement.map((_, index) => (
                  <p key={`statement.${index}`} data-text={`statement.${index}`}>
                    {words[`statement.${index}`]}
                  </p>
                ))}
              </div>
            </details>
            <div className="footer-help">
              <h2 data-text="helpHeading">{words.helpHeading}</h2>
              <h3 data-text="helpQuestion">{words.helpQuestion}</h3>
              <ul className="footer-help-list">
                <li>
                  <a
                    className="footer-contact-link"
                    href={HELP_LINKS[edition]}
                    target="_blank"
                    rel="noopener"
                    data-text="help"
                  >
                    {words.help}
                  </a>
                </li>
              </ul>
            </div>
          </div>
        </footer>
        <script dangerouslySetInnerHTML={{ __html: lobbyScript(edition) }} />
      </body>
    </html>
  )
}
