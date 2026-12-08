/**
 * Making the video (UVT-12): the recording decoded with Mediabunny and
 * WebCodecs, each frame drawn with the graphics over it, the sound mixed with
 * the music, and both encoded as H.264 and AAC into an MP4, written to the
 * browser's private storage as it is made so that a long recording does not
 * have to fit in memory. Runs in the render worker.
 */
import {
  ALL_FORMATS,
  AudioSample,
  AudioSampleSink,
  AudioSampleSource,
  BlobSource,
  BufferTarget,
  CanvasSource,
  canEncodeAudio,
  canEncodeVideo,
  Input,
  Mp4OutputFormat,
  Output,
  StreamTarget,
  VideoSampleSink,
  type InputAudioTrack,
} from 'mediabunny'

import { AUDIO, VIDEO } from '../config/media'
import { AudioMixer, gainFromDb, type MusicPlacement, type SourceWindow } from '../core/audio-mix'
import { describeProblem, layoutCard } from '../core/card-layout'
import { fitFrame, snapFrameRate, videoBitsPerSecond } from '../core/frame'
import { mixSampleRate, sourceSoundProblem, sourceStartFrame } from '../core/source-sound'
import { buildTimeline, type Timeline } from '../core/timeline'
import { parseWav, resample } from '../core/wav'
import type { RenderArt, RenderFiles, RenderOutcome, RenderSpec } from '../media/messages'
import { drawGraphics, type Scene } from '../render/scene'
import { measureOn, registerFonts } from '../render/surface'
import { measureEncoderDelaySeconds } from './encoder-delay'

/** Thrown in one of the two writers when the other has failed, so both stop; the failure itself is what is reported. */
class WriterStopped extends Error {}

/** A job: the recording and everything chosen for it. */
export interface RenderJob {
  readonly recording: File
  readonly spec: RenderSpec
  readonly art: RenderArt
  readonly files: RenderFiles
  /** The finished file's own name in the browser's private storage; null to make the video in memory. */
  readonly storeName: string | null
}

/** How the pipeline reports. The page stops a job by ending its worker. */
export interface RenderHooks {
  /** Called as the video is made, with the share done, 0 to 1. */
  readonly onProgress: (share: number) => void
}

/** The packets read to measure a recording's frame rate. */
const FRAME_RATE_SAMPLE_PACKETS = 120

/** Where the finished file is written: the browser's private storage, or memory where the page holds no file there or it is refused. */
async function openTarget(storeName: string | null): Promise<StreamTarget | BufferTarget> {
  if (storeName === null) return new BufferTarget()
  try {
    const root = await navigator.storage.getDirectory()
    const handle = await root.getFileHandle(storeName, { create: true })
    return new StreamTarget(await handle.createWritable(), { chunked: true })
  } catch {
    return new BufferTarget()
  }
}

/** The music for a video, placed on its timeline at the output's sample rate. */
function placeMusic(job: RenderJob, timeline: Timeline, sampleRate: number): MusicPlacement[] {
  const frames = (seconds: number): number => Math.round(seconds * sampleRate)
  const music: MusicPlacement[] = []
  if (job.spec.hasTitleCard && job.files.openingMusic !== null) {
    const sound = resample(parseWav(job.files.openingMusic), sampleRate)
    music.push({
      left: sound.left,
      right: sound.right,
      startFrame: 0,
      gain: gainFromDb(AUDIO.openingGainDb),
      fadeInFrames: frames(AUDIO.musicFadeInSeconds),
      // It gives way as the recording starts.
      fadeOutStartFrame: frames(timeline.recordingStartSeconds),
      fadeOutFrames: frames(AUDIO.musicFadeOutSeconds),
    })
  }
  if (timeline.endingScenes.length > 0 && job.files.closingMusic !== null) {
    const sound = resample(parseWav(job.files.closingMusic), sampleRate)
    music.push({
      left: sound.left,
      right: sound.right,
      startFrame: frames(Math.max(0, timeline.recordingEndSeconds - AUDIO.closingLeadSeconds)),
      gain: gainFromDb(AUDIO.closingGainDb),
      fadeInFrames: frames(AUDIO.musicFadeInSeconds),
      fadeOutStartFrame: frames(timeline.totalSeconds - AUDIO.musicFadeOutSeconds),
      fadeOutFrames: frames(AUDIO.musicFadeOutSeconds),
    })
  }
  return music
}

