#!/usr/bin/env node
// The output spike's runner (VNG-3): serves `spike/output.html` from Vite's dev server, opens it in this machine's
// Chrome (Playwright's own Chromium only when Chrome is absent, the record naming which), makes every candidate the
// configured number of times there, and writes the last run's files, `measurements.json` and `measurements.md` to the
// folder named. Each video is also read by ffprobe where it is on the machine: its codec, size, packet count and
// Matroska alpha flag. Where ffmpeg is on the machine, it makes the two references from the sources the page labelled
// for them and checks each finished reference at the page's places by ffmpeg's own decode.
//
// A file that fails its check is a finding, recorded with its reasons; the run exits 1 only when it could not make
// or check the files at all.
//
// usage, from name-graphics/: npm run spike:output -- <folder>
//
// Dev-only: nothing here is built or shipped; the page is no input of the build.
import { Buffer } from 'node:buffer'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { cpus, platform, release, totalmem } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { chromium } from '@playwright/test'
import { createServer } from 'vite'

const HERE = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const ROOT = resolve(HERE, '..')
const PAGE = 'spike/output.html'

/**
 * The median of some numbers.
 *
 * @param {number[]} values
 * @returns {number}
 */
export function median(values) {
  const sorted = [...values].sort((a, b) => a - b)
  const middle = Math.floor(sorted.length / 2)
  return sorted.length % 2 === 1 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2
}

/**
 * Reads a video's first stream with ffprobe; null when ffprobe is not on the machine.
 *
 * @param {string} file
 * @returns {{ codec: string, width: number, height: number, packets: number, pixelFormat: string, alphaMode: string | null } | null}
 */
export function probe(file) {
  const result = spawnSync('ffprobe', ['-v', 'error', '-count_packets', '-show_streams', '-of', 'json', file], {
    encoding: 'utf8',
  })
  if (result.error) return null
  const stream = JSON.parse(result.stdout).streams?.[0] ?? {}
  const tags = stream.tags ?? {}
  return {
    codec: stream.codec_name,
    width: stream.width,
    height: stream.height,
    packets: Number(stream.nb_read_packets),
    pixelFormat: stream.pix_fmt,
    alphaMode: tags.alpha_mode ?? tags.ALPHA_MODE ?? null,
  }
}

/**
 * The problems ffprobe's reading shows for a video.
 *
 * @param {{ ffprobeName: string, width: number, height: number, frames: number, matroska: boolean }} want
 * @param {{ codec: string, width: number, height: number, packets: number, alphaMode: string | null }} probed
 * @returns {string[]}
 */
export function probeProblems(want, probed) {
  const problems = []
  if (probed.codec !== want.ffprobeName) problems.push(`ffprobe reads ${probed.codec}, not ${want.ffprobeName}`)
  if (probed.width !== want.width || probed.height !== want.height) {
    problems.push(`ffprobe reads ${probed.width} × ${probed.height}, not ${want.width} × ${want.height}`)
  }
  if (probed.packets !== want.frames) problems.push(`ffprobe counts ${probed.packets} packets, not ${want.frames}`)
  if (want.matroska && probed.alphaMode !== '1') problems.push(`ffprobe reads no Matroska alpha flag (${probed.alphaMode})`)
  return problems
}

/**
 * Runs ffmpeg, returning its standard output, or throwing with its error.
 *
 * @param {string[]} args
 * @returns {Buffer}
 */
function ffmpeg(args) {
  const result = spawnSync('ffmpeg', ['-v', 'error', '-y', ...args], { maxBuffer: 1 << 30 })
  if (result.error) throw result.error
  if (result.status !== 0) throw new Error(`ffmpeg ${args.join(' ')}: ${result.stderr.toString().trim()}`)
  return result.stdout
}

/** Whether ffmpeg is on the machine. */
const hasFfmpeg = () => !spawnSync('ffmpeg', ['-version']).error

/**
 * Makes a reference from its source with ffmpeg, decoding the source with libvpx so its alpha is read.
 *
 * @param {string} source a VP9 WebM file with alpha
 * @param {string} out the reference's path
 * @param {readonly string[]} encode the reference's encoder arguments, from `REFERENCES`
 */
function makeReference(source, out, encode) {
  ffmpeg(['-c:v', 'libvpx-vp9', '-i', source, ...encode, out])
}

/**
 * The code that made a record: the commit, whether the tree had changes, and each spike file's SHA-256, so a run at
 * an uncommitted tree is still identified.
 *
 * @returns {{ commit: string, uncommittedChanges: boolean, sources: Record<string, string> }}
 */
