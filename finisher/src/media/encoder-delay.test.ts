/** VH-55. The impulse and detection level that set the picture's delay. */

import { expect, it, vi } from 'vitest'

import { measureEncoderDelay } from '../../../shared/media/encoder-delay'
import { audioEncodingConfigFor } from '../../../shared/media/encoding'
import { encoder } from '../../../shared/media/test-helpers/fake-encoder'
import { ENCODER_DELAY_PROBE } from '../config/audio'
import { OUTPUT_SAMPLE_RATE, PRESETS } from '../config/presets'

vi.mock('mediabunny', async (original) => ({
  ...(await original<object>()),
  ...(await import('../../../shared/media/test-helpers/fake-encoder')).fakes,
}))

it('looks for a five millisecond impulse above 0.4 in half a second at 48 kHz', async () => {
  encoder.reset()
  const config = audioEncodingConfigFor(PRESETS.best, {
    channelCount: 2,
    sampleRate: OUTPUT_SAMPLE_RATE,
  })
  expect(ENCODER_DELAY_PROBE).toEqual({
    sampleRate: 48_000,
    seconds: 0.5,
    impulseAtSeconds: 0.2,
    impulseSeconds: 0.005,
    impulseLevel: 0.9,
    foundAbove: 0.4,
  })

  // The first sample comes back just below the threshold, the second just above.
  encoder.change = (channels) =>
    channels.map((plane) => {
      plane.set([0.3999, 0.4001], 9_600)
      return plane
    })
  expect(await measureEncoderDelay(config, ENCODER_DELAY_PROBE)).toBeCloseTo(1 / 48_000, 12)
  const expected = new Float32Array(24_000).fill(0.9, 9_600, 9_840)
  expect(encoder.held).toEqual([[expected, expected]])
})
