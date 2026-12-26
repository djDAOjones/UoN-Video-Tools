/**
 * What a whole job asks of a browser and Node has not got: a picture decoder
 * and encoder, an AAC encoder and decoder, and a canvas (VH-270).
 *
 * They are given to Mediabunny through its own places for such things, so the
 * file's reading, which frames a trim keeps, the frames' times, the conforming
 * to the output's rate and the finished file's writing are all Mediabunny's
 * own, as in Chrome. Nothing is learnt here of whether a real encoder takes a
 * setting, nor of what it makes of a picture or a sound: these only keep time.
 *
 * The decoder gives a frame back as Chrome does through Mediabunny 1.55.2: in
 * the order shown, its length in whole microseconds, cut short. The AAC
 * encoder starts with 2,048 samples of nothing, as Chrome's does.
 */

import {
  AudioSample,
  CustomAudioDecoder,
  CustomAudioEncoder,
  CustomVideoDecoder,
  CustomVideoEncoder,
  EncodedPacket,
  VideoSample,
  registerDecoder,
  registerEncoder,
  registerVideoSampleTransformer,
} from 'mediabunny'

const MICROSECONDS = 1e6
/** How many frames a stream here may hold back to show in another order. */
const MOST_REORDERED = 4
const AAC_BLOCK = 1024
const AAC_PRIMING = 2048

/** A canvas that keeps its size and takes what is drawn on it. */
class CanvasStandIn {
  readonly width: number
  readonly height: number
  constructor(width: number, height: number) {
    this.width = width
    this.height = height
  }
  getContext(): object {
    return { fillStyle: '', fillRect: () => undefined, drawImage: () => undefined }
  }
}

const blank = (width: number, height: number, timestamp: number, duration: number): VideoSample =>
  new VideoSample(new OffscreenCanvas(width, height), { timestamp, duration })

class PictureDecoder extends CustomVideoDecoder {
  private held: { timestamp: number; duration: number }[] = []
  static override supports(): boolean {
    return true
  }
  override init(): void {}
  override decode(packet: EncodedPacket): void {
    this.held.push({
      timestamp: packet.timestamp,
      duration: Math.trunc(packet.duration * MICROSECONDS) / MICROSECONDS,
    })
    this.held.sort((a, b) => a.timestamp - b.timestamp)
    while (this.held.length > MOST_REORDERED) this.show()
  }
  override flush(): void {
    while (this.held.length > 0) this.show()
  }
  override close(): void {}
  private show(): void {
    const { timestamp, duration } = this.held.shift()!
    this.onSample(blank(this.config.codedWidth ?? 320, this.config.codedHeight ?? 180, timestamp, duration))
  }
}

/** An `avcC` with no parameter sets: enough for the file to be read back. */
const AVC_DESCRIPTION = Uint8Array.from([1, 0x64, 0, 0x28, 0xff, 0xe0, 0])

class PictureEncoder extends CustomVideoEncoder {
  private isFirst = true
  static override supports(codec: string): boolean {
    return codec === 'avc'
  }
  override init(): void {}
  override encode(sample: VideoSample): void {
    const { codec, width, height } = this.config
    this.onPacket(
      new EncodedPacket(Uint8Array.from([0, 0, 0, 1, 0x65]), 'key', sample.timestamp, sample.duration),
      this.isFirst
        ? { decoderConfig: { codec, codedWidth: width, codedHeight: height, description: AVC_DESCRIPTION } }
        : undefined,
    )
    this.isFirst = false
  }
  override flush(): void {}
  override close(): void {}
}

/** AAC that loses nothing: its blocks hold the samples as they came, after the encoder's own start. */
class SoundEncoder extends CustomAudioEncoder {
  private held: Float32Array[] = []
  private heldFrames = 0
  private startSeconds: number | null = null
  private blocks = 0
  static override supports(codec: string): boolean {
    return codec === 'aac'
  }
  override init(): void {}
  override encode(sample: AudioSample): void {
    const channels = this.config.numberOfChannels
    if (this.startSeconds === null) {
      this.startSeconds = sample.timestamp
      this.hold(new Float32Array(AAC_PRIMING * channels))
    }
    const data = new Float32Array(sample.numberOfFrames * channels)
    sample.copyTo(data, { planeIndex: 0, format: 'f32' })
    this.hold(data)
    this.write(false)
  }
  override flush(): void {
    this.write(true)
  }
  override close(): void {}
  private hold(data: Float32Array): void {
    this.held.push(data)
    this.heldFrames += data.length / this.config.numberOfChannels
  }
  private write(isLast: boolean): void {
    const { codec, numberOfChannels, sampleRate } = this.config
    const all = new Float32Array(this.heldFrames * numberOfChannels)
    let at = 0
    for (const data of this.held) {
      all.set(data, at)
      at += data.length
    }
    const count = isLast ? Math.ceil(this.heldFrames / AAC_BLOCK) : Math.floor(this.heldFrames / AAC_BLOCK)
    const size = AAC_BLOCK * numberOfChannels
    for (let index = 0; index < count; index++) {
      const block = new Float32Array(size)
      block.set(all.subarray(index * size, (index + 1) * size))
      this.onPacket(
        new EncodedPacket(
          new Uint8Array(block.buffer),
          'key',
          (this.startSeconds ?? 0) + (this.blocks * AAC_BLOCK) / sampleRate,
          AAC_BLOCK / sampleRate,
        ),
        this.blocks === 0
          ? { decoderConfig: { codec, numberOfChannels, sampleRate, description: Uint8Array.from([0x11, 0x80 | (numberOfChannels << 3)]) } }
          : undefined,
      )
      this.blocks++
    }
    const left = all.slice(count * size)
    this.held = left.length > 0 ? [left] : []
    this.heldFrames = left.length / numberOfChannels
  }
}

class SoundDecoder extends CustomAudioDecoder {
  static override supports(codec: string): boolean {
    return codec === 'aac'
  }
  override init(): void {}
  override decode(packet: EncodedPacket): void {
    const { numberOfChannels, sampleRate } = this.config
    this.onSample(
      new AudioSample({
        data: new Float32Array(packet.data.slice().buffer),
        format: 'f32',
        numberOfChannels,
        sampleRate,
        timestamp: packet.timestamp,
      }),
    )
  }
  override flush(): void {}
  override close(): void {}
}

/** Puts the stand-ins in place for the test file that calls it. Once: Mediabunny has no way to take one out. */
export function installCodecStandIns(): void {
  Object.assign(globalThis, { OffscreenCanvas: CanvasStandIn })
  registerDecoder(PictureDecoder)
  registerDecoder(SoundDecoder)
  registerEncoder(PictureEncoder)
  registerEncoder(SoundEncoder)
  registerVideoSampleTransformer((sample, { width, height }) =>
    blank(width, height, sample.timestamp, sample.duration),
  )
}
