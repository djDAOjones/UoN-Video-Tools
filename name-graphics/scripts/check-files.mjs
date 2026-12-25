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
/** How many in a thousand of the words' pixels may read apart from the rest of them in a frame, in the row where the most do, so none can go missing. The real files' letter edges read 16 at the most, at 1920 × 1080. */
const WORDS_APART_PER_THOUSAND = 30
/** How much less opaque than the bar's middle any one pixel of a video's bar may be, of 255: a lossy encoder leaves ripples at its edge and about the letters. The real files read 12 at the most. A still's reads 0. */
const BAR_THIN_TOLERANCE = 20
/** How many in a thousand of a video's bar, wherever no letter touches it, may read apart from its middle: ripples again. The real files read 0.4 at the most. As many may be under the words' contrast, and as many of a row's letters under it on the bar, where the real files read none. A still's reads none. */
const BAR_APART_PER_THOUSAND = 1
/** How many in a thousand of the bar's pixels an end frame may leave faintly shown, where a lossy file leaves some. The real files read 0.6 at the most. */
const FAINT_PER_THOUSAND = 2
/** What is typed, and the way each row runs: a mark in each, looked for afterwards in what the page asked the network for. */
const ROWS = /** @type {const} */ ([
  { text: 'Zqname Bell', direction: 'ltr' },
  { text: 'Zqone in Film', direction: 'ltr' },
  { text: 'محاضر Zqtwo', direction: 'rtl' },
  { text: '电影 Zqthree', direction: 'ltr' },
])
/** The bundle that reads the files back, run in the page beside the build, which does not ship it. */
const READER = readFileSync(new URL(import.meta.resolve('mediabunny').replace(/\/dist\/.*$/, '/dist/bundles/mediabunny.min.mjs')), 'utf8')

/**
 * One pixel or place read back: red, green, blue and alpha, 0 to 255.
 *
 * @typedef {readonly [number, number, number, number]} Rgba
 */
/**
 * One frame read back: the most opaque pixel about the bar, on every side; the most opaque in it and its own edge,
 * and how many in a thousand there show more than an end frame may; the bar, the middle value of each channel wherever
 * no letter touches it, how many in a thousand of that read apart from it, each colour there with how many in a
 * thousand have it, and the least opaque pixel of the whole bar; the words, the middle
 * value of each channel where the style puts their letters, and the same for each row by itself; each colour of each
 * row's letters with how many in a thousand of them have it; how many in a thousand of the bar's pixels are opaque white
 * there; and how many in a thousand of a row's letters read apart from that middle, in the row where the most do.
 *
 * @typedef {{ about: number, most: number, faint: number, bar: Rgba, barApart: number, barColours: readonly (readonly [Rgba, number])[], barLeast: number, word: Rgba, rowWords: readonly Rgba[], rowColours: readonly (readonly (readonly [Rgba, number])[])[], words: number, apart: number }} FrameReading
 */
/**
 * A file read back: its frame's size, and its frames by name; a video's container, codec, packets and seconds besides.
 *
 * @typedef {{ width: number, height: number, container?: string, codec?: string | null, packets?: number, seconds?: number, frames: Record<string, FrameReading> }} FileReading
 */

