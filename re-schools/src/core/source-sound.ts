/**
 * The recording's own sound, checked and placed (UVT-12). A decoder may hand
 * back sound at another rate than the file declares (HE-AAC declares half its
 * decoded rate), so the video's sound runs at the rate decoded, and every
 * piece is checked against it before it is placed.
 */
import { AUDIO } from '../config/media'

/**
 * The rate the video's sound runs at.
 *
 * @param declaredRate - The rate the recording's sound track declares, or null where it has no sound.
 * @param decodedRate - The rate its first piece was really decoded at, or null where none was decoded.
 * @returns The decoded rate before the declared one, so the recording's sound is never resampled or misplaced; the fallback where there is no sound.
 */
export function mixSampleRate(declaredRate: number | null, decodedRate: number | null): number {
  return decodedRate ?? declaredRate ?? AUDIO.fallbackSampleRate
}

/**
 * Why a recording's sound cannot be carried into the video.
 *
 * @param channels - The channels the sound has.
 * @param sampleRate - The rate this piece was decoded at.
 * @param mixRate - The rate the video's sound runs at.
 * @returns Words for the user saying what to do, or null when the sound can be used.
 */
export function sourceSoundProblem(channels: number, sampleRate: number, mixRate: number): string | null {
  if (channels > AUDIO.maxSourceChannels) {
    return `This recording’s sound has ${channels} channels. This tool takes mono or stereo sound, so that no voice is lost. Export the recording with stereo sound and choose that.`
  }
  if (sampleRate !== mixRate) {
    return `This recording’s sound changes its sample rate part-way, from ${mixRate} Hz to ${sampleRate} Hz. Export the recording with AAC sound at 48 kHz and choose that.`
  }
  return null
}

/**
 * The output frame a decoded piece of the recording's sound starts at.
 *
 * @param timestampSeconds - The piece's time in the recording.
 * @param trimStartSeconds - Where the part kept starts in the recording.
 * @param windowStartFrame - The output frame the part kept starts at.
 * @param mixRate - The rate the video's sound runs at, and the piece was decoded at.
 */
export function sourceStartFrame(timestampSeconds: number, trimStartSeconds: number, windowStartFrame: number, mixRate: number): number {
  return windowStartFrame + Math.round((timestampSeconds - trimStartSeconds) * mixRate)
}
