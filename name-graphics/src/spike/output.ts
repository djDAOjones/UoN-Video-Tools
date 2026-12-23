/**
 * The output spike's page (VNG-3), dev-only and never built: makes the test
 * graphic with its alpha kept in each candidate codec and container, and as
 * PNG, at both sizes, times each, and reads each back at known places to
 * prove the transparency survived. `scripts/spike-output.mjs` serves it and
 * calls `window.vngSpike.run`; a person can open `/spike/output.html` on the
 * dev server and call it from the console.
 *
 * No browser encoder takes `alpha: 'keep'` itself (probed 2026-12-02, Chrome
 * 158): mediabunny encodes the alpha plane in a second encoder of the same
 * codec and writes it as Matroska's block additions with AlphaMode set. The
 * page orchestrates the encoders from the main thread, an exception for this
 * dev-only page (VNG-3's plan); mediabunny's alpha split runs in its own
 * worker.
 */

import {
  ALL_FORMATS,
  BufferSource,
  BufferTarget,
  CanvasSource,
  Input,
  MkvOutputFormat,
  Output,
  QUALITY_HIGH,
  VideoSampleSink,
  WebMOutputFormat,
} from 'mediabunny'

import {
  ALPHA_TOLERANCE,
  FRAME_RATE,
  type FrameSize,
  OUTPUT_SIZES,
  REFERENCES,
  SPIKE_RUNS,
  TEST_GRAPHIC,
  VIDEO_CANDIDATES,
  type VideoCandidate,
} from '../config/output'
import {
  type PlaceReading,
  barRect,
  expectationAt,
  frameCount,
  midFadeSeconds,
  placeProblems,
  probePoints,
  testGraphicAt,
} from '../core/test-graphic'

type Context = OffscreenCanvasRenderingContext2D
type Decoder = 'prefer-software' | 'no-preference'

/** A frame read back: the alpha at the check's places, or why it could not be read. */
export type Reading = PlaceReading | { readonly error: string }

/** One file's check: what the decode found, and each problem that refuses it. */
export interface FileCheck {
  /** The decoder hint the verdict's reads gave mediabunny: `prefer-software`, or `no-preference` where that read failed. */
  verdictDecoder: Decoder | 'image' | 'none'
  /** The held frame, by the verdict's decoder. */
  held: Reading
  /** The frame halfway through the fade, by the verdict's decoder; null for a PNG. */
  fading: Reading | null
  /** Why the `prefer-software` read failed, where it did. */
  softwareFailure: string | null
  /** The held frame read with `no-preference`, as a page taking WebCodecs' default gets it: recorded, not judged. */
  heldByDefault: Reading | null
  /** For a video: whether its track says it can be transparent. */
  canBeTransparent: boolean | null
  /** For a video: its packet count, which should equal its frame count. */
  packets: number | null
  width: number
  height: number
  problems: string[]
}

/** One candidate file, with every run's time and the last run's bytes. */
export interface SpikeFile {
  name: string
  kind: 'video' | 'png'
  container: 'webm' | 'mkv' | 'png'
  codec: VideoCandidate['codec'] | 'png'
  /** The codec's name as ffprobe reports it; null for a PNG. */
  ffprobeName: string | null
  width: number
  height: number
  frames: number
  runsMs: number[]
  bytes: number
  base64: string
  check: FileCheck
}

/** A reference's source: a VP9 WebM file labelled for it, which the runner gives ffmpeg. */
export interface ReferenceSource {
  /** The reference's file name, from `REFERENCES`. */
  name: string
  base64: string
  /** Why the source could not be made, where it could not. */
  error: string | null
}

/** What `run` returns. */
export interface SpikeResult {
  userAgent: string
  hardwareConcurrency: number
  files: SpikeFile[]
  referenceSources: ReferenceSource[]
}

const say = (text: string): void => {
  console.log(`[spike] ${text}`)
  const log = document.getElementById('log')
  if (log) log.textContent += `${text}\n`
}

const message = (error: unknown): string => (error instanceof Error ? error.message : String(error))

