// The built page's files (VNG-6), run by check-pages.mjs on every pack's build in turn: a graphic is typed, made and
// saved at both sizes as a video and as a still, and each file is read back in the same browser, the video through
// mediabunny with the software decoder asked for, as VNG-3's check reads it. Its frame, codec, length and frames, how
// much of it is clear, the bar and the words held, halfway through each fade, and the contrast of what was decoded
// are held to the style's own numbers and VNG-3's tolerances (`src/config/output.ts`). Then what the page does with a
// graphic changed after it was made, one stopped, and a failure. The files are made in the first neutral style, chosen
// where the page offers others; a pack's own style's files are VNG-7's stage 5.

import { readFileSync } from 'node:fs'
import { readFile } from 'node:fs/promises'

/** The source's own data, read as Node reads TypeScript, its types stripped. @param {string} path */
const source = (path) => import(new URL(`../${path}`, import.meta.url).href)
const { NEUTRAL_STYLES } = await source('../shared/brand/neutral/styles.ts')
const { ALPHA_TOLERANCE, FRAME_RATE, OUTPUT_SIZES } = await source('src/config/output.ts')
const { frameCount, opacityAt } = await source('src/core/graphic-drawing.ts')
const { enGB } = await source('src/i18n/en-GB.ts')

/** How long a file may take to be made on a busy machine. */
const MAKING_MILLISECONDS = 240_000
const FULL = 255
/** WCAG 1.4.6's contrast, and the ratio's own allowance for flare. */
const CONTRAST_AAA = 7
const FLARE = 0.05
/** How far from the bar a video's frame must be clear, at 3840 × 2160: a lossy encoder may soften the bar's own edge. A still's is clear up to it. */
const VIDEO_EDGE_PX = 8
/** How far a colour may read from itself held, of 255, halfway through a fade: a fade changes how much of a colour shows, never the colour. Half the near-black bar's own is 11 away; the real files read 0. */
const COLOUR_TOLERANCE = 6
/** How many in a thousand of the words' pixels may read apart from the rest of them in a frame, so no row can go missing in a fade. The real files' letter edges read 7 at the most. */
const WORDS_APART_PER_THOUSAND = 30
/** How many in a thousand of the bar's pixels an end frame may leave faintly shown, where a lossy file leaves some. The real files read 0.6 at the most. */
const FAINT_PER_THOUSAND = 2
/** What is typed: a mark in each row, looked for afterwards in what the page asked the network for. */
const ROWS = ['Zqname Bell', 'Zqone in Film', 'محاضر Zqtwo', '电影 Zqthree']
/** The bundle that reads the files back, run in the page beside the build, which does not ship it. */
const READER = readFileSync(new URL(import.meta.resolve('mediabunny').replace(/\/dist\/.*$/, '/dist/bundles/mediabunny.min.mjs')), 'utf8')

/**
 * One pixel or place read back: red, green, blue and alpha, 0 to 255.
 *
 * @typedef {readonly [number, number, number, number]} Rgba
 */
/**
 * One frame read back: the most opaque pixel about the bar, on every side; the most opaque in it and its own edge,
 * and how many in a thousand there show more than an end frame may; the bar where no words are; the words, the middle
 * value of each channel where the held frame has them; how many in a thousand of the bar's pixels those are, and how
 * many in a thousand of them read apart from that middle.
 *
 * @typedef {{ about: number, most: number, faint: number, bar: Rgba, word: Rgba, words: number, apart: number }} FrameReading
 */
/**
 * A file read back: its frame's size, and its frames by name; a video's container, codec, packets and seconds besides.
 *
 * @typedef {{ width: number, height: number, container?: string, codec?: string | null, packets?: number, seconds?: number, frames: Record<string, FrameReading> }} FileReading
 */

/** A share of light, 0 to 1, of one sRGB value, by WCAG's formula. @param {number} v */
const linear = (v) => (v / FULL <= 0.04045 ? v / FULL / 12.92 : ((v / FULL + 0.055) / 1.055) ** 2.4)
/** The luminance of three shares of light. @param {readonly number[]} c */
const luminance = ([r = 0, g = 0, b = 0]) => 0.2126 * r + 0.7152 * g + 0.0722 * b
/** Two luminances' contrast. @param {number} one @param {number} other */
const contrast = (one, other) => (Math.max(one, other) + FLARE) / (Math.min(one, other) + FLARE)

