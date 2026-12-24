import {
  AudioAnalyser as SharedAudioAnalyser,
  type AudioAnalyserOptions,
} from '../../../shared/core/audio/analyse'
import { WARNING_THRESHOLDS } from '../config/audio'

/** Spec §5.2 step 1 uses the §5.4 clipping level for every pass, including the EBU harness. */
export class AudioAnalyser extends SharedAudioAnalyser {
  constructor({ sampleRate, channelCount }: Omit<AudioAnalyserOptions, 'clippingDbtp'>) {
    super({ sampleRate, channelCount, clippingDbtp: WARNING_THRESHOLDS.clippingDbtp })
  }
}
