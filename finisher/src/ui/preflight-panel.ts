/** Draws the pre-flight verdict; its words are `src/core/interface/preflight-panel.ts`'s. */

import type { PreflightOutcome } from '../../../shared/core/media/preflight'
import { verdictText, type BlockContext } from '../core/interface/preflight-panel'
import type { PreflightSummary } from '../core/preflight-summary'
import { notification, type NotificationKind } from './notification'

/** Replaces `container` with the rendered verdict. */
export function renderPreflight(
  container: HTMLElement,
  summary: PreflightSummary,
  context?: BlockContext,
): void {
  container.replaceChildren()

  const text = verdictText(summary, context)
  container.append(
    notification({ kind: VERDICT_KIND[summary.verdict.outcome], title: text.heading, lines: text.lines }),
  )
}

/** Spec 7.3's outcomes on the notification's kinds: a block is an error, the rest a warning or a go. */
const VERDICT_KIND: Record<PreflightOutcome, NotificationKind> = {
  proceed: 'success',
  warn: 'warning',
  discourage: 'warning',
  block: 'error',
}
