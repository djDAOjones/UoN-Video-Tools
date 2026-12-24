/**
 * The limiter's one hard promise: the output never exceeds -2.0 dBTP. That is
 * what makes the ceiling in spec 5.1 a guarantee rather than an aspiration,
 * and what leaves room for the lossy re-encode EchoVideo and YouTube apply.
 */

import { describe, expect, it } from 'vitest'

import { TruePeakLimiter } from '../../../shared/core/audio/limiter'
import { concat, tone } from '../../../shared/core/audio/test/signals'
import { ENCODE_TRUE_PEAK_HEADROOM_DB, LIMITER, TRUE_PEAK_CEILING_DBTP } from '../config/audio'

const SAMPLE_RATE = 48000
const CEILING = LIMITER.ceilingDbtp

function limit(channels: Float32Array[], chunkFrames = 1024): Float32Array[] {
  const limiter = new TruePeakLimiter(SAMPLE_RATE, channels.length, LIMITER)
  const copies = channels.map((c) => c.slice())
  for (let offset = 0; offset < copies[0]!.length; offset += chunkFrames) {
    const end = Math.min(offset + chunkFrames, copies[0]!.length)
    limiter.process(copies.map((c) => c.subarray(offset, end)))
  }
  const tail = limiter.flush()
  return copies.map((c, ch) => {
    const out = new Float32Array(c.length + tail[ch]!.length)
    out.set(c, 0)
    out.set(tail[ch]!, c.length)
    return out
  })
}

describe('true-peak limiter', () => {
  it('targets a working ceiling below the ceiling the file must meet', () => {
    // The limiter is not the last thing that touches the signal: AAC is. A
    // stream limited to exactly the published ceiling decodes above it, which
    // is how four of four real lectures breached criterion 2 while the limiter
    // was doing exactly what it said (VH-50).
    expect(CEILING).toBeLessThan(TRUE_PEAK_CEILING_DBTP)
    expect(CEILING).toBeCloseTo(TRUE_PEAK_CEILING_DBTP - ENCODE_TRUE_PEAK_HEADROOM_DB, 9)
  })

  it('recovers after a loud passage instead of holding the level down', () => {
    // A burst, then quiet. Without a release the quiet part would stay ducked.
    const signal = concat(
      tone({
        sampleRate: SAMPLE_RATE,
        seconds: 0.3,
        frequency: 997,
        peakDbfs: -20,
        channelCount: 1,
      }),
      tone({ sampleRate: SAMPLE_RATE, seconds: 0.2, frequency: 997, peakDbfs: 0, channelCount: 1 }),
      tone({
        sampleRate: SAMPLE_RATE,
        seconds: 0.5,
        frequency: 997,
        peakDbfs: -20,
        channelCount: 1,
      }),
    )
    const limited = limit(signal)

    // 200 ms after the burst ends — four release time constants — the quiet
    // material should be back to its own level.
    const wellAfter = Math.round(SAMPLE_RATE * 0.72)
    let peak = 0
    for (let i = wellAfter; i < wellAfter + 4000; i++)
      peak = Math.max(peak, Math.abs(limited[0]![i]!))
    expect(20 * Math.log10(peak)).toBeCloseTo(-20, 0)
  })
})
