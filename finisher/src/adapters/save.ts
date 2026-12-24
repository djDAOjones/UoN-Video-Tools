/**
 * The Finisher's own part of a save: what the file is called, and what the
 * file picker is told. The save itself is `shared/media/save.ts` (VH-250).
 */

import type { PickerSettings } from '../../../shared/media/save'
import { PICKER_CREATED_WITHIN_MS } from '../config/thresholds'
import { t } from '../i18n'

/**
 * Asked for when Save is pressed, never before: the words are the page's
 * language's at that moment (VH-105).
 *
 * @returns What the picker calls the file, and how recent an empty file at the
 *   destination must be to be the one the picker made.
 */
export function pickerSettings(): PickerSettings {
  return { description: t().save.pickerDescription, createdWithinMs: PICKER_CREATED_WITHIN_MS }
}

/**
 * A filename derived from the source's.
 *
 * Keeps the user's own name so they can recognise the result, and marks it so
 * it cannot be confused with the original — which this tool never modifies,
 * but which sits in the same folder. The mark says what the job did: a video
 * with no branding in it is not "(branded)" (U-24), and a silent one with
 * none was not levelled either (Codex review of VH-114). `branded` is what
 * the file carries — a closing that could not be loaded, or an opening
 * should VH-23 return, counts as it landed, not as it was asked for (VH-123).
 */
export function suggestedFileName(
  sourceName: string,
  job: { readonly branded: boolean; readonly sound: boolean } = { branded: true, sound: true },
): string {
  const { save } = t()
  const withoutExtension = sourceName.replace(/\.[^./\\]+$/, '')
  // The user's own stem, kept exactly; the mark is the page's language's,
  // decided when Save is pressed (VH-105).
  const stem = withoutExtension.trim() || save.stem
  const mark = job.branded ? save.marks.branded : job.sound ? save.marks.levelled : save.marks.converted
  return save.fileName({ stem, mark })
}