/**
 * The least contrast of the words on the bar, both as decoded, over a white picture and a black one, blended in sRGB
 * values, as most editors do, and in linear light.
 *
 * @param {Rgba} bar the bar as read back
 * @param {Rgba} word the words as read back
 * @returns {number} the ratio
 */
export function leastContrast(bar, word) {
  /** @type {((colour: Rgba, under: number) => number)[]} */
  const blends = [
    ([r, g, b, a], under) => luminance([r, g, b].map((v) => linear((v * a + under * (FULL - a)) / FULL))),
    ([r, g, b, a], under) => luminance([r, g, b].map((v) => (linear(v) * a + linear(under) * (FULL - a)) / FULL)),
  ]
  return Math.min(...blends.flatMap((blend) => [0, FULL].map((under) => contrast(blend(word, under), blend(bar, under)))))
}

/**
 * What is wrong with a file as read back.
 *
 * @param {FileReading} file the file
 * @param {{ width: number, height: number, isVideo: boolean }} want its frame's size, and whether it is the video
 * @param {{ colours: { barOpacity: number }, timing: { fadeInSeconds: number, heldSeconds: number, fadeOutSeconds: number } }} style the style it was drawn in
 * @returns {string[]} the faults, one line each
 */
export function fileFaults(file, { width, height, isVideo }, { colours, timing }) {
  /** @type {string[]} */
  const found = []
  if (file.width !== width || file.height !== height) found.push(`is ${file.width} × ${file.height}`)
  const count = frameCount(timing, FRAME_RATE)
  if (isVideo && (file.container !== 'WebM' || file.codec !== 'vp9' || file.packets !== count || Math.abs((file.seconds ?? 0) - count / FRAME_RATE) > 1 / FRAME_RATE / 2))
    found.push(`is ${file.container}, ${file.codec}, ${file.packets} frames, ${file.seconds} s, not WebM, vp9, ${count} and ${count / FRAME_RATE}`)
  const { endTolerance, middleTolerance } = isVideo ? ALPHA_TOLERANCE : { endTolerance: 0, middleTolerance: 1 }
  const names = Object.keys(file.frames)
  const wanted = isVideo ? Object.keys(framesOf(timing)) : ['held']
  if (names.join() !== wanted.join()) found.push(`was read at ${names.join()}, not ${wanted.join()}`)
  for (const [name, { about, most, faint, bar, word, words, apart }] of Object.entries(file.frames)) {
    const at = isVideo ? (framesOf(timing)[name] ?? 0) : null
    // A lossy encoder may hold a flat area a frame early or late, so a fading place may read as the frames either side.
    const near = at === null ? [1] : [at - 1, at, at + 1].map((n) => opacityAt(Math.min(count - 1, Math.max(0, n)), timing, FRAME_RATE))
    if (about > endTolerance) found.push(`is not clear about the bar in its ${name} frame: ${about} of 255`)
    if (name === 'first' || name === 'last') {
      const [barLeft, wordsLeft] = [bar[3], word[3]]
      if (barLeft > endTolerance || wordsLeft > endTolerance) found.push(`is not clear in its ${name} frame: the bar at ${barLeft} of 255, the words at ${wordsLeft}`)
      // The most opaque of the bar's half a million pixels or more, and how many show at all.
      else if (most > middleTolerance || faint > FAINT_PER_THOUSAND) found.push(`is not clear in its ${name} frame: up to ${most} of 255 in the bar, on ${faint.toFixed(1)} in a thousand`)
      continue
    }
    for (const [what, alpha, opacity] of /** @type {const} */ ([['bar', bar[3], colours.barOpacity], ['words', word[3], 1]])) {
      // Whole numbers, as VNG-3's check has them, so a reading is never refused by a fraction it cannot show.
      const [low, high] = [Math.round(Math.min(...near) * opacity * FULL - middleTolerance), Math.round(Math.max(...near) * opacity * FULL + middleTolerance)]
      if (alpha < low || alpha > high) found.push(`has the ${what} at ${alpha} of 255 in its ${name} frame, not ${low} to ${Math.min(FULL, high)}`)
    }
    if (apart > WORDS_APART_PER_THOUSAND) found.push(`has ${Math.round(apart)} in a thousand of its words' pixels apart from the rest in its ${name} frame`)
    if (name !== 'held') {
      // The words themselves too, not the bar left bare where they were, whose own share of a fade is within theirs.
      for (const [what, now, held] of /** @type {const} */ ([['bar', bar, file.frames['held']?.bar], ['words', word, file.frames['held']?.word]]))
        if (held && [0, 1, 2].some((channel) => Math.abs((now[channel] ?? 0) - (held[channel] ?? 0)) > COLOUR_TOLERANCE))
          found.push(`has the ${what} in another colour in its ${name} frame: ${now.slice(0, 3).join(', ')}, not ${held.slice(0, 3).join(', ')}`)
      continue
    }
    if (words < 5) found.push(`shows its words, opaque white, on ${words} in a thousand of the bar`)
    // Its own check: a bar at the tolerance's edge would pass above and not here.
    const least = leastContrast(bar, word)
    if (least < CONTRAST_AAA) found.push(`has words at ${least.toFixed(2)}:1 at the least, under ${CONTRAST_AAA}:1`)
  }
  return found
}