function provenance() {
  const git = (args) => spawnSync('git', args, { cwd: HERE, encoding: 'utf8' }).stdout.trim()
  const files = ['src/config/output.ts', 'src/core/test-graphic.ts', 'src/spike/output.ts', 'spike/output.html', 'scripts/spike-output.mjs']
  const sources = Object.fromEntries(files.map((file) => [file, createHash('sha256').update(readFileSync(join(HERE, file))).digest('hex')]))
  return { commit: git(['rev-parse', '--short', 'HEAD']), uncommittedChanges: git(['status', '--porcelain', '--', '.']) !== '', sources }
}

/**
 * Reads the alpha at `points` in frame `frame` of a file, by ffmpeg's decode (libvpx for VP9, so its alpha is read).
 *
 * @param {string} file
 * @param {number} frame
 * @param {{ width: number, height: number }} size
 * @param {{ ground: { x: number, y: number }, bar: { x: number, y: number }, accent: { x: number, y: number } }} points
 * @returns {{ ground: number, bar: number, accent: number }}
 */
function readByFfmpeg(file, frame, size, points) {
  const decoder = file.endsWith('.webm') ? ['-c:v', 'libvpx-vp9'] : []
  const rgba = ffmpeg([...decoder, '-i', file, '-vf', `select=eq(n\\,${frame})`, '-frames:v', '1', '-pix_fmt', 'rgba', '-f', 'rawvideo', '-'])
  if (rgba.length !== size.width * size.height * 4) throw new Error(`${file}: frame ${frame} read ${rgba.length} bytes`)
  const at = ({ x, y }) => rgba[(y * size.width + x) * 4 + 3]
  return { ground: at(points.ground), bar: at(points.bar), accent: at(points.accent) }
}

/** Launches this machine's Chrome, or Playwright's Chromium where Playwright finds no Chrome, saying which and why; a Chrome it finds that will not start is an error. */
async function launch() {
  try {
    return { browser: await chromium.launch({ channel: 'chrome' }), which: 'Google Chrome (the machine’s own)' }
  } catch (error) {
    const reason = error instanceof Error ? error.message.split('\n')[0] : String(error)
    // Playwright's words for a browser it cannot find, one it may not open among them: hence the record's own words.
    if (!reason.includes('is not found')) throw error
    return { browser: await chromium.launch(), which: `Playwright’s Chromium (Playwright found no Chrome: ${reason})` }
  }
}

const reading = (r) =>
  r === null ? '—' : 'error' in r ? `error: ${r.error}` : `ground ${r.ground}, bar ${r.bar}, accent ${r.accent}`

