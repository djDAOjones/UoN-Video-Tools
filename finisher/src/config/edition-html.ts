/**
 * Each edition's page as it opens, written into its built `index.html`
 * (VH-129): before any script runs, so the first paint, a page whose script
 * fails, and `check-build` all see the edition's own controls.
 *
 * `index.html` holds every edition's controls, as the staff edition's page
 * opens; the student's is rewritten from it here. Each change is made at a
 * marker that must occur exactly once, so an edit to the page that moves one
 * stops the build rather than quietly shipping the staff edition's controls.
 *
 * Node-safe, with no `__EDITION__`: `vite.config.ts` imports it, and Vitest
 * tests it as text.
 */

import { enGB } from '../i18n/en-GB'
import { EDITION_ADDRESSES, EDITION_NAMES, type Edition } from './edition-build'

/** The video-type switch's sides, by their `value`, in the page's order. */
const SEGMENT = (value: string): RegExp =>
  new RegExp(
    `\\n[ \\t]*<label class="segment">\\s*<input type="radio" name="video-kind" value="${value}"[^>]*/>\\s*<span[^>]*>[^<]*</span>\\s*</label>`,
    'g',
  )

/** A footer help link's whole list item, by the link's id. */
const HELP_ITEM = (id: string): RegExp =>
  new RegExp(`\\n[ \\t]*<li>\\s*<a class="footer-contact-link" id="${id}"[^>]*>[^<]*</a>\\s*</li>`, 'g')

/** The staff footer's group that links to the student edition, comment, heading and link. */
const STUDENT_EDITION_GROUP =
  /\n[ \t]*<!-- VH-129: staff edition only[\s\S]*?-->\s*<h3 data-i18n="footer\.groups\.students">[^<]*<\/h3>\s*<p class="student-edition-entry">\s*<a [^>]*id="student-edition-link"[^>]*>[^<]*<\/a>\s*<\/p>/g

/** A paragraph of the statement, by its `data-i18n` key's section and name. */
const STATEMENT = (section: string, key: string): RegExp =>
  new RegExp(`\\n[ \\t]*<p data-i18n="statement\\.${section}\\.${key}">[^<]*</p>`, 'g')

/** A student statement's sentence in place of what its page has not had, with its comment. */
const PENDING = (section: string): RegExp =>
  new RegExp(
    `\\n[ \\t]*<!-- VH-129: the student edition's in place[\\s\\S]*?-->\\s*<p data-i18n="statement\\.${section}\\.pending">[^<]*</p>`,
    'g',
  )

/** The statement's first sentence in English, its edition's name and Xerte page filled. */
export function coversSentence(edition: Edition): string {
  return enGB.statement.covers[edition].replace('{site}', EDITION_ADDRESSES[edition])
}

/** `html` unchanged, or an error naming the marker unless `pattern` occurs exactly once. */
function present(html: string, pattern: string | RegExp): string {
  const matches =
    typeof pattern === 'string'
      ? html.split(pattern).length - 1
      : [...html.matchAll(new RegExp(pattern.source, 'g'))].length
  if (matches !== 1) {
    throw new Error(
      `edition-html: expected one ${String(pattern)} in index.html, found ${matches}`,
    )
  }
  return html
}

/** `html` with `pattern`'s one match replaced by `to`, or an error naming the marker. */
function once(html: string, pattern: string | RegExp, to: string): string {
  return present(html, pattern).replace(pattern, () => to)
}

/** The app's own page, as Vite names it: the one page an edition rewrites. */
export const APP_PAGE_PATH = '/index.html'

/**
 * Any page Vite serves or builds, as `edition` opens it: the app's page
 * rewritten by {@link editionHtml}, every other page (the acceptance harness,
 * the spikes, served by the dev server) left as it is (codex-8).
 */
export function editionHtmlFor(html: string, path: string, edition: Edition): string {
  return path === APP_PAGE_PATH ? editionHtml(html, edition) : html
}

