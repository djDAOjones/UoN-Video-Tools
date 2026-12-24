/**
 * Runs a REAL recording end to end and reports what came out.
 *
 * The acceptance harness works from synthesised fixtures, which prove the
 * mechanics but not the outcome — several §13 criteria are recorded as
 * "needs a person and real material" for exactly that reason (VH-M1). This
 * closes part of that gap for anything sitting in `public/spike/`.
 *
 * Dev-only; not built. Fixtures are gitignored and the placeholder check
 * refuses to build while any remain, because they are real lectures.
 */

import { EncodedPacketSink } from 'mediabunny'

import { peakRescueTrimDb, verifyOutputAudio } from '../../../shared/core/media/output-verification'
import {
  INTEGRATED_TOLERANCE_LU,
  OUTPUT_AUDIO_TARGET,
  PEAK_RESCUE,
  TARGET_INTEGRATED_LUFS,
  TRUE_PEAK_CEILING_DBTP,
} from '../config/audio'
import { resolveBrandingBase } from '../adapters/branding-base'
import { PRESETS, outputShapeFor } from '../config/presets'
import { measureLoudness } from '../acceptance/measure'
import { inspectFile, openInput } from '../adapters/source-file'
import { JOB_STORE } from '../config/job-store'
import { OpfsWorkspace } from '../../../shared/media/opfs'
import { runPipeline } from '../adapters/pipeline'
import { verdictLine } from '../../scripts/verdict.mjs'

const log = document.getElementById('log') as HTMLPreElement
const lines: string[] = []
/** FAIL and ERROR lines, for the closing verdict (VH-102). */
let failures = 0
function say(text: string): void {
  lines.push(text)
  log.textContent = lines.join('\n')
}

const query = new URLSearchParams(location.search)
const name = query.get('file') ?? 'mac-powerpoint-600tb.mp4'
// A leading slash is a path the dev server can already serve — `/samples/…` —
// so a recording can be measured where it sits instead of being copied into
// `public/spike/`, which the placeholder check then refuses to build past. A
// full URL is taken as it is, for a fixture served from somewhere else.
const url = /^(\/|https?:)/.test(name) ? name : `/spike/${name}`
const presetId = query.get('preset') === 'smaller' ? 'smaller' : 'best'
// `&trim=0.5` forces VH-255's peak rescue on the finished file, whatever it
// measured, so the remake is exercised on a machine whose encoder never needs it.
const forcedTrimDb = Number(query.get('trim') ?? '')
const mb = (bytes: number): string => `${(bytes / 1048576).toFixed(1)} MB`

