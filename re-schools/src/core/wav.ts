/**
 * Reading the tool's own music files (UVT-12): 16-bit PCM WAV, mono or
 * stereo, as the stings are supplied. Not a general WAV reader.
 */

/** Sound as two channels of samples between −1 and 1. */
export interface StereoSound {
  readonly sampleRate: number
  readonly left: Float32Array
  readonly right: Float32Array
}

/** The four characters at an offset, as a chunk's name. */
function tag(view: DataView, offset: number): string {
  let text = ''
  for (let index = 0; index < 4; index += 1) text += String.fromCharCode(view.getUint8(offset + index))
  return text
}

/** WAV's code for uncompressed PCM, and the one sample size read here. */
const PCM_FORMAT = 1
const BITS_PER_SAMPLE = 16
/** A 16-bit sample's full scale. */
const FULL_SCALE = 32768

/**
 * Decode a 16-bit PCM WAV file.
 *
 * @param bytes - The whole file.
 * @returns Its sound in stereo; a mono file's one channel is given to both sides.
 * @throws Error when the file is not 16-bit PCM WAV with one or two channels.
 */
export function parseWav(bytes: ArrayBuffer): StereoSound {
  const view = new DataView(bytes)
  if (view.byteLength < 12 || tag(view, 0) !== 'RIFF' || tag(view, 8) !== 'WAVE') throw new Error('not a WAV file')
  let channels = 0
  let sampleRate = 0
  let offset = 12
  while (offset + 8 <= view.byteLength) {
    const name = tag(view, offset)
    const size = view.getUint32(offset + 4, true)
    const body = offset + 8
    if (name === 'fmt ') {
      if (view.getUint16(body, true) !== PCM_FORMAT || view.getUint16(body + 14, true) !== BITS_PER_SAMPLE) {
        throw new Error('the WAV file is not 16-bit PCM')
      }
      channels = view.getUint16(body + 2, true)
      sampleRate = view.getUint32(body + 4, true)
    } else if (name === 'data') {
      if (channels !== 1 && channels !== 2) throw new Error('the WAV file is not mono or stereo')
      const frames = Math.floor(Math.min(size, view.byteLength - body) / (2 * channels))
      const left = new Float32Array(frames)
      const right = new Float32Array(frames)
      for (let frame = 0; frame < frames; frame += 1) {
        const at = body + frame * 2 * channels
        const first = view.getInt16(at, true) / FULL_SCALE
        left[frame] = first
        right[frame] = channels === 2 ? view.getInt16(at + 2, true) / FULL_SCALE : first
      }
      return { sampleRate, left, right }
    }
    // Chunks are padded to an even length.
    offset = body + size + (size % 2)
  }
  throw new Error('the WAV file holds no sound')
}

/**
 * The same sound at another sample rate, by straight-line interpolation:
 * enough for a few seconds of music under a card, and only used when a
 * recording's rate differs from the music's.
 */
export function resample(sound: StereoSound, sampleRate: number): StereoSound {
  if (sound.sampleRate === sampleRate) return sound
  const frames = Math.floor((sound.left.length * sampleRate) / sound.sampleRate)
  const step = sound.sampleRate / sampleRate
  const stretch = (from: Float32Array): Float32Array => {
    const to = new Float32Array(frames)
    for (let frame = 0; frame < frames; frame += 1) {
      const at = frame * step
      const before = Math.floor(at)
      const share = at - before
      const a = from[before] ?? 0
      const b = from[before + 1] ?? a
      to[frame] = a + (b - a) * share
    }
    return to
  }
  return { sampleRate, left: stretch(sound.left), right: stretch(sound.right) }
}