/** How far a file's pixels may read from what was drawn, of 255: a video's by VNG-3's tolerances, a still's by no more than a rounding. @param {boolean} isVideo */
export const toleranceOf = (isVideo) => (isVideo ? ALPHA_TOLERANCE : { endTolerance: 0, middleTolerance: 1 })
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
  const { endTolerance, middleTolerance } = toleranceOf(isVideo)
  const names = Object.keys(file.frames)
  const wanted = isVideo ? Object.keys(framesOf(timing)) : ['held']
  if (names.join() !== wanted.join()) found.push(`was read at ${names.join()}, not ${wanted.join()}`)
  for (const [name, { about, most, faint, bar, barApart, barColours, barLeast, word, rowWords, rowColours, words, apart }] of Object.entries(file.frames)) {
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
    if (bar[3] - barLeast > (isVideo ? BAR_THIN_TOLERANCE : middleTolerance)) found.push(`has a hole in its bar in its ${name} frame: ${barLeast} of 255 where the rest is ${bar[3]}`)
    if (barApart > (isVideo ? BAR_APART_PER_THOUSAND : 0)) found.push(`has ${barApart.toFixed(2)} in a thousand of its bar apart from the rest in its ${name} frame`)
    if (apart > WORDS_APART_PER_THOUSAND) found.push(`has ${Math.round(apart)} in a thousand of its words' pixels apart from the rest in its ${name} frame`)
    if (name !== 'held') {
      // The words themselves too, not the bar left bare where they were, whose own share of a fade is within theirs.
      for (const [what, now, held] of /** @type {const} */ ([['bar', bar, file.frames['held']?.bar], ['words', word, file.frames['held']?.word]]))
        if (held && [0, 1, 2].some((channel) => Math.abs((now[channel] ?? 0) - (held[channel] ?? 0)) > COLOUR_TOLERANCE))
          found.push(`has the ${what} in another colour in its ${name} frame: ${now.slice(0, 3).join(', ')}, not ${held.slice(0, 3).join(', ')}`)
      continue
    }
    if (words < 5) found.push(`shows its words, opaque white, on ${words} in a thousand of the bar`)
    // Its own check: a bar at the tolerance's edge would pass above and not here, or a part of one, or a row of words.
    // Each pixel of the bar counts by its own colour, against the row it does worst under.
    const contrasts = barColours.map(([colour, share]) => ({ share, ratio: Math.min(...rowWords.map((row) => leastContrast(colour, row))) }))
    const under = contrasts.reduce((sum, { share, ratio }) => sum + (ratio < CONTRAST_AAA ? share : 0), 0)
    const allowed = isVideo ? BAR_APART_PER_THOUSAND : 0
    // And each pixel of a row's letters by its own, since the row's middle colour hides one letter of another (VNG-24):
    // one is under where more of the bar than is allowed is too near it.
    const lettersUnder = rowColours.map((row) => row.filter(([letter]) => barColours.reduce((sum, [colour, share]) => sum + (leastContrast(colour, letter) < CONTRAST_AAA ? share : 0), 0) > allowed))
    const mostUnder = Math.max(...lettersUnder.map((row) => row.reduce((sum, [, share]) => sum + share, 0)))
    if (under > allowed) found.push(`has words at ${Math.min(...contrasts.map(({ ratio }) => ratio)).toFixed(2)}:1 at the least, under ${CONTRAST_AAA}:1 on ${under.toFixed(2)} in a thousand of its bar`)
    else if (mostUnder > allowed) {
      const least = Math.min(...lettersUnder.flat().flatMap(([letter]) => barColours.map(([colour]) => leastContrast(colour, letter))))
      found.push(`has letters at ${least.toFixed(2)}:1 at the least, under ${CONTRAST_AAA}:1 on ${mostUnder.toFixed(2)} in a thousand of a row's`)
    }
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
 * One frame as read back. Written to stand alone, since `readBack` sends its text to the page's browser: it uses
 * nothing from outside itself.
 *
 * @param {ArrayLike<number>} pixels the whole frame, red, green, blue and alpha for each pixel, row by row
 * @param {number} width the frame's width in pixels
 * @param {readonly ArrayLike<number>[]} rows for each row of words, how much of each of the bar's pixels its letters should cover, 0 to 255
 * @param {{ bar: { leftPx: number, topPx: number, widthPx: number, heightPx: number }, scale: number, about: number, endTolerance: number, middleTolerance: number }} on the bar in the native frame, the frame's scale to it, how far about the bar it is not read, and the tolerances
 * @returns {FrameReading} what it holds
 */
export function readFrame(pixels, width, rows, { bar, scale, about, endTolerance, middleTolerance }) {
  const height = pixels.length / 4 / width
  /** An area of the native frame in this one's pixels, cut at its edges: left, top, right and bottom. @param {number} out how far out from the bar */
  const around = (out) => [
    Math.max(0, Math.round((bar.leftPx - out) * scale)),
    Math.max(0, Math.round((bar.topPx - out) * scale)),
    Math.min(width, Math.round((bar.leftPx + bar.widthPx + out) * scale)),
    Math.min(height, Math.round((bar.topPx + bar.heightPx + out) * scale)),
  ]
  const [left = 0, top = 0, right = 0, bottom = 0] = around(0)
  // The bar with its own edge, which is read apart from neither it nor what is about it.
  const [wholeLeft = 0, wholeTop = 0, wholeRight = 0, wholeBottom = 0] = around(about)
  let [mostAbout, most, faint] = [0, 0, 0]
  for (let y = 0; y < height; y += 1)
    for (let x = 0; x < width; x += 1) {
      const alpha = pixels[4 * (y * width + x) + 3] ?? 0
      if (x < wholeLeft || x >= wholeRight || y < wholeTop || y >= wholeBottom) mostAbout = Math.max(mostAbout, alpha)
      else {
        most = Math.max(most, alpha)
        if (alpha > endTolerance) faint += 1
      }
    }
  const barWidth = right - left
  const barPixels = barWidth * (bottom - top)
  /** Where one of the bar's pixels is in the frame. @param {number} n its number in the bar */
  const at = (n) => 4 * ((top + Math.floor(n / barWidth)) * width + left + (n % barWidth))
  /** The middle value of each channel at some places. @param {readonly number[]} places @returns {Rgba} */
  const middle = (places) => {
    /** @param {number} channel */
    const of = (channel) => {
      const seen = new Uint32Array(256)
      for (const i of places) seen[pixels[i + channel] ?? 0] = (seen[pixels[i + channel] ?? 0] ?? 0) + 1
      let passed = 0
      return Math.max(0, seen.findIndex((count) => (passed += count) > places.length / 2))
    }
    return [of(0), of(1), of(2), of(3)]
  }
  // Where each row's letters should be, wholly covered: told by the style and not by the file, so a mark elsewhere is no word.
  const letters = rows.map((row) => Array.from(row).flatMap((cover, n) => (cover === 255 ? [at(n)] : [])))
  const lettered = letters.flat()
  const word = middle(lettered)
  /** How many in a thousand of some places read apart from their middle, none to read being all of them. @param {readonly number[]} places @param {Rgba} from */
  const apartIn = (places, from) => (places.length === 0 ? 1 : places.filter((i) => from.some((value, channel) => Math.abs((pixels[i + channel] ?? 0) - value) > middleTolerance)).length / places.length) * 1000
  const white = lettered.filter((i) => Math.min(pixels[i] ?? 0, pixels[i + 1] ?? 0, pixels[i + 2] ?? 0) >= 240 && (pixels[i + 3] ?? 0) >= 249).length
  /** The bar itself: every pixel of it no letter touches, beside the letters and at its edge as well. @type {number[]} */
  const ground = []
  for (let n = 0; n < barPixels; n += 1) if (rows.every((row) => row[n] === 0)) ground.push(at(n))
  const own = middle(ground)
  /** Each colour at some places, and how many in a thousand of them have it. @param {readonly number[]} places @returns {[Rgba, number][]} */
  const coloursIn = (places) => {
    /** Each colour, its channels together, and how many pixels have it. @type {Map<number, number>} */
    const colours = new Map()
    for (const i of places) {
      const colour = (((pixels[i] ?? 0) * 256 + (pixels[i + 1] ?? 0)) * 256 + (pixels[i + 2] ?? 0)) * 256 + (pixels[i + 3] ?? 0)
      colours.set(colour, (colours.get(colour) ?? 0) + 1)
    }
    return Array.from(colours, ([colour, count]) => [[Math.floor(colour / 256 ** 3), Math.floor(colour / 256 ** 2) % 256, Math.floor(colour / 256) % 256, colour % 256], (count / places.length) * 1000])
  }
  // A letter over the bar is more opaque than it, never less, so a hole shows wherever it is.
  let barLeast = 255
  for (let n = 0; n < barPixels; n += 1) barLeast = Math.min(barLeast, pixels[at(n) + 3] ?? 0)
  return {
    about: mostAbout,
    most,
    faint: (faint / ((wholeRight - wholeLeft) * (wholeBottom - wholeTop))) * 1000,
    bar: own,
    barApart: apartIn(ground, own),
    barColours: coloursIn(ground),
    barLeast,
    word,
    rowWords: letters.map(middle),
    rowColours: letters.map(coloursIn),
    words: (white / barPixels) * 1000,
    apart: Math.max(...letters.map((row) => apartIn(row, word))),
  }
}

/**
 * Where a style sets each row of what is typed, by its own numbers: ROWS' letters all keep clear on its own baselines,
 * so the page moves none.
 *
 * @param {import('../../shared/brand/graphic-style').GraphicStyle} style the style
 * @returns {{ text: string, direction: 'ltr' | 'rtl', weight: number, sizePx: number, baselinePx: number }[]} each row, its baseline down the native frame
 */
function textsIn({ bar, name, line, baselinesPx }) {
  return baselinesPx[3].map((baselinePx, n) => {
    const { text, direction } = ROWS[n] ?? { text: '', direction: 'ltr' }
    return { text, direction, ...(n === 0 ? name : line), baselinePx: bar.topPx + baselinePx }
  })
}

/**
 * Reads a file back in the page's browser.
 *
 * @param {import('@playwright/test').Page} page any page of that browser
 * @param {Buffer} bytes the file
 * @param {boolean} isVideo whether it is the video
 * @param {import('../../shared/brand/graphic-style').GraphicStyle} style the style it was drawn in
 * @returns {Promise<FileReading>} what it holds
 */
async function readBack(page, bytes, isVideo, style) {
  const { bar, timing } = style
  return page.evaluate(
    async ({ base64, reader, reading, frames, bar, texts, fontFamily, textStartPx, nativeWidth, frameRate, about, tolerance }) => {
      const data = Uint8Array.from(globalThis.atob(base64), (c) => c.charCodeAt(0))
      const { readFrame } = await import(URL.createObjectURL(new globalThis.Blob([`export ${reading}`], { type: 'text/javascript' })))
      /** How much of each of the bar's pixels each row's letters cover, drawn here by the style and not read from the file. @type {Uint8Array[] | undefined} */
      let expected
      /** One frame, drawn by `draw`, read whole. @param {number} width @param {number} height @param {(surface: any) => void} draw */
      const read = (width, height, draw) => {
        const scale = width / nativeWidth
        /** What is drawn on a frame of this size, by `by`. @param {(surface: any) => void} by @param {number[]} area */
        const drawn = (by, [x, y, w, h] = [0, 0, width, height]) => {
          const surface = /** @type {any} */ (new globalThis.OffscreenCanvas(width, height).getContext('2d', { willReadFrequently: true }))
          by(surface)
          return surface.getImageData(x, y, w, h).data
        }
        expected ??= texts.map(({ text, direction, weight, sizePx, baselinePx }) => {
          const pixels = drawn(
            (surface) => {
              surface.scale(scale, scale)
              surface.font = `${weight} ${sizePx}px ${fontFamily}`
              surface.direction = direction
              surface.textAlign = 'left'
              surface.fillText(text, textStartPx, baselinePx)
            },
            [bar.leftPx, bar.topPx, bar.widthPx, bar.heightPx].map((px) => Math.round(px * scale)),
          )
          return Uint8Array.from({ length: pixels.length / 4 }, (_, n) => pixels[4 * n + 3])
        })
        return readFrame(drawn(draw), width, expected, { bar, scale, about, ...tolerance })
      }
      if (frames === null) {
        const picture = await globalThis.createImageBitmap(new globalThis.Blob([data], { type: 'image/png' }))
        return { width: picture.width, height: picture.height, frames: { held: read(picture.width, picture.height, (surface) => surface.drawImage(picture, 0, 0)) } }
      }
      const address = URL.createObjectURL(new globalThis.Blob([reader], { type: 'text/javascript' }))
      const { ALL_FORMATS, BufferSource, Input, VideoSampleSink } = await import(address)
      const input = new Input({ formats: ALL_FORMATS, source: new BufferSource(data.buffer) })
      const track = await input.getPrimaryVideoTrack()
      /** The frames asked for, by one kind of decoder, in the order asked for. @param {string} hardwareAcceleration */
      const decoded = async (hardwareAcceleration) => {
        const sink = new VideoSampleSink(track, { hardwareAcceleration })
        /** @type {Record<string, any>} */
        const seen = {}
        for (const name of Object.keys(frames)) {
          const sample = await sink.getSample(((frames[name] ?? 0) + 0.5) / frameRate)
          seen[name] = read(track.displayWidth, track.displayHeight, (surface) => sample.draw(surface, 0, 0))
          sample.close()
        }
        return seen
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
    { base64: bytes.toString('base64'), reader: isVideo ? READER : '', reading: readFrame.toString(), frames: isVideo ? framesOf(timing) : null, bar, texts: textsIn(style), fontFamily: style.fontFamily, textStartPx: style.textStartPx, nativeWidth: OUTPUT_SIZES.uhd.width, frameRate: FRAME_RATE, about: isVideo ? VIDEO_EDGE_PX : 0, tolerance: toleranceOf(isVideo) },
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
    for (const [n, id] of ['graphic-name', 'graphic-line-1', 'graphic-line-2', 'graphic-line-3'].entries()) await page.locator(`#${id}`).fill(ROWS[n]?.text ?? '')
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
