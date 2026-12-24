/**
 * A stand-in for the parts of Mediabunny that need WebCodecs, which Node has
 * not got: what is "encoded" is held, changed as a test says, and "decoded".
 *
 *     vi.mock('mediabunny', async (original) => ({
 *       ...(await original<object>()),
 *       ...(await import('./test-helpers/fake-encoder')).fakes,
 *     }))
 */

import type { AudioSample } from 'mediabunny'

/** One decoded block, planar. */
type Block = Float32Array[]

class FakeEncoder {
  /** What the encode does to the sound; by default nothing. */
  change: (channels: Block) => Block = (channels) => channels
  /** Thrown by the source's `add` when set. */
  failAdd: Error | null = null
  /** Thrown by the output's `start` when set. */
  failStart: Error | null = null
  videoFrames = 0
  sampleRate = 48_000
  /** How many files were encoded. */
  files = 0
  cancelled = 0
  openSamples = 0
  askedFor: readonly number[] = []
  videoConfig: unknown = null
  held: Block[] = []

  reset(): void {
    Object.assign(this, new FakeEncoder())
  }
}

export const encoder = new FakeEncoder()

/** Every channel joined end to end, so a delay can cross from block to block. */
function joined(blocks: readonly Block[]): Block {
  const count = blocks[0]?.length ?? 0
  return Array.from({ length: count }, (_, ch) =>
    Float32Array.from(blocks.flatMap((block) => [...block[ch]!])),
  )
}

const planes = (sample: AudioSample): Block =>
  Array.from({ length: sample.numberOfChannels }, (_, planeIndex) => {
    const plane = new Float32Array(sample.numberOfFrames)
    sample.copyTo(plane, { planeIndex, format: 'f32-planar' })
    return plane
  })

export const fakes = {
  Output: class {
    readonly target: { buffer?: ArrayBuffer }
    constructor(options: { target: { buffer?: ArrayBuffer } }) {
      this.target = options.target
      encoder.held = []
    }
    addAudioTrack(): void {}
    addVideoTrack(): void {}
    start(): Promise<void> {
      return encoder.failStart ? Promise.reject(encoder.failStart) : Promise.resolve()
    }
    finalize(): Promise<void> {
      encoder.files++
      this.target.buffer = new ArrayBuffer(8)
      return Promise.resolve()
    }
    cancel(): Promise<void> {
      encoder.cancelled++
      return Promise.resolve()
    }
  },
  BufferTarget: class {
    buffer?: ArrayBuffer
  },
  AudioSampleSource: class {
    add(sample: AudioSample): Promise<void> {
      if (encoder.failAdd) return Promise.reject(encoder.failAdd)
      encoder.held.push(planes(sample))
      return Promise.resolve()
    }
    close(): void {}
  },
  VideoSampleSource: class {
    constructor(config: unknown) {
      encoder.videoConfig = config
    }
    add(): Promise<void> {
      return encoder.failAdd ? Promise.reject(encoder.failAdd) : Promise.resolve()
    }
    close(): void {}
  },
  Input: class {
    getPrimaryAudioTrack() {
      return Promise.resolve({
        getSampleRate: () => Promise.resolve(encoder.sampleRate),
        getNumberOfChannels: () => Promise.resolve(encoder.held[0]?.length ?? 0),
      })
    }
  },
  AudioSampleSink: class {
    async *samples() {
      await Promise.resolve()
      const channels = encoder.change(joined(encoder.held))
      const total = channels[0]?.length ?? 0
      for (let from = 0; from < total; from += 1024) {
        const block = channels.map((plane) => plane.subarray(from, from + 1024))
        encoder.openSamples++
        yield {
          numberOfFrames: block[0]!.length,
          sampleRate: encoder.sampleRate,
          copyTo: (out: Float32Array, options: { planeIndex: number }) =>
            out.set(block[options.planeIndex]!),
          close: () => encoder.openSamples--,
        }
      }
    }
  },
  VideoSampleSink: class {
    async *samples(from: number, to: number) {
      await Promise.resolve()
      encoder.askedFor = [from, to]
      for (let index = 0; index < encoder.videoFrames; index++) {
        encoder.openSamples++
        yield { timestamp: from + index / 25, close: () => encoder.openSamples-- }
      }
    }
  },
}
