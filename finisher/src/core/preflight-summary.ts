/** The Finisher's measurements and warnings alongside the shared verdict (spec §7.3). */

import type { CapabilityReport, EncodeSupport } from '../../../shared/core/media/capability-report'
import type { ContentClass } from '../../../shared/core/media/content-class'
import type { PreflightVerdict } from '../../../shared/core/media/preflight'
import type { AudioWarning } from '../audio/warnings'
import type { OutputShape, PresetId } from '../config/presets'
import type { ProbeResult } from './job-time'

/** Everything pre-flight found, as one value the UI can render. */
export interface PreflightSummary {
  readonly presetId: PresetId
  readonly capability: CapabilityReport
  readonly encode: EncodeSupport
  readonly probe: ProbeResult
  readonly verdict: PreflightVerdict
  readonly shape: OutputShape
  /**
   * What the picture was measured to be mostly made of (spec 6.2, VH-19).
   * `unknown` unless the smaller output was asked for and the measurement
   * was decisive: it is the only output the class changes, and `unknown`
   * keeps the safer, camera budget. {@link shape} was built with it.
   */
  readonly contentClass: ContentClass
  readonly projectedOutputBytes: number
  /**
   * Spec 5.4 audio-quality warnings. Advisory, shown before processing, and
   * never a reason to stop — which is why they sit beside the verdict rather
   * than inside it.
   */
  readonly audioWarnings: readonly AudioWarning[]
  /**
   * The length the job will make of the part kept, in seconds: from its start,
   * on frame edges, to where the later track's content really ends, without
   * the card or the closing, as the spec words the running time (VH-215).
   * Submission's card and the line under its fields print it, for this
   * verdict's file, trim and preset only. `null` when no finite length can be
   * known, and then no card is drawn.
   */
  readonly madeSeconds: number | null
}