/** Draws the test graphic's frame at `seconds` on a cleared canvas, its label naming the file. */
function drawFrame(ctx: Context, size: FrameSize, seconds: number, label: string): void {
  const g = TEST_GRAPHIC
  const { slide, opacity } = testGraphicAt(seconds, g)
  const bar = barRect(size, g, slide)
  const [r, gr, b] = g.barRgb
  const colour = (alpha: number): string => `rgba(${r}, ${gr}, ${b}, ${alpha})`
  ctx.clearRect(0, 0, size.width, size.height)
  ctx.globalAlpha = opacity
  const fill = ctx.createLinearGradient(bar.left, 0, bar.left + bar.width, 0)
  fill.addColorStop(0, colour(g.barAlpha))
  fill.addColorStop(g.softEdgeFrom, colour(g.barAlpha))
  fill.addColorStop(1, colour(0))
  // The accent and the bar side by side, never one over the other, so each fades to its own alpha × opacity.
  const accentWidth = bar.width * g.accentWidth
  ctx.fillStyle = g.accentColour
  ctx.fillRect(bar.left, bar.top, accentWidth, bar.height)
  ctx.fillStyle = fill
  ctx.fillRect(bar.left + accentWidth, bar.top, bar.width - accentWidth, bar.height)
  ctx.fillStyle = g.textColour
  ctx.font = `bold ${Math.round(bar.height * g.textScale)}px Arial, sans-serif`
  ctx.textBaseline = 'middle'
  ctx.fillText(label, bar.left + bar.width * g.textLeft, bar.top + bar.height / 2)
  ctx.globalAlpha = 1
}

function canvasFor(size: FrameSize): { canvas: OffscreenCanvas; ctx: Context } {
  const canvas = new OffscreenCanvas(size.width, size.height)
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) throw new Error('no 2d context')
  return { canvas, ctx }
}

/** Makes the graphic as a video with its alpha kept, timed from creating the output to the file in memory. */
async function makeVideo(
  candidate: VideoCandidate,
  size: FrameSize,
  label: string,
): Promise<{ bytes: Uint8Array<ArrayBuffer>; ms: number }> {
  const { canvas, ctx } = canvasFor(size)
  const frames = frameCount(TEST_GRAPHIC, FRAME_RATE)
  const started = performance.now()
  const format = candidate.container === 'webm' ? new WebMOutputFormat() : new MkvOutputFormat()
  const output = new Output({ format, target: new BufferTarget() })
  const source = new CanvasSource(canvas, { codec: candidate.codec, bitrate: QUALITY_HIGH, alpha: 'keep' })
  output.addVideoTrack(source, { frameRate: FRAME_RATE })
  await output.start()
  for (let i = 0; i < frames; i++) {
    drawFrame(ctx, size, i / FRAME_RATE, label)
    await source.add(i / FRAME_RATE, 1 / FRAME_RATE)
  }
  await output.finalize()
  const ms = performance.now() - started
  const buffer = output.target.buffer
  if (!buffer) throw new Error('the output has no buffer')
  return { bytes: new Uint8Array(buffer), ms }
}

/** Makes the graphic's held frame as PNG, timed from the draw to the file in memory. */
async function makePng(size: FrameSize, label: string): Promise<{ bytes: Uint8Array<ArrayBuffer>; ms: number }> {
  const { canvas, ctx } = canvasFor(size)
  const started = performance.now()
  drawFrame(ctx, size, TEST_GRAPHIC.heldSeconds, label)
  const blob = await canvas.convertToBlob({ type: 'image/png' })
  const bytes = new Uint8Array(await blob.arrayBuffer())
  return { bytes, ms: performance.now() - started }
}

/** Reads the alpha at the check's places in what is drawn on `ctx`. */
function readPlaces(ctx: Context, size: FrameSize): PlaceReading {
  const points = probePoints(size, TEST_GRAPHIC)
  const alphaAt = ({ x, y }: { x: number; y: number }): number => {
    const alpha = ctx.getImageData(x, y, 1, 1).data[3]
    if (alpha === undefined) throw new Error(`no pixel at ${x}, ${y}`)
    return alpha
  }
  return { ground: alphaAt(points.ground), bar: alphaAt(points.bar), accent: alphaAt(points.accent) }
}

/** Reads a video's frame at `seconds` with the given decoder preference. */
async function readVideoFrame(bytes: Uint8Array<ArrayBuffer>, size: FrameSize, seconds: number, decoder: Decoder): Promise<Reading> {
  const input = new Input({ formats: ALL_FORMATS, source: new BufferSource(bytes) })
  try {
    const track = await input.getPrimaryVideoTrack()
    if (!track) return { error: 'no video track' }
    const sample = await new VideoSampleSink(track, { hardwareAcceleration: decoder }).getSample(seconds)
    if (!sample) return { error: `no frame at ${seconds} s` }
    const { ctx } = canvasFor(size)
    try {
      sample.draw(ctx, 0, 0)
    } finally {
      sample.close()
    }
    return readPlaces(ctx, size)
  } catch (error) {
    return { error: message(error) }
  } finally {
    input.dispose()
  }
}