/**
 * The video's frames read back, by name: the ends, the middle of each fade, and one held.
 *
 * @param {{ fadeInSeconds: number, heldSeconds: number, fadeOutSeconds: number }} timing the style's timing
 * @returns {Record<string, number>} each frame's number, from 0
 */
function framesOf(timing) {
  const { fadeInSeconds, heldSeconds, fadeOutSeconds } = timing
  /** @param {number} seconds */
  const at = (seconds) => Math.round(seconds * FRAME_RATE)
  return {
    first: 0,
    rising: at(fadeInSeconds / 2),
    held: at(fadeInSeconds + heldSeconds / 2),
    falling: at(fadeInSeconds + heldSeconds + fadeOutSeconds / 2),
    last: frameCount(timing, FRAME_RATE) - 1,
  }
}

/**
 * Reads a file back in the page's browser.
 *
 * @param {import('@playwright/test').Page} page any page of that browser
 * @param {Buffer} bytes the file
 * @param {boolean} isVideo whether it is the video
 * @param {{ bar: { leftPx: number, topPx: number, widthPx: number, heightPx: number }, timing: { fadeInSeconds: number, heldSeconds: number, fadeOutSeconds: number } }} style the style it was drawn in
 * @returns {Promise<FileReading>} what it holds
 */
