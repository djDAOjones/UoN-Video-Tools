import { TruePeakDetector as SharedTruePeakDetector } from '../../../shared/core/audio/truepeak'
import { WARNING_THRESHOLDS } from '../config/audio'

/** The EBU Tech 3341 harness supplies only the channel count. Spec §5.4 sets the clipping level. */
export class TruePeakDetector extends SharedTruePeakDetector {
  constructor(channelCount: number) {
    super(channelCount, WARNING_THRESHOLDS.clippingDbtp)
  }
}
