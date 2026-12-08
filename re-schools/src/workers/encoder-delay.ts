/**
 * The sound encoder's delay, measured (UVT-12). An AAC encoder starts with a
 * run of priming samples that players do not skip, so everything after it is
 * heard late: 44 ms from Chrome's encoder on a Mac, more than a frame. The
 * pipeline moves the picture later by the same amount, so the two stay in
 * step and no sound is cut. The Video Finisher measures and compensates the
 * same way (its VH-55); this is this tool's own probe.
 */
import { AudioSample, AudioSampleSink, AudioSampleSource, BlobSource, BufferTarget, Input, MP4, Mp4OutputFormat, Output, type AudioEncodingConfig } from 'mediabunny'

import { DELAY_PROBE } from '../config/media'
import { burstSeconds } from '../core/burst'

/**
 * Encode a burst at a known time, decode it back, and report how far it moved.
 *
 * @param config - The encoder's settings, as the video's sound will use.
 * @param sampleRate - The sound's sample rate.
 * @returns The delay in seconds; 0 when it could not be measured, which leaves the picture where it was.
 */
export async function measureEncoderDelaySeconds(config: AudioEncodingConfig, sampleRate: number): Promise<number> {
  try {
    const target = new BufferTarget()
    const output = new Output({ format: new Mp4OutputFormat({ fastStart: false }), target })
    const source = new AudioSampleSource(config)
    output.addAudioTrack(source)
    await output.start()

    const frames = Math.round(sampleRate * DELAY_PROBE.seconds)
    const burstStart = Math.round(sampleRate * DELAY_PROBE.burstAtSeconds)
    const burstEnd = burstStart + Math.round(sampleRate * DELAY_PROBE.burstSeconds)
    // Planar stereo: the left channel's frames, then the right's.
    const data = new Float32Array(frames * 2)
    data.fill(DELAY_PROBE.burstLevel, burstStart, burstEnd)
    data.fill(DELAY_PROBE.burstLevel, frames + burstStart, frames + burstEnd)
    const probe = new AudioSample({ data, format: 'f32-planar', numberOfChannels: 2, sampleRate, timestamp: 0 })
    try {
      await source.add(probe)
    } finally {
      probe.close()
    }
    await output.finalize()
    if (target.buffer === null) return 0

    const input = new Input({ formats: [MP4], source: new BlobSource(new Blob([target.buffer])) })
    try {
      const track = await input.getPrimaryAudioTrack()
      if (track === null) return 0
      for await (const decoded of new AudioSampleSink(track).samples()) {
        try {
          const plane = new Float32Array(decoded.numberOfFrames)
          decoded.copyTo(plane, { planeIndex: 0, format: 'f32-planar' })
          // By the time each piece is presented at, not by counting from the first.
          const heardAt = burstSeconds(decoded.timestamp, decoded.sampleRate, plane, DELAY_PROBE.foundAboveLevel)
          if (heardAt !== null) {
            const delay = heardAt - burstStart / sampleRate
            return delay > 0 && delay <= DELAY_PROBE.maxDelaySeconds ? delay : 0
          }
        } finally {
          decoded.close()
        }
      }
      return 0
    } finally {
      input.dispose()
    }
  } catch {
    // Unmeasured is uncompensated, not broken: the known small offset stays.
    return 0
  }
}
