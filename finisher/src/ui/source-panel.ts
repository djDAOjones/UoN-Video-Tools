/**
 * Draws what the file is and what the new one will not carry, or why the file
 * could not be read. The decisions and the words are
 * `src/core/interface/source-panel.ts`'s.
 */

import type { SourceReport } from '../../../shared/core/media/source-report'
import type { FailureText } from '../core/interface/failure-text'
import { buildLosses, buildRows } from '../core/interface/source-panel'
import { sentenceGap, t } from '../i18n'
import { notification } from './notification'

/**
 * Replaces `container`'s contents with the rendered report.
 *
 * Losses first and always in view; then the facts, in a native disclosure
 * that starts closed (VH-87). Rebuilt on every call, so a new file always
 * starts with it closed rather than inheriting the last file's state — a
 * repaint for a change of language passes `open` to keep it as it was.
 */
export function renderSourceReport(
  container: HTMLElement,
  report: SourceReport,
  options: { readonly open?: boolean } = {},
): void {
  container.replaceChildren()

  const losses = buildLosses(report)
  if (losses.length > 0) {
    // The same component the sound warnings use: one visual language for
    // "worth knowing before you start", whichever part of the file it is about.
    container.append(notification({ kind: 'warning', title: t().source.lossesTitle, items: losses }))
  }

  const disclosure = document.createElement('details')
  disclosure.className = 'disclosure'
  disclosure.open = options.open ?? false
  const summary = document.createElement('summary')
  summary.className = 'disclosure-summary'
  summary.textContent = t().source.properties
  disclosure.append(summary)

  const list = document.createElement('dl')
  list.className = 'facts'

  for (const row of buildRows(report)) {
    const term = document.createElement('dt')
    term.textContent = row.term

    const detail = document.createElement('dd')
    detail.textContent = row.detail

    if (row.note) {
      const note = document.createElement('span')
      note.className = 'fact-note'
      note.textContent = row.note
      detail.append(note)
    }

    list.append(term, detail)
  }

  disclosure.append(list)
  container.append(disclosure)
}

/**
 * Replaces `container`'s contents with a readable failure: what happened,
 * then that the original is safe and what to do next — once each (VH-110,
 * spec 9.2). The sentences are `core/interface/failure-text.ts`'s, so the next step fits
 * the cause rather than always being "choose a different one".
 *
 * @returns The notification, so focus can be handed to it (VH-111).
 */
export function renderSourceError(container: HTMLElement, text: FailureText): HTMLElement {
  container.replaceChildren()
  const failure = notification({
    kind: 'error',
    title: text.what,
    lines: [[t().failure.originalUnchanged, text.next].join(sentenceGap())],
  })
  container.append(failure)
  return failure
}
