/**
 * What a device was found able to do, as plain values a tool's rules and
 * messages can read. `media/capability.ts` and `media/device-class.ts`, which
 * need a browser, fill them in.
 *
 * The Finisher's (`finisher/src/media/capability.ts`, UVT-34).
 * The section numbers are its specification's, the VH IDs its record's.
 */

/**
 * The video configuration a support check asked about: the part of WebCodecs'
 * `VideoEncoderConfig` a report needs, since no browser type may be named here.
 */
export interface AskedVideoConfig {
  readonly codec: string
  readonly width: number
  readonly height: number
  readonly bitrate?: number
  readonly framerate?: number
}

/** A phone or tablet, or a computer. Decided once, on the main thread. */
export type DeviceClass = 'desktop' | 'mobile'

export interface EncodeSupport {
  readonly supported: boolean
  /** The configuration actually asked about, so a failure can be reported precisely. */
  readonly config: AskedVideoConfig
  /** Whether the browser promised hardware acceleration, when it says. */
  readonly hardwareAccelerated: boolean | null
}

export interface StorageReport {
  /** Free bytes, or `null` when the browser declines to say. */
  readonly availableBytes: number | null
  readonly quotaBytes: number | null
  readonly usageBytes: number | null
}

export interface CapabilityReport {
  readonly hasWebCodecs: boolean
  readonly hasOpfs: boolean
  readonly isSecureContext: boolean
  readonly deviceClass: DeviceClass
  readonly hardwareConcurrency: number | null
  readonly storage: StorageReport
}