/**
 * The rate the recording's sound is really decoded at, read from its first
 * piece in the part kept: the video's sound runs at this rate, so the
 * recording's own is never resampled. Null where the part kept has no sound.
 */
async function decodedSampleRate(track: InputAudioTrack, fromSeconds: number, toSeconds: number): Promise<number | null> {
  for await (const sample of new AudioSampleSink(track).samples(fromSeconds, toSeconds)) {
    try {
      return sample.sampleRate
    } finally {
      sample.close()
    }
  }
  return null
}

/** A decoded piece of sound as two channels; a mono piece's one channel serves both. Pieces of more channels are refused before this. */
function stereoPlanes(sample: AudioSample): { left: Float32Array; right: Float32Array } {
  const left = new Float32Array(sample.numberOfFrames)
  sample.copyTo(left, { planeIndex: 0, format: 'f32-planar' })
  if (sample.numberOfChannels < 2) return { left, right: left }
  const right = new Float32Array(sample.numberOfFrames)
  sample.copyTo(right, { planeIndex: 1, format: 'f32-planar' })
  return { left, right }
}

/**
 * Make the video.
 *
 * @param job - The recording and what was chosen for it.
 * @param fonts - The worker's font set, which the card's faces are registered in.
 * @param hooks - Progress out.
 * @returns The finished video's facts.
 * @throws Error, with words for the user, when the video cannot be made.
 */