/** The problems with a reading, against the graphic's opacity at the moment read and the frames either side. */
function readingProblems(reading: Reading, seconds: number, what: string): string[] {
  if ('error' in reading) return [`${what}: ${reading.error}`]
  const expectation = expectationAt(seconds, TEST_GRAPHIC, FRAME_RATE, TEST_GRAPHIC.barAlpha, ALPHA_TOLERANCE)
  return placeProblems(reading, expectation).map(
    (problem) => `${what}: ${problem}`,
  )
}

/**
 * Checks a video: its track, its size and packets, and its held and fading
 * frames' places by the software decoder, or the default one where the
 * browser has no software decoder for the codec.
 */
async function checkVideo(bytes: Uint8Array<ArrayBuffer>, size: FrameSize, frames: number): Promise<FileCheck> {
  const problems: string[] = []
  const input = new Input({ formats: ALL_FORMATS, source: new BufferSource(bytes) })
  let canBeTransparent: boolean | null = null
  let packets: number | null = null
  let width = 0
  let height = 0
  try {
    const track = await input.getPrimaryVideoTrack()
    if (!track) throw new Error('no video track')
    canBeTransparent = await track.canBeTransparent()
    packets = (await track.computePacketStats()).packetCount
    width = track.displayWidth
    height = track.displayHeight
  } finally {
    input.dispose()
  }
  if (!canBeTransparent) problems.push('the track says it cannot be transparent')
  if (packets !== frames) problems.push(`${packets} packets, not ${frames}`)
  if (width !== size.width || height !== size.height) problems.push(`${width} × ${height}, not ${size.width} × ${size.height}`)
  const fadeSeconds = midFadeSeconds(TEST_GRAPHIC)
  let verdictDecoder: Decoder = 'prefer-software'
  let softwareFailure: string | null = null
  let held = await readVideoFrame(bytes, size, TEST_GRAPHIC.heldSeconds, verdictDecoder)
  if ('error' in held) {
    softwareFailure = held.error
    verdictDecoder = 'no-preference'
    held = await readVideoFrame(bytes, size, TEST_GRAPHIC.heldSeconds, verdictDecoder)
  }
  const fading = await readVideoFrame(bytes, size, fadeSeconds, verdictDecoder)
  problems.push(
    ...readingProblems(held, TEST_GRAPHIC.heldSeconds, 'held frame'),
    ...readingProblems(fading, fadeSeconds, 'fading frame'),
  )
  const heldByDefault = await readVideoFrame(bytes, size, TEST_GRAPHIC.heldSeconds, 'no-preference')
  return { verdictDecoder, softwareFailure, held, fading, heldByDefault, canBeTransparent, packets, width, height, problems }
}

/** Checks a PNG: its size and its places, read by the browser's image decoder without premultiplying. */
async function checkPng(bytes: Uint8Array<ArrayBuffer>, size: FrameSize): Promise<FileCheck> {
  const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/png' }), { premultiplyAlpha: 'none' })
  const { width, height } = bitmap
  const { ctx } = canvasFor(size)
  ctx.drawImage(bitmap, 0, 0)
  bitmap.close()
  const held = readPlaces(ctx, size)
  const problems = readingProblems(held, TEST_GRAPHIC.heldSeconds, 'image')
  if (width !== size.width || height !== size.height) problems.push(`${width} × ${height}, not ${size.width} × ${size.height}`)
  const none = { softwareFailure: null, canBeTransparent: null, packets: null, fading: null, heldByDefault: null }
  return { verdictDecoder: 'image', held, ...none, width, height, problems }
}

/** The check of a file that could not be made or read: its reasons, and nothing read. */
function unmade(problems: string[]): FileCheck {
  const nothing = { softwareFailure: null, held: { error: 'not read' }, fading: null, heldByDefault: null }
  return { verdictDecoder: 'none', ...nothing, canBeTransparent: null, packets: null, width: 0, height: 0, problems }
}

/** Base64 for the copy out to Node. */
function base64Of(bytes: Uint8Array<ArrayBuffer>): string {
  let text = ''
  const chunk = 32_768 // fromCharCode's argument count, well inside every engine's limit
  for (let i = 0; i < bytes.length; i += chunk) text += String.fromCharCode(...bytes.subarray(i, i + chunk))
  return btoa(text)
}

const sizeLabel = (size: FrameSize): string => `${size.width} × ${size.height}`

interface Job {
  name: string
  size: FrameSize
  label: string
  candidate: VideoCandidate | null
}