/**
 * The page as `edition` opens it.
 *
 * The staff edition (answer 5): no switch, staff videos only — the switch's
 * group is hidden and keeps only its staff side, checked, so the page's
 * script reads one side and never shows a choice of one.
 *
 * The student edition (answers 3, 4 and 7): Coursework submission or Other
 * video, Coursework first and checked; "Internal use only" ticked and locked;
 * the output on Smaller file. The closing's type is Cut in both, as the page
 * already opens.
 *
 * Both (answers 6 and 8, criteria 9 and 11): the edition's name in the
 * `<title>` and the heading, the heading bound to its own key; only the
 * edition's own help link; the link to the student edition on the staff page
 * only; the statement's first sentence, its name and page; its compliance
 * and testing as each page has had them: the staff page's assessment, WAVE
 * check, checks by hand and automated walk, the student page's sentences that
 * it has had none of them yet.
 */
export function editionHtml(html: string, edition: Edition): string {
  return edition === 'staff' ? staffControls(named(html, edition)) : studentControls(named(html, edition))
}

/** The name, the help link and the link to the student edition, as `edition` has them. */
function named(html: string, edition: Edition): string {
  const name = EDITION_NAMES[edition]
  let page = once(html, '<title>UoN Video Finisher</title>', `<title>${name}</title>`)
  page = once(
    page,
    '<h1 class="page-title" data-i18n="app.title">UoN Video Finisher</h1>',
    `<h1 class="page-title" data-i18n="app.title.${edition}">${name}</h1>`,
  )
  // The statement's first sentence, its name and page, before any script
  // paints it again in the page's language.
  page = once(
    page,
    '<p id="statement-covers"></p>',
    `<p id="statement-covers">${coversSentence(edition)}</p>`,
  )
  if (edition === 'staff') {
    page = present(page, STATEMENT('compliance', 'text'))
    page = once(page, PENDING('compliance'), '')
    page = present(page, '<p id="statement-wave"></p>')
    page = present(page, STATEMENT('testing', 'manual'))
    page = present(page, STATEMENT('testing', 'walk'))
    page = once(page, PENDING('testing'), '')
    page = present(page, HELP_ITEM('contact-creators'))
    page = once(page, HELP_ITEM('contact-self-service'), '')
    // Unchanged, but required: a staff page without the link stops the build.
    return present(page, STUDENT_EDITION_GROUP)
  }
  // Criterion 9: the student statement claims no check its page has not had.
  // Its compliance not yet assessed, and its review to come, as its painter says.
  page = once(page, STATEMENT('compliance', 'text'), '')
  page = present(page, PENDING('compliance'))
  page = once(page, /\n[ \t]*<p id="statement-wave"><\/p>/g, '')
  page = once(page, STATEMENT('testing', 'manual'), '')
  page = once(page, STATEMENT('testing', 'walk'), '')
  page = present(page, PENDING('testing'))
  page = present(page, HELP_ITEM('contact-self-service'))
  page = once(page, HELP_ITEM('contact-creators'), '')
  return once(page, STUDENT_EDITION_GROUP, '')
}

/** The staff edition's controls (answer 5). */
function staffControls(html: string): string {
  let page = once(html, SEGMENT('submission'), '')
  page = once(page, SEGMENT('other'), '')
  return once(
    page,
    '<fieldset class="segmented video-kind" id="video-kind"',
    '<fieldset class="segmented video-kind" id="video-kind" hidden',
  )
}

/** The student edition's controls (answers 3, 4 and 7). */
function studentControls(html: string): string {
  let page = once(html, SEGMENT('staff'), '')
  // Unchanged, but required: a page without Other video stops the build.
  page = present(page, 'name="video-kind" value="other" autocomplete="off"')
  page = once(
    page,
    'name="video-kind" value="submission" autocomplete="off"',
    'name="video-kind" value="submission" checked autocomplete="off"',
  )
  page = once(page, 'id="closing-internal"', 'id="closing-internal" checked disabled')
  page = once(
    page,
    'name="preset" value="best" checked autocomplete="off"',
    'name="preset" value="best" autocomplete="off"',
  )
  return once(
    page,
    'name="preset" value="smaller" autocomplete="off"',
    'name="preset" value="smaller" checked autocomplete="off"',
  )
}