let workspace: OpfsWorkspace | null = null
try {
  say(`file: ${name}`)
  say(`preset: ${presetId}`)
  const response = await fetch(url)
  if (!response.ok) throw new Error(`HTTP ${response.status} — is the fixture at ${url}?`)
  const file = new File([await response.blob()], name, { type: 'video/mp4' })

  const report = await inspectFile(file)
  say(
    `in:   ${report.video.displayWidth}x${report.video.displayHeight} · ` +
      `${report.video.conform.sourceFrameRate.toFixed(3)} fps -> ${report.video.conform.frameRate} · ` +
      `${report.durationSeconds.toFixed(1)}s · ${mb(file.size)}`,
  )

  const before = await measureLoudness(file)
  say(
    before
      ? `      loudness ${before.integratedLufs.toFixed(2)} LUFS, peak ${before.truePeakDbtp.toFixed(2)} dBTP`
      : '      no audio track',
  )

  const preset = PRESETS[presetId]
  const shape = outputShapeFor(preset, {
    width: report.video.displayWidth,
    height: report.video.displayHeight,
    frameRate: report.video.conform.frameRate,
    // Both source-relative bitrate rules key off these (VH-41, VH-47). Without
    // them this harness silently takes the unmeasured fallback and proves the
    // new rules on nothing.
    videoBitrateBps: report.video.averageBitrateBps,
    sourceFrameRate: report.video.conform.sourceFrameRate,
  })
  workspace = await OpfsWorkspace.open('spike-real', JOB_STORE)

  const startedAt = performance.now()
  const result = await runPipeline({
    input: openInput(file),
    shape,
    preset,
    videoDurationSeconds: report.video.durationSeconds,
    audioDurationSeconds: report.audio?.durationSeconds ?? null,
    workspace,
    branding: { opening: false, closing: true },
    backgroundColour: '#000000',
    brandingBaseUrl: resolveBrandingBase(document.baseURI),
    onProgress: ({ stage, fraction }) => {
      log.textContent = `${lines.join('\n')}\n… ${stage} ${(fraction * 100).toFixed(0)}%`
    },
  })
  const tookSeconds = (performance.now() - startedAt) / 1000

  const produced = await inspectFile(result.file)
  say(
    `out:  ${produced.video.displayWidth}x${produced.video.displayHeight} · ` +
      `${produced.durationSeconds.toFixed(1)}s · ${mb(result.file.size)}`,
  )

  const after = await measureLoudness(result.file)
  if (after) {
    const onTarget =
      Math.abs(after.integratedLufs - TARGET_INTEGRATED_LUFS) <= INTEGRATED_TOLERANCE_LU
    const peakOk = after.truePeakDbtp <= TRUE_PEAK_CEILING_DBTP
    if (!onTarget) failures++
    // With a rescue forced, the file judged is the rescued one, below.
    if (!peakOk && !(forcedTrimDb > 0)) failures++
    say(
      `      loudness ${after.integratedLufs.toFixed(3)} LUFS ` +
        `(target ${TARGET_INTEGRATED_LUFS} ±${INTEGRATED_TOLERANCE_LU}) ${onTarget ? 'PASS' : 'FAIL'}`,
    )
    say(
      `      true peak ${after.truePeakDbtp.toFixed(2)} dBTP ` +
        `(ceiling ${TRUE_PEAK_CEILING_DBTP}) ${peakOk ? 'PASS' : 'FAIL'}`,
    )
  }

  if (after && forcedTrimDb > 0 && result.remakeSoundQuieter) {
    /**
     * Each packet's SHA-256 with its type, timestamp and duration, in decode
     * order: two pictures are the same only if every entry is. A list of
     * digests, not the bytes, so a long file is never held.
     */
    const pictureOf = async (made: File): Promise<string[]> => {
      const input = openInput(made)
      const entries: string[] = []
      try {
        const track = await input.getPrimaryVideoTrack()
        if (track) {
          for await (const packet of new EncodedPacketSink(track).packets()) {
            const digest = new Uint8Array(
              await crypto.subtle.digest('SHA-256', packet.data.slice()),
            )
            entries.push(
              `${packet.type} ${packet.timestamp} ${packet.duration} ${digest.join(',')}`,
            )
          }
        }
      } finally {
        input.dispose()
      }
      return entries
    }
    // Read before the remake, which removes the first file from the workspace.
    const before = await pictureOf(result.file)
    // The worker's loop (VH-255), its first trim forced: each remake still
    // over the ceiling is made again with what it still measured added.
    let trimmedDb = forcedTrimDb
    let remade = await result.remakeSoundQuieter(trimmedDb)
    let again = await measureLoudness(remade)
    for (let attempt = 1; ; attempt++) {
      if (!again) break
      const loudnessDrop = after.integratedLufs - again.integratedLufs
      const peakDrop = after.truePeakDbtp - again.truePeakDbtp
      // The loudness falls by the trim, one for one, or the sound was not
      // turned down; the peak moves with the encode's overshoot as well, so it
      // is reported, and the rescued file is judged by the output check below.
      // Above zero as well: a trim smaller than the tolerance must still show.
      const dropOk =
        loudnessDrop > 0 && Math.abs(loudnessDrop - trimmedDb) <= PEAK_RESCUE.spikeDropToleranceLu
      if (!dropOk) failures++
      say(
        `rescue ${attempt}: sound remade ${trimmedDb.toFixed(2)} dB quieter, ${mb(remade.size)}\n` +
          `      loudness ${again.integratedLufs.toFixed(3)} LUFS (down ${loudnessDrop.toFixed(3)}) ${dropOk ? 'PASS' : 'FAIL'}, ` +
          `true peak ${again.truePeakDbtp.toFixed(2)} dBTP (down ${peakDrop.toFixed(2)})`,
      )
      if (attempt >= PEAK_RESCUE.attempts || again.truePeakDbtp <= TRUE_PEAK_CEILING_DBTP) break
      const next = peakRescueTrimDb(again, OUTPUT_AUDIO_TARGET, PEAK_RESCUE, trimmedDb)
      if (next === null) break
      trimmedDb = next
      remade = await result.remakeSoundQuieter(trimmedDb)
      again = await measureLoudness(remade)
    }
    const verdict = verifyOutputAudio(again, OUTPUT_AUDIO_TARGET, PEAK_RESCUE.loudnessToleranceLu)
    if (!verdict.ok) failures++
    say(
      `      the rescued file ${verdict.ok ? 'passes the output check PASS' : `fails: ${verdict.code} FAIL`}`,
    )
    const remadePicture = await pictureOf(remade)
    const samePicture =
      before.length === remadePicture.length &&
      before.every((entry, index) => entry === remadePicture[index])
    if (!samePicture) failures++
    say(
      `      picture ${remadePicture.length} packets, each digest and time against the first file's ` +
        `${before.length} ${samePicture ? 'PASS' : 'FAIL'}`,
    )
  }
  if (forcedTrimDb > 0 && !(after && result.remakeSoundQuieter)) {
    failures++
    say('rescue: FAIL — a trim was asked for, and the file has no sound to remake')
  }

  say(`      branding applied: closing=${result.brandingApplied.closing}`)
  say('')
  say(
    `took ${tookSeconds.toFixed(1)}s for ${report.durationSeconds.toFixed(0)}s of video ` +
      `(${(report.durationSeconds / tookSeconds).toFixed(1)}x real time)`,
  )
} catch (error) {
  failures++
  say(`ERROR — ${error instanceof Error ? error.message : String(error)}`)
} finally {
  await workspace?.dispose()
}
// The one line `scripts/run-in-engines.mjs` reads (VH-102).
say(`\n${verdictLine(failures)}`)
say('\ndone')