export async function renderVideo(job: RenderJob, fonts: FontFaceSet, hooks: RenderHooks): Promise<RenderOutcome> {
  await registerFonts(fonts, job.files.fontLight, job.files.fontRegular)
  const input = new Input({ source: new BlobSource(job.recording), formats: ALL_FORMATS })
  try {
    const videoTrack = await input.getPrimaryVideoTrack()
    if (videoTrack === null) throw new Error('This file has no picture. Choose a video recording.')
    if (!(await videoTrack.canDecode())) {
      throw new Error(
        `This browser cannot read this recording’s picture (${videoTrack.codec ?? 'an unknown format'}). Export it as an H.264 MP4 and choose that.`,
      )
    }
    const audioTrack = await input.getPrimaryAudioTrack()
    if (audioTrack !== null && !(await audioTrack.canDecode())) {
      throw new Error(
        `This browser cannot read this recording’s sound (${audioTrack.codec ?? 'an unknown format'}). Export it with AAC sound and choose that.`,
      )
    }

    const frame = fitFrame(videoTrack.displayWidth, videoTrack.displayHeight)
    const { width, height } = frame
    const stats = await videoTrack.computePacketStats(FRAME_RATE_SAMPLE_PACKETS)
    const frameRate = snapFrameRate(stats.averagePacketRate)
    const frameSeconds = 1 / frameRate

    const sourceSeconds = await videoTrack.computeDuration()
    const trimEnd = Math.min(job.spec.trimEndSeconds, sourceSeconds)
    const trimStart = Math.min(Math.max(0, job.spec.trimStartSeconds), trimEnd)
    const recordingSeconds = trimEnd - trimStart
    if (recordingSeconds <= 0) throw new Error('The part of the recording kept is empty. Move its start or its end.')

    const canvas = new OffscreenCanvas(width, height)
    const surface = canvas.getContext('2d', { alpha: false })
    if (surface === null) throw new Error('This browser could not make a drawing surface for the video.')

    const hasPartnerCard = job.art.partnerLogos.length > 0 || job.spec.projectLogoOnEnding
    const timeline = buildTimeline({
      hasTitleCard: job.spec.hasTitleCard,
      recordingSeconds,
      hasPartnerCard,
      hasUonCard: job.spec.hasUonCard,
      frameRate,
    })
    const card = job.spec.hasTitleCard ? layoutCard(job.spec.title, job.spec.subtitle, measureOn(surface)) : null
    if (card !== null && card.problem !== null) throw new Error(describeProblem(card.problem))
    const scene: Scene = { card, projectLogoOnEnding: job.spec.projectLogoOnEnding, art: job.art, timeline }

    const bitrate = videoBitsPerSecond(width, height, frameRate)
    if (!(await canEncodeVideo('avc', { width, height, bitrate }))) {
      throw new Error(`This browser cannot make an H.264 video at ${width} × ${height}. Use Chrome or Edge on a computer.`)
    }

    // The sound runs at the rate the recording's is decoded at, which a file may declare wrongly.
    const sampleRate = mixSampleRate(
      audioTrack === null ? null : audioTrack.sampleRate,
      audioTrack === null ? null : await decodedSampleRate(audioTrack, trimStart, trimEnd),
    )
    if (audioTrack !== null) {
      const problem = sourceSoundProblem(audioTrack.numberOfChannels, sampleRate, sampleRate)
      if (problem !== null) throw new Error(problem)
    }
    if (!(await canEncodeAudio('aac', { numberOfChannels: 2, sampleRate, bitrate: AUDIO.bitsPerSecond }))) {
      throw new Error(
        `This browser cannot make AAC sound at ${sampleRate} Hz, this recording’s rate. Export the recording with sound at 48 kHz and choose that.`,
      )
    }
    const soundFrames = (seconds: number): number => Math.round(seconds * sampleRate)
    const window: SourceWindow | null =
      audioTrack === null
        ? null
        : {
            startFrame: soundFrames(timeline.recordingStartSeconds),
            endFrame: soundFrames(timeline.recordingEndSeconds),
            fadeInFrames: soundFrames(AUDIO.sourceFadeInSeconds),
            fadeOutFrames: soundFrames(AUDIO.sourceFadeOutSeconds),
          }
    const mixer = new AudioMixer(window, placeMusic(job, timeline, sampleRate))

    const target = await openTarget(job.storeName)
    // Never 'in-memory': the file is written as it is made, its index at the end.
    const output = new Output({ format: new Mp4OutputFormat({ fastStart: false }), target })
    const picture = new CanvasSource(canvas, {
      codec: 'avc',
      bitrate,
      keyFrameInterval: VIDEO.keyFrameIntervalSeconds,
      latencyMode: 'quality',
    })
    output.addVideoTrack(picture)
    const soundConfig = { codec: 'aac', bitrate: AUDIO.bitsPerSecond } as const
    const sound = new AudioSampleSource(soundConfig)
    output.addAudioTrack(sound)
    // The picture is held back by the sound encoder's delay, so the two stay
    // in step: the first frame is shown that much longer, every later frame
    // starts that much later, and no sound is cut.
    const pictureDelaySeconds = await measureEncoderDelaySeconds(soundConfig, sampleRate)
    const addFrame = (timeSeconds: number, lengthSeconds: number): Promise<void> =>
      timeSeconds <= 0
        ? picture.add(0, lengthSeconds + pictureDelaySeconds)
        : picture.add(timeSeconds + pictureDelaySeconds, lengthSeconds)
    await output.start()

    // Either writer failing stops both.
    let failed = false
    const checkStop = (): void => {
      if (failed) throw new WriterStopped()
    }
    const guarded = async (work: () => Promise<void>): Promise<void> => {
      try {
        await work()
      } catch (cause) {
        failed = true
        throw cause
      }
    }

    let reportedPercent = -1
    const report = (timeSeconds: number): void => {
      const percent = Math.floor((100 * timeSeconds) / timeline.totalSeconds)
      if (percent !== reportedPercent) {
        reportedPercent = percent
        hooks.onProgress(Math.min(1, percent / 100))
      }
    }

    const writePicture = async (): Promise<void> => {
      // The title card alone.
      const cardFrames = Math.round(timeline.recordingStartSeconds * frameRate)
      for (let index = 0; index < cardFrames; index += 1) {
        checkStop()
        const time = index * frameSeconds
        drawGraphics(surface, width, height, scene, time)
        await addFrame(time, frameSeconds)
        report(time)
      }
      // The recording, with a card's panels or the ending's fade over its ends.
      const padded = frame.picture.width !== width || frame.picture.height !== height
      const sink = new VideoSampleSink(videoTrack)
      for await (const sample of sink.samples(trimStart, trimEnd)) {
        try {
          checkStop()
          const length = sample.duration > 0 ? sample.duration : frameSeconds
          const from = Math.max(0, sample.timestamp - trimStart)
          const to = Math.min(recordingSeconds, sample.timestamp + length - trimStart)
          if (to <= from) continue
          const time = timeline.recordingStartSeconds + from
          if (padded) {
            surface.fillStyle = VIDEO.padColour
            surface.fillRect(0, 0, width, height)
          }
          sample.draw(surface, frame.picture.x, frame.picture.y, frame.picture.width, frame.picture.height)
          drawGraphics(surface, width, height, scene, time)
          await addFrame(time, to - from)
          report(time)
        } finally {
          sample.close()
        }
      }
      // The ending's cards.
      const endingFrames = Math.round((timeline.totalSeconds - timeline.recordingEndSeconds) * frameRate)
      for (let index = 0; index < endingFrames; index += 1) {
        checkStop()
        const time = timeline.recordingEndSeconds + index * frameSeconds
        drawGraphics(surface, width, height, scene, time)
        await addFrame(time, frameSeconds)
        report(time)
      }
    }

    const writeSound = async (): Promise<void> => {
      const totalFrames = soundFrames(timeline.totalSeconds)
      let written = 0
      const writeUpTo = async (limit: number): Promise<void> => {
        while (written < limit) {
          checkStop()
          const end = Math.min(limit, written + AUDIO.blockFrames)
          const block = mixer.render(written, end)
          const data = new Float32Array(block.left.length * 2)
          data.set(block.left, 0)
          data.set(block.right, block.left.length)
          const sample = new AudioSample({ data, format: 'f32-planar', numberOfChannels: 2, sampleRate, timestamp: written / sampleRate })
          try {
            await sound.add(sample)
          } finally {
            sample.close()
          }
          written = end
        }
      }
      if (audioTrack !== null && window !== null) {
        const sink = new AudioSampleSink(audioTrack)
        for await (const sample of sink.samples(trimStart, trimEnd)) {
          try {
            checkStop()
            const problem = sourceSoundProblem(sample.numberOfChannels, sample.sampleRate, sampleRate)
            if (problem !== null) throw new Error(problem)
            const { left, right } = stereoPlanes(sample)
            mixer.pushSource(sourceStartFrame(sample.timestamp, trimStart, window.startFrame, sampleRate), left, right)
          } finally {
            sample.close()
          }
          // Whole blocks only, never ahead of what has been decoded.
          await writeUpTo(mixer.sourceFilledTo - (mixer.sourceFilledTo % AUDIO.blockFrames))
        }
      }
      await writeUpTo(totalFrames)
    }

    try {
      await Promise.all([guarded(writePicture), guarded(writeSound)])
      await output.finalize()
    } catch (cause) {
      await output.cancel().catch(() => undefined)
      throw cause
    }
    hooks.onProgress(1)
    return {
      buffer: target instanceof BufferTarget ? target.buffer : null,
      seconds: timeline.totalSeconds,
      width,
      height,
    }
  } finally {
    input.dispose()
  }
}