async function readBack(page, bytes, isVideo, { bar, timing }) {
  return page.evaluate(
    async ({ base64, reader, frames, bar, nativeWidth, frameRate, about, tolerance }) => {
      const data = Uint8Array.from(globalThis.atob(base64), (c) => c.charCodeAt(0))
      /** Where the held frame has the words' own colour, wholly opaque: the bar's pixels by number. @type {number[]} */
      let lettered = []
      /** One frame, drawn by `draw`, read whole; the held one first, whose words the others are read at. @param {number} width @param {number} height @param {(surface: any) => void} draw @param {boolean} isHeld */
      const read = (width, height, draw, isHeld) => {
        const surface = /** @type {any} */ (new globalThis.OffscreenCanvas(width, height).getContext('2d', { willReadFrequently: true }))
        draw(surface)
        const scale = width / nativeWidth
        /** @param {number} x @param {number} y @param {number} w @param {number} h */
        const area = (x, y, w, h) => surface.getImageData(Math.round(x * scale), Math.round(y * scale), Math.max(1, Math.round(w * scale)), Math.max(1, Math.round(h * scale))).data
        /** @type {(at: any) => any} */
        const pixel = (at) => [...at.slice(0, 4)]
        /** The most opaque pixel of an area. @param {any} pixels */
        const mostOf = (pixels) => {
          let most = 0
          for (let i = 3; i < pixels.length; i += 4) most = Math.max(most, pixels[i])
          return most
        }
        const inside = area(bar.leftPx, bar.topPx, bar.widthPx, bar.heightPx)
        if (isHeld) for (let i = 0; i < inside.length; i += 4) if (Math.min(inside[i], inside[i + 1], inside[i + 2]) >= 240 && inside[i + 3] >= 249) lettered.push(i)
        // The bar with its own edge, which is read apart from neither it nor what is about it.
        const whole = area(bar.leftPx - about, bar.topPx - about, bar.widthPx + 2 * about, bar.heightPx + 2 * about)
        let faint = 0
        for (let i = 3; i < whole.length; i += 4) if (whole[i] > tolerance.endTolerance) faint += 1
        /** The words' middle value of one channel. @param {number} channel */
        const middle = (channel) => lettered.map((i) => inside[i + channel]).sort((one, other) => one - other)[Math.floor(lettered.length / 2)] ?? 0
        const word = /** @type {Rgba} */ ([middle(0), middle(1), middle(2), middle(3)])
        const apart = lettered.filter((i) => word.some((value, channel) => Math.abs(inside[i + channel] - value) > tolerance.middleTolerance)).length
        const [right, bottom] = [bar.leftPx + bar.widthPx + about, bar.topPx + bar.heightPx + about]
        return {
          about: Math.max(
            mostOf(area(0, 0, nativeWidth, bar.topPx - about)),
            mostOf(area(0, bottom, nativeWidth, height / scale - bottom)),
            mostOf(area(0, 0, bar.leftPx - about, height / scale)),
            mostOf(area(right, 0, nativeWidth - right, height / scale)),
          ),
          most: mostOf(whole),
          faint: (faint / (whole.length / 4)) * 1000,
          // Near its right end, clear of the words, which are all short.
          bar: pixel(area(bar.leftPx + bar.widthPx * 0.95, bar.topPx + bar.heightPx / 2, 1, 1)),
          word,
          words: (lettered.length / (inside.length / 4)) * 1000,
          apart: lettered.length === 0 ? 0 : (apart / lettered.length) * 1000,
        }
      }
      if (frames === null) {
        const picture = await globalThis.createImageBitmap(new globalThis.Blob([data], { type: 'image/png' }))
        return { width: picture.width, height: picture.height, frames: { held: read(picture.width, picture.height, (surface) => surface.drawImage(picture, 0, 0), true) } }
      }
      const address = URL.createObjectURL(new globalThis.Blob([reader], { type: 'text/javascript' }))
      const { ALL_FORMATS, BufferSource, Input, VideoSampleSink } = await import(address)
      const input = new Input({ formats: ALL_FORMATS, source: new BufferSource(data.buffer) })
      const track = await input.getPrimaryVideoTrack()
      /** The frames asked for, by one kind of decoder, in the order asked for. @param {string} hardwareAcceleration */
      const decoded = async (hardwareAcceleration) => {
        const sink = new VideoSampleSink(track, { hardwareAcceleration })
        lettered = []
        /** @type {Record<string, any>} */
        const seen = {}
        for (const name of ['held', ...Object.keys(frames).filter((one) => one !== 'held')]) {
          const sample = await sink.getSample(((frames[name] ?? 0) + 0.5) / frameRate)
          seen[name] = read(track.displayWidth, track.displayHeight, (surface) => sample.draw(surface, 0, 0), name === 'held')
          sample.close()
        }
        return Object.fromEntries(Object.keys(frames).map((name) => [name, seen[name]]))
      }
      // VNG-3's rule: the software decoder, or, where the browser refuses it, the one it chooses.
      const seen = await decoded('prefer-software').catch(() => decoded('no-preference'))
      return {
        width: track.displayWidth,
        height: track.displayHeight,
        container: (await input.getFormat()).name,
        codec: track.codec,
        packets: (await track.computePacketStats()).packetCount,
        seconds: await track.computeDuration(),
        frames: seen,
      }
    },
    { base64: bytes.toString('base64'), reader: isVideo ? READER : '', frames: isVideo ? framesOf(timing) : null, bar, nativeWidth: OUTPUT_SIZES.uhd.width, frameRate: FRAME_RATE, about: isVideo ? VIDEO_EDGE_PX : 0, tolerance: ALPHA_TOLERANCE },
  )
}

/**
 * What is wrong with the files the built page makes, and with how it stops, puts away and fails to make one.
 *
 * @param {() => Promise<{ page: import('@playwright/test').Page, done: () => Promise<void> }>} fresh opens the built page anew, in English
 * @returns {Promise<string[]>} the problems found
 */
