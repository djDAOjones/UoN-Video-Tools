/**
 * The shared file reader with this tool's formats, rates, limits and words
 * (VH-250 step 5).
 *
 * One place, because every caller must read with the same list: a reader that
 * accepts more than the pipeline can process would let a file through
 * inspection only to fail later. The formats are Mediabunny's own objects,
 * which `src/config/` may not reach, so they are named here.
 */

import {
  MatroskaInputFormat,
  Mp4InputFormat,
  QuickTimeInputFormat,
  WebMInputFormat,
  type Input,
} from 'mediabunny'

import type { SourceReport } from '../../../shared/core/media/source-report'
import {
  inspectFile as inspectWith,
  openInput as openWith,
  type InspectSettings,
} from '../../../shared/media/inspect'
import { STANDARD_FRAME_RATES } from '../config/presets'
import { MATROSKA_CUT_SETTINGS } from '../config/thresholds'
import { UNREADABLE_FILE_MESSAGES } from '../config/unreadable-file'

/**
 * The containers this tool accepts, rather than Mediabunny's `ALL_FORMATS`,
 * which would add roughly 300 kB to the worker for containers no lecture
 * recording arrives in.
 *
 * This covers what the sources in spec section 2 actually produce: Teams,
 * Zoom, PowerPoint, QuickTime and OBS all write MP4, MOV, MKV or WebM.
 */
export const ACCEPTED_FORMATS = [
  new Mp4InputFormat(),
  new QuickTimeInputFormat(),
  new MatroskaInputFormat(),
  new WebMInputFormat(),
]

const INSPECT_SETTINGS: InspectSettings = {
  formats: ACCEPTED_FORMATS,
  standardFrameRates: STANDARD_FRAME_RATES,
  matroskaCut: MATROSKA_CUT_SETTINGS,
  unreadableMessages: UNREADABLE_FILE_MESSAGES,
}

/** Opens a file for reading with the formats this tool accepts. */
export function openInput(file: Blob): Input {
  return openWith(file, ACCEPTED_FORMATS)
}

/**
 * Reads what a file is, with this tool's settings: the shared `inspectFile`,
 * whose errors and options are its own.
 */
export function inspectFile(
  file: Blob,
  options?: Parameters<typeof inspectWith>[2],
): Promise<SourceReport> {
  return inspectWith(file, INSPECT_SETTINGS, options)
}
