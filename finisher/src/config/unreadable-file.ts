/**
 * What an unreadable file's error says, by its reason (VH-105, VH-250).
 *
 * This tool's words: they name the formats it accepts and what it is for, so
 * the shared reader takes them as a setting. The page shows its own sentence
 * for each reason, in the page's language (`core/interface/failure-text.ts`);
 * these are the English the logs keep.
 */

import type { UnreadableReason } from '../../../shared/core/media/unreadable-file'

export const UNREADABLE_FILE_MESSAGES: Readonly<Record<UnreadableReason, string>> = {
  'not-a-video':
    'This file could not be read as a video. It may not be a video file, or it may be damaged. A video file’s name usually ends .mp4, .mov, .mkv, or .webm.',
  'sound-only':
    'This file has sound but no video. This tool adds branding to a video, so it needs a file with a picture.',
  'no-tracks':
    'No video or sound was found in this file. It may be incomplete, or it may have been saved incorrectly.',
}