/**
 * Makes every candidate at both sizes `runs` times (`SPIKE_RUNS` unless given), a run being every file
 * once; then checks each file's last run, and makes the references' sources
 * once, their times not kept. Each video is made with a new output and encoder, so an
 * encoder's start-up is in every run's time, not the first's alone.
 */
async function run({ runs = SPIKE_RUNS }: { runs?: number } = {}): Promise<SpikeResult> {
  const frames = frameCount(TEST_GRAPHIC, FRAME_RATE)
  const sizes = [OUTPUT_SIZES.uhd, OUTPUT_SIZES.hd]
  const jobs: Job[] = [
    ...VIDEO_CANDIDATES.flatMap((candidate) =>
      sizes.map((size) => ({
        name: `vng3-${candidate.codec}-${size.height}p.${candidate.container}`,
        size,
        label: `${candidate.label} · ${sizeLabel(size)} · ${candidate.container.toUpperCase()}`,
        candidate,
      })),
    ),
    ...sizes.map((size) => ({ name: `vng3-png-${size.height}p.png`, size, label: `PNG · ${sizeLabel(size)}`, candidate: null })),
  ]
  const times = new Map<string, number[]>()
  const last = new Map<string, Uint8Array<ArrayBuffer>>()
  const failures = new Map<string, string[]>()
  for (let r = 1; r <= runs; r++) {
    for (const job of jobs) {
      try {
        const made = job.candidate ? await makeVideo(job.candidate, job.size, job.label) : await makePng(job.size, job.label)
        times.set(job.name, [...(times.get(job.name) ?? []), made.ms])
        last.set(job.name, made.bytes)
        say(`run ${r}: ${job.name} ${made.bytes.length} bytes in ${Math.round(made.ms)} ms`)
      } catch (error) {
        // One candidate's failure is a finding: it is recorded, and the rest are still made.
        failures.set(job.name, [...(failures.get(job.name) ?? []), `run ${r} could not be made: ${message(error)}`])
        last.delete(job.name)
        say(`run ${r}: ${job.name} FAILED to be made — ${message(error)}`)
      }
    }
  }
  const files: SpikeFile[] = []
  for (const job of jobs) {
    // A run that failed is kept among the file's problems; the last run, where it was made, is still checked, and
    // its bytes go out only when its check completed.
    const made = failures.get(job.name) ?? []
    let bytes = last.get(job.name)
    let check: FileCheck
    if (!bytes) {
      check = unmade(made)
    } else {
      try {
        check = job.candidate ? await checkVideo(bytes, job.size, frames) : await checkPng(bytes, job.size)
        check.problems.unshift(...made)
      } catch (error) {
        check = unmade([...made, `could not be checked: ${message(error)}`])
        bytes = undefined
      }
    }
    say(`check: ${job.name} ${check.problems.length === 0 ? 'passed' : `FAILED — ${check.problems.join('; ')}`}`)
    files.push({
      name: job.name,
      kind: job.candidate ? 'video' : 'png',
      container: job.candidate?.container ?? 'png',
      codec: job.candidate?.codec ?? 'png',
      ffprobeName: job.candidate?.ffprobeName ?? null,
      width: job.size.width,
      height: job.size.height,
      frames: job.candidate ? frames : 1,
      runsMs: times.get(job.name) ?? [],
      bytes: bytes?.length ?? 0,
      base64: bytes ? base64Of(bytes) : '',
      check,
    })
  }
  const vp9 = VIDEO_CANDIDATES.find((c) => c.codec === 'vp9' && c.container === 'webm')
  if (!vp9) throw new Error('no VP9 WebM candidate for the references')
  const referenceSources: ReferenceSource[] = []
  for (const reference of REFERENCES) {
    try {
      const made = await makeVideo(vp9, OUTPUT_SIZES.hd, `${reference.label} · ${sizeLabel(OUTPUT_SIZES.hd)}`)
      referenceSources.push({ name: reference.name, base64: base64Of(made.bytes), error: null })
      say(`source for ${reference.name}: ${made.bytes.length} bytes`)
    } catch (error) {
      referenceSources.push({ name: reference.name, base64: '', error: message(error) })
      say(`source for ${reference.name} FAILED — ${message(error)}`)
    }
  }
  return { userAgent: navigator.userAgent, hardwareConcurrency: navigator.hardwareConcurrency, files, referenceSources }
}

declare global {
  interface Window {
    /** The spike's entry, for its runner and the console. */
    vngSpike?: { run: typeof run }
  }
}

window.vngSpike = { run }
say('ready: window.vngSpike.run(), or run({ runs: 1 }) for one quick run')