export async function graphicProblems(fresh) {
  /** @type {string[]} */
  const found = []
  const words = enGB.graphic.make
  const [style] = NEUTRAL_STYLES
  /** @param {import('@playwright/test').Page} page */
  const parts = (page) => ({
    make: page.getByRole('button', { name: words.start, exact: true }),
    cancel: page.getByRole('button', { name: words.cancel, exact: true }),
    save: page.locator('.make a[download]'),
    said: page.locator('.make [role="status"]'),
    /** @param {string} name */
    choose: (name) => page.locator('main .segment', { hasText: new RegExp(`^${name}$`) }).click(),
  })
  /** @param {import('@playwright/test').Page} page */
  const type = async (page) => {
    for (const [n, id] of ['graphic-name', 'graphic-line-1', 'graphic-line-2', 'graphic-line-3'].entries()) await page.locator(`#${id}`).fill(ROWS[n] ?? '')
  }

  const { page, done } = await fresh()
  try {
    /** @type {string[]} */
    const asked = []
    page.on('request', (request) => asked.push(`${request.url()} ${request.postData() ?? ''}`))
    const { make, cancel, save, said, choose } = parts(page)
    await type(page)
    // A page with one style says it and offers no choice.
    if ((await page.locator('.choice-style').count()) > 0) await choose(enGB.form.styles.darkBar)
    for (const [size, label] of /** @type {const} */ ([['uhd', '4k'], ['hd', 'hd']]))
      for (const output of /** @type {const} */ (['video', 'still'])) {
        const isVideo = output === 'video'
        const name = `name-graphic-${label}.${isVideo ? 'webm' : 'png'}`
        await choose(enGB.form.size[size])
        await choose(enGB.form.output[output])
        await make.click()
        await save.waitFor({ timeout: MAKING_MILLISECONDS })
        const [download] = await Promise.all([page.waitForEvent('download'), save.click()])
        if (download.suggestedFilename() !== name || !(await said.textContent())?.includes(name)) found.push(`${name} was saved as ${download.suggestedFilename()}, the page saying "${await said.textContent()}"`)
        const file = await readBack(page, await readFile(await download.path()), isVideo, style)
        found.push(...fileFaults(file, { ...OUTPUT_SIZES[size], isVideo }, style).map((fault) => `${name} ${fault}`))
      }
    const leaked = asked.filter((one) => /zq/i.test(decodeURIComponent(one)))
    if (leaked.length > 0) found.push(`making the files asked the network for what was typed: ${leaked.join(' ')}`)

    // Changed after it was made: the file is put away, and the page says so.
    await page.locator('#graphic-name').fill('Zqother')
    if ((await save.count()) !== 0 || (await said.textContent()) !== words.again) found.push(`a graphic changed after it was made is still offered, or not said: "${await said.textContent()}"`)
    // Stopped, by a change and by Cancel, and nothing comes of it later.
    await choose(enGB.form.output.video)
    await choose(enGB.form.size.uhd)
    for (const [stop, says] of /** @type {const} */ ([
      [() => page.locator('#graphic-name').fill('Zqthird'), words.stopped],
      [() => cancel.click(), words.cancelled],
    ])) {
      await make.click()
      await cancel.waitFor()
      await stop()
      if ((await said.textContent()) !== says || (await make.count()) !== 1) found.push(`a graphic stopped says "${await said.textContent()}", not "${says}"`)
    }
    await choose(enGB.form.output.still)
    await make.click()
    await save.waitFor({ timeout: MAKING_MILLISECONDS })
    if ((await save.getAttribute('download')) !== 'name-graphic-4k.png') found.push(`after two stopped, the still was offered as ${await save.getAttribute('download')}`)
  } finally {
    await done()
  }

  // A browser with no encoder, and a worker that breaks, stood in for: each said with advice that fits the size.
  for (const [why, advice] of /** @type {const} */ ([
    ['no-encoder', { uhd: words.noEncoderLarge, hd: words.noEncoder }],
    ['failed', { uhd: words.failedLarge, hd: words.failed }],
  ])) {
    const { page: failing, done: end } = await fresh()
    try {
      await failing.evaluate((reason) => {
        globalThis.Worker = /** @type {any} */ (
          class extends globalThis.EventTarget {
            postMessage() {
              setTimeout(() => this.dispatchEvent(new globalThis.MessageEvent('message', { data: { type: 'failure', why: reason, cause: 'StandIn' } })))
            }
            terminate() {}
          }
        )
      }, why)
      const { make, save, choose } = parts(failing)
      await type(failing)
      for (const size of /** @type {const} */ (['uhd', 'hd'])) {
        await choose(enGB.form.size[size])
        await make.click()
        const told = await failing.locator('.make [role="status"]', { hasText: advice[size] }).waitFor({ timeout: 10_000 }).then(() => true, () => false)
        if (!told || (await save.count()) !== 0) found.push(`a video that fails (${why}, ${size}) says "${await failing.locator('.make [role="status"]').textContent()}", not "${advice[size]}"`)
      }
    } finally {
      await end()
    }
  }
  return found
}