/** The record a person reads. */
function report(record) {
  const rows = record.files.map((f) => {
    const runs = f.runsMs.length === 0 ? '—' : f.runsMs.map((ms) => Math.round(ms)).join(', ')
    const middle = f.runsMs.length === 0 ? '—' : Math.round(median(f.runsMs))
    const verdict = f.problems.length === 0 ? 'passed' : `FAILED: ${f.problems.join('; ')}`
    return `| ${f.name} | ${f.width} × ${f.height} | ${f.bytes.toLocaleString('en-GB')} | ${(f.bytes / 1e6).toFixed(2)} | ${runs} | ${middle} | ${verdict} |`
  })
  const reads = record.files.map((f) => {
    const probed = f.ffprobe ? `${f.ffprobe.codec}, ${f.ffprobe.pixelFormat}, alpha_mode ${f.ffprobe.alphaMode}, ${f.ffprobe.packets} packets` : '—'
    const hint = f.check.softwareFailure ? `${f.check.verdictDecoder} (\`prefer-software\` failed: ${f.check.softwareFailure})` : f.check.verdictDecoder
    return `| ${f.name} | ${hint} | ${reading(f.check.held)} | ${reading(f.check.fading)} | ${reading(f.check.heldByDefault)} | ${probed} |`
  })
  const references = record.references.map((r) => {
    const verdict = r.problems.length === 0 ? 'passed' : `FAILED: ${r.problems.join('; ')}`
    return `| ${r.name} | ${r.bytes === null ? '—' : r.bytes.toLocaleString('en-GB')} | ${reading(r.held)} | ${reading(r.fading)} | ${verdict} |`
  })
  const e = record.expected
  const span = ([low, high]) => `${low} to ${high}`
  return [
    '# VNG-3 — the output spike’s measurements',
    '',
    `Made ${record.date} by \`npm run spike:output\` at commit ${record.commit}${record.uncommittedChanges ? ', with uncommitted changes' : ''}; the spike's files by SHA-256: ${Object.entries(record.sources).map(([file, hash]) => `${file} ${hash.slice(0, 12)}`).join(', ')}.`,
    '',
    `- Browser: ${record.browser.which}, version ${record.browser.version}; ${record.browser.userAgent}`,
    `- Machine: ${record.machine.cpu}, ${record.machine.cores} cores (the page saw ${record.browser.hardwareConcurrency}), ${record.machine.memoryGiB} GiB, ${record.machine.os}; Node ${record.machine.node}`,
    `- mediabunny ${record.mediabunny}; ${record.frames} frames at ${record.frameRate} frames a second (${record.lengthSeconds} s); bitrate \`QUALITY_HIGH\`; ffmpeg ${record.ffmpeg ?? 'not on this machine'}`,
    `- How measured: in the page, by \`performance.now()\`: a video from creating mediabunny's output, before its first frame is drawn, to its finished file in memory after the output's \`finalize()\`; a PNG from its draw to its bytes in memory, \`convertToBlob\` and the blob's read included; page load, the check and the copy out excluded. Every file made ${record.runs} times, a run being every file once in the order below, each video with a new output and encoder; the median of the runs. Sizes are the last run's file, in bytes (MB = 10⁶ bytes). These figures are this machine's and this browser's alone.`,
    '',
    '| File | Size | Bytes | MB | Runs (ms) | Median (ms) | Check |',
    '| --- | --- | ---: | ---: | --- | ---: | --- |',
    ...rows,
    '',
    `The check reads the alpha (0 to 255) at three places, the ground, the bar's body and the accent, in the held frame (${record.heldSeconds} s) and the frame halfway through the fade (${record.fadeSeconds} s). A place passes inside its range: held, ground ${span(e.held.ranges.ground)}, bar ${span(e.held.ranges.bar)} (due ${e.held.due.bar}), accent ${span(e.held.ranges.accent)}; fading, ground ${span(e.fading.ranges.ground)}, bar ${span(e.fading.ranges.bar)} (due ${e.fading.due.bar}), accent ${span(e.fading.ranges.accent)} (due ${e.fading.due.accent}). A fading place may read between the values of the frames either side, as a lossy encoder may hold a flat area a frame late, plus ${e.middleTolerance}; the held bar, partly transparent, within ${e.middleTolerance} of its due value; the ground, in every frame, and the held accent, opaque, within ${e.endTolerance}. The verdict reads through mediabunny with the decoder hint named (a hint, not a decoder); the held frame read with the hint \`no-preference\`, as a page taking WebCodecs' default gets it, is recorded beside it.`,
    '',
    '| File | Verdict’s hint | Held | Fading | Held, `no-preference` | ffprobe |',
    '| --- | --- | --- | --- | --- | --- |',
    ...reads,
    '',
    'The references, made with ffmpeg from VP9 WebM sources the page labelled for them, read by ffmpeg’s decode (libvpx for VP9). The owner’s comparison only, never the browser’s output:',
    '',
    '| File | Bytes | Held | Fading | Check |',
    '| --- | ---: | --- | --- | --- |',
    ...references,
    '',
  ].join('\n')
}

