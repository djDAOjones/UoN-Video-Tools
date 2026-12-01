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

import type { Edition } from './edition-build'

/** The video-type switch's sides, by their `value`, in the page's order. */
const SEGMENT = (value: string): RegExp =>
  new RegExp(
    `\\n[ \\t]*<label class="segment">\\s*<input type="radio" name="video-kind" value="${value}"[^>]*/>\\s*<span[^>]*>[^<]*</span>\\s*</label>`,
    'g',
  )

/** `html` with `pattern`'s one match replaced by `to`, or an error naming the marker. */
function once(html: string, pattern: string | RegExp, to: string): string {
  const matches =
    typeof pattern === 'string'
      ? html.split(pattern).length - 1
      : [...html.matchAll(new RegExp(pattern.source, 'g'))].length
  if (matches !== 1) {
    throw new Error(
      `edition-html: expected one ${String(pattern)} in index.html, found ${matches}`,
    )
  }
  return html.replace(pattern, () => to)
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
 */
export function editionHtml(html: string, edition: Edition): string {
  if (edition === 'staff') {
    let page = once(html, SEGMENT('submission'), '')
    page = once(page, SEGMENT('other'), '')
    return once(
      page,
      '<fieldset class="segmented video-kind" id="video-kind"',
      '<fieldset class="segmented video-kind" id="video-kind" hidden',
    )
  }
  let page = once(html, SEGMENT('staff'), '')
  // Unchanged, but required: a page without Other video stops the build.
  page = once(
    page,
    'name="video-kind" value="other" autocomplete="off"',
    'name="video-kind" value="other" autocomplete="off"',
  )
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