async function main() {
  const folder = process.argv[2]
  if (!folder) {
    console.error('usage: npm run spike:output -- <folder>')
    process.exit(2)
  }
  const out = resolve(folder)
  mkdirSync(join(out, 'sources'), { recursive: true })
  const server = await createServer({
    root: HERE,
    configFile: join(HERE, 'vite.config.ts'),
    logLevel: 'warn',
    server: { host: '127.0.0.1', port: 0 },
    optimizeDeps: { include: ['mediabunny'] },
  })
  const { browser, which } = await launch()
  try {
    await server.listen()
    const url = server.resolvedUrls?.local[0]
    if (!url) throw new Error('the dev server gave no address')
    const settings = await server.ssrLoadModule('/src/config/output.ts')
    const graphic = await server.ssrLoadModule('/src/core/test-graphic.ts')
    const page = await browser.newPage()
    page.on('console', (line) => {
      if (line.text().startsWith('[spike]')) console.log(line.text())
    })
    await page.goto(new URL(PAGE, url).href)
    await page.waitForFunction('window.vngSpike !== undefined')
    const result = await page.evaluate('window.vngSpike.run()')

    const files = result.files.map(({ base64, ...file }) => {
      if (file.bytes === 0) return { ...file, ffprobe: null, problems: file.check.problems }
      const path = join(out, file.name)
      writeFileSync(path, Buffer.from(base64, 'base64'))
      const ffprobe = file.kind === 'video' ? probe(path) : null
      const want = { ffprobeName: file.ffprobeName, width: file.width, height: file.height, frames: file.frames, matroska: true }
      const problems = [...file.check.problems, ...(ffprobe ? probeProblems(want, ffprobe) : [])]
      return { ...file, ffprobe, problems }
    })

    const T = settings.TEST_GRAPHIC
    const frameRate = settings.FRAME_RATE
    const fadeSeconds = graphic.midFadeSeconds(T)
    const expectation = (seconds) => graphic.expectationAt(seconds, T, frameRate, T.barAlpha, settings.ALPHA_TOLERANCE)
    const ffmpegVersion = hasFfmpeg() ? spawnSync('ffmpeg', ['-version'], { encoding: 'utf8' }).stdout.split('\n')[0] : null
    const references = result.referenceSources.map(({ name, base64, error }) => {
      const reference = settings.REFERENCES.find((r) => r.name === name)
      if (error) return { name, bytes: null, held: null, fading: null, ffprobe: null, problems: [`its source could not be made: ${error}`] }
      const source = join(out, 'sources', name.replace(/\.\w+$/, '.source.webm'))
      writeFileSync(source, Buffer.from(base64, 'base64'))
      if (!ffmpegVersion) return { name, bytes: null, held: null, fading: null, ffprobe: null, problems: ['ffmpeg is not on this machine'] }
      const path = join(out, name)
      const size = settings.OUTPUT_SIZES.hd
      const points = graphic.probePoints(size, T)
      try {
        makeReference(source, path, reference.ffmpegEncode)
        const held = readByFfmpeg(path, Math.round(T.heldSeconds * frameRate), size, points)
        const fading = readByFfmpeg(path, Math.round(fadeSeconds * frameRate), size, points)
        const ffprobe = probe(path)
        const frames = Math.round(T.lengthSeconds * frameRate)
        const problems = [
          ...graphic.placeProblems(held, expectation(T.heldSeconds)).map((p) => `held frame: ${p}`),
          ...graphic.placeProblems(fading, expectation(fadeSeconds)).map((p) => `fading frame: ${p}`),
          ...(ffprobe ? probeProblems({ ffprobeName: reference.ffprobeName, ...size, frames, matroska: name.endsWith('.webm') }, ffprobe) : []),
        ]
        const bytes = readFileSync(path).length
        return { name, bytes, held, fading, ffprobe, problems }
      } catch (error) {
        return { name, bytes: null, held: null, fading: null, ffprobe: null, problems: [error instanceof Error ? error.message : String(error)] }
      }
    })

    const record = {
      date: new Date().toISOString(),
      ...provenance(),
      browser: { which, version: browser.version(), userAgent: result.userAgent, hardwareConcurrency: result.hardwareConcurrency },
      machine: {
        cpu: cpus()[0]?.model ?? 'unknown',
        cores: cpus().length,
        memoryGiB: Math.round(totalmem() / 2 ** 30),
        os: `${platform()} ${release()}`,
        node: process.version,
      },
      mediabunny: JSON.parse(readFileSync(join(ROOT, 'node_modules', 'mediabunny', 'package.json'), 'utf8')).version,
      ffmpeg: ffmpegVersion,
      frameRate,
      lengthSeconds: T.lengthSeconds,
      frames: Math.round(T.lengthSeconds * frameRate),
      heldSeconds: T.heldSeconds,
      fadeSeconds,
      runs: settings.SPIKE_RUNS,
      expected: {
        held: { due: graphic.expectedReading(expectation(T.heldSeconds)), ranges: graphic.expectedRanges(expectation(T.heldSeconds)) },
        fading: { due: graphic.expectedReading(expectation(fadeSeconds)), ranges: graphic.expectedRanges(expectation(fadeSeconds)) },
        ...settings.ALPHA_TOLERANCE,
      },
      files,
      references,
    }
    writeFileSync(join(out, 'measurements.json'), `${JSON.stringify(record, null, 2)}\n`)
    writeFileSync(join(out, 'measurements.md'), report(record))
    const failed = [...files, ...references].filter((f) => f.problems.length > 0).map((f) => f.name)
    console.log(`${files.length} files and ${references.length} references written to ${out}`)
    console.log(failed.length === 0 ? 'every check passed' : `failed their check (findings, recorded): ${failed.join(', ')}`)
  } finally {
    await browser.close()
    await server.close()
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main()
