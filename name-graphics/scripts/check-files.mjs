// The built page's files (VNG-6), run by check-pages.mjs on every pack's build in turn: a graphic is typed, made and
// saved at both sizes as a video and as a still, and each file is read back in the same browser, the video through
// mediabunny with the software decoder asked for, as VNG-3's check reads it. Its frame, codec, length and frames, how
// much of it is clear, the bar and the words held, halfway through each fade, and the contrast of what was decoded
// are held to the style's own numbers and VNG-3's tolerances (`src/config/output.ts`). So in every style the page offers;
// in a pack's own (VNG-7) the logo's square is read as well, and stills are made of the scripts and the numbers of lines
// its criteria name, and with the typeface at the head of its stack another's, and gone. Then what the page does with a
// graphic changed after it was made, one stopped, and a failure.

import { Buffer } from 'node:buffer'
import { readFileSync, readdirSync } from 'node:fs'
import { readFile } from 'node:fs/promises'

/** The source's own data, read as Node reads TypeScript, its types stripped. @param {string} path */
const source = (path) => import(new URL(`../${path}`, import.meta.url).href)
const { NEUTRAL_STYLES } = await source('../shared/brand/neutral/styles.ts')
const { ALPHA_TOLERANCE, FRAME_RATE, OUTPUT_SIZES } = await source('src/config/output.ts')
const { frameCount, opacityAt } = await source('src/core/graphic-drawing.ts')
const { enGB } = await source('src/i18n/en-GB.ts')

/** The packs' folder. */
const BRANDS = new URL('../../shared/brand/', import.meta.url)
/** The form's fields, by their ids, the name first. */
const FIELDS = ['graphic-name', 'graphic-line-1', 'graphic-line-2', 'graphic-line-3']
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
/** How many in a thousand of the words' pixels may read apart from the rest of them in a frame, in the row where the most do, so none can go missing. The real files' letter edges read 16 at the most, at 1920 × 1080. A still's reads none. */
const WORDS_APART_PER_THOUSAND = 30
/** How much less opaque than the bar's middle any one pixel of a video's bar may be, of 255: a lossy encoder leaves ripples at its edge and about the letters. The real files read 12 at the most. A still's reads 0. */
const BAR_THIN_TOLERANCE = 20
/** How many in a thousand of a video's bar, wherever no letter touches it, may read apart from its middle: ripples again. The real files read 0.4 at the most. As many may be under the words' contrast, and as many of a row's letters under it on the bar, where the real files read none. A still's reads none. */
const BAR_APART_PER_THOUSAND = 1
/** How far a held colour may read from the style's own, of 255, in a video, whose colours are kept coarser than a still's. The real files read 5 at the most, the words' white tinted by a blue bar. */
const HELD_COLOUR_TOLERANCE = 8
/** How many in a thousand of a video's logo square may read apart from the rest of its white, or of the colour behind it: ripples along the logo's edges. The real files read 2.4 at the most. A still's reads none. */
const LOGO_APART_PER_THOUSAND = 8
/** How many in a thousand of a video's logo square may be further from opaque, held in full, than an opaque place may. The real files read none, nor may a still. */
const SEE_THROUGH_PER_THOUSAND = 1
/** How many in a thousand of a video's bar may read apart from it in the strip beside the logo's square, from the third of the file's own pixels on: the two before it are where a lossy encoder mixes the white with the blue. The real files read none, in a held frame or halfway through a fade. */
const BESIDE_LOGO_APART_PER_THOUSAND = 20
/** How many in a thousand of a row's letters may be under the words' contrast on more than a thousandth of a coloured bar, in a video, though on most of the bar no more than one is: a letter's tinted edge in one place, against a ripple in another. The real files read 9.5 at the most, at 1920 × 1080. */
const TINTED_UNDER_PER_THOUSAND = 20
/** How many in a thousand of the bar are most of it. */
const MOST_PER_THOUSAND = 500
/** How many in a thousand of the pixels a letter's or the logo's edge crosses may be other than the mix of its two sides, in a video, which blurs an edge. The real files read 2.4 at the most. A still's are the mix, each of them. */
const MIX_APART_PER_THOUSAND = 10
/** How many in a thousand of the strip about the graphic, past the pixels a video mixes at its edge, may show. The real files' shows nowhere. */
const STRAY_PER_THOUSAND = 1
/**
 * The share of red, green and blue in how light a video's pixel is (ITU-R BT.709). A video keeps every pixel's light and one
 * colour to four pixels, so beside a coloured bar the edge of a white letter is tinted: there pixels are told apart by
 * their light, and by each of the three as far as a tint may take it, which in the real files is under 36 of 255. Further than `reachPx` of the file's own pixels from
 * any edge the colour is the pixel's own, so there each of the three is held as anywhere. A grey bar tints nothing, and a
 * still keeps every colour, so in those each is held throughout.
 *
 * @type {{ shares: readonly [number, number, number], reachPx: number, tintTolerance: number }}
 */
const LIGHT_OF_VIDEO = { shares: [0.2126, 0.7152, 0.0722], reachPx: 4, tintTolerance: 36 }
/** The bytes every PNG starts with. */
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
/** The red below which a pixel of a logo's square is the colour behind it and not the logo's white, as VNG-7's Notes count them. */
const BEHIND_BELOW_RED = 100
/**
 * What shows through each logo's square, by its style: its bounds in the square at 3840 × 2160, by VNG-7's criteria, read
 * from the owner's own template and not from the pack's file; and how far from them it may read: that far in a still,
 * halved with the rest at the smaller size, and that many of its own pixels in a video, which blurs the thinnest tips
 * (127 across where the still has 128, at 1920 × 1080).
 *
 * @type {Readonly<Record<string, { leftPx: number, topPx: number, widthPx: number, heightPx: number } | undefined>>}
 */
const SHOWN_THROUGH_PX = { blueBar: { leftPx: 145, topPx: 114, widthPx: 258, heightPx: 348 } }
const SHOWN_THROUGH_TOLERANCE_PX = 2
/** How many in a thousand of the bar's pixels an end frame may leave faintly shown, where a lossy file leaves some. The real files read 0.6 at the most. */
const FAINT_PER_THOUSAND = 2
/** What is typed, and the way each row runs: a mark in each, looked for afterwards in what the page asked the network for. */
const ROWS = /** @type {const} */ ([
  { text: 'Zqname Bell', direction: 'ltr' },
  { text: 'Zqone in Film', direction: 'ltr' },
  { text: 'محاضر Zqtwo', direction: 'rtl' },
  { text: '电影 Zqthree', direction: 'ltr' },
])
/** A row left to right. @param {string} text @returns {Row} */
const ltr = (text) => ({ text, direction: 'ltr' })
/** A row right to left. @param {string} text @returns {Row} */
const rtl = (text) => ({ text, direction: 'rtl' })
/**
 * What else is typed in a pack's own style, by VNG-7's criteria: every number of lines, and each script they name.
 * `moves` where its letters come nearer than the clear ink on the style's own baselines, in Arial and in the open faces
 * of its widths, so a row must move.
 *
 * @type {readonly { what: string, rows: readonly Row[], moves?: true }[]}
 */
const CONFIGURATIONS = [
  { what: 'a name alone, with an accent above a capital and letters below the line', rows: [ltr('Ǻslaug Șerbyn')] },
  { what: 'a long Malay line', rows: [ltr('Ǻslaug Șerbyn'), ltr('Pensyarah Kanan Jabatan Kejuruteraan Mekanikal')] },
  { what: 'a right-to-left line and a line of Chinese', rows: [ltr('Jo Bell'), rtl('محاضر في الأفلام'), ltr('电影系讲师')] },
  { what: 'tall accents on neighbouring lines, and a line of mixed scripts', rows: [ltr('Ǻslaug Șerbyn'), ltr('IȚ'), ltr('iǺ'), ltr('Film 电影 سينما')], moves: true },
  { what: 'marks above and below on the last two lines', rows: [ltr('Jo Bell'), ltr('Lecturer'), ltr('IȚ'), ltr('iǺȚ')] },
  { what: 'a script none of the faces named has', rows: [ltr('Jo Bell'), ltr('ภาพยนตร์ศึกษา')] },
]
/** The typefaces for Latin letters a style's stack names, in its order: with these gone, what is left draws them. */
const LATIN_FACES = ['Arial', 'Liberation Sans', 'Arimo', 'Helvetica']
/** Two lines that tell the pack's own typeface from Arial, and from any of its widths, by their length: each fits a pack's own style in one and is too long in the other. */
const FITS_ARIAL_ALONE = 'Little Italian fairy tales: still life till first light, fifty little trifles still'
const FITS_STAND_IN_ALONE = 'Rooms 111, 117, 171, 177, 711, 717, 771, 1111, 1117, 1171, 1711, 1171'
/** The name the pack's own typeface is given to read back a file drawn in it, no device's typeface having it. */
const STAND_IN = 'Stand-in'
/** The bundle that reads the files back, run in the page beside the build, which does not ship it. */
const READER = readFileSync(new URL(import.meta.resolve('mediabunny').replace(/\/dist\/.*$/, '/dist/bundles/mediabunny.min.mjs')), 'utf8')

/** One row of what is typed, and the way it runs. @typedef {{ readonly text: string, readonly direction: 'ltr' | 'rtl' }} Row */
/** A rectangle, in the native frame. @typedef {import('../../shared/brand/graphic-style').FrameRect} FrameRect */
/** A style. @typedef {import('../../shared/brand/graphic-style').GraphicStyle} GraphicStyle */
/**
 * One pixel or place read back: red, green, blue and alpha, 0 to 255.
 *
 * @typedef {readonly [number, number, number, number]} Rgba
 */
/**
 * A logo's square read back: the middle value of each channel where the logo's white should be, and where the colour
 * behind it should show; how many in a thousand of each read apart from that, and of the bar beside the square from the
 * bar's own, where a video's is read apart from the rest of the bar; how many in a thousand of all its pixels, its
 * logo's edges too, are not opaque; its least opaque pixel; and the bounds, in the frame's own pixels from the square's
 * corner, of what is not white in it.
 *
 * @typedef {{ white: Rgba, behind: Rgba, whiteApart: number, behindApart: number, besideApart: number, mixApart: number, seeThrough: number, least: number, leftPx: number, topPx: number, widthPx: number, heightPx: number }} LogoReading
 */
/**
 * One frame read back: the most opaque pixel about the graphic, on every side; the most opaque in it and its own edge,
 * and how many in a thousand there show more than an end frame may; its logo's square, where it has one; the bar, the
 * middle value of each channel wherever no letter touches it, how many in a thousand of that read apart from it, each
 * colour there with how many in a thousand have it, and the least opaque pixel of the whole bar; the words, the middle
 * value of each channel where the style puts their letters; each colour of each row's letters with how many in a
 * thousand of them have it; how many in a thousand of the bar's pixels are opaque white there; how many in a thousand of a row's letters read apart from that middle, in the row where the most do; and where
 * anything on the bar but the bar starts and ends across the native frame, null where nothing is.
 *
 * @typedef {{ about: number, most: number, faint: number, stray: number, bar: Rgba, barApart: number, barColours: readonly (readonly [Rgba, number])[], barLeast: number, word: Rgba, rowColours: readonly (readonly (readonly [Rgba, number])[])[], words: number, apart: number, mixApart: number, ink: readonly [number, number] | null, logo?: LogoReading }} FrameReading
 */
/**
 * A file read back: its frame's size, where each row should be, down from the bar's top, and its frames by name; a
 * video's container, codec, packets and seconds besides.
 *
 * @typedef {{ width: number, height: number, container?: string, codec?: string | null, packets?: number, seconds?: number, baselinesPx?: readonly number[], frames: Record<string, FrameReading> }} FileReading
 */

/**
 * How far a file's pixels may read from what was drawn, of 255: a video's by VNG-3's tolerances, a still's by no more than
 * a rounding. `mixTolerance` is for a pixel an edge crosses, which is a mix of what is on each side of it; and `mixedPx`
 * how many of the file's own pixels past an edge a lossy encoder may still mix the two.
 *
 * @param {boolean} isVideo
 */
export const toleranceOf = (isVideo) => (isVideo ? { ...ALPHA_TOLERANCE, mixTolerance: 48, mixedPx: 2 } : { endTolerance: 0, middleTolerance: 1, mixTolerance: 3, mixedPx: 0 })
/** A share of light, 0 to 1, of one sRGB value, by WCAG's formula. @param {number} v */
const linear = (v) => (v / FULL <= 0.04045 ? v / FULL / 12.92 : ((v / FULL + 0.055) / 1.055) ** 2.4)
/** The luminance of three shares of light. @param {readonly number[]} c */
const luminance = ([r = 0, g = 0, b = 0]) => 0.2126 * r + 0.7152 * g + 0.0722 * b
/** A colour's red, green and blue. @param {string} colour `#rrggbb` */
const channelsOf = (colour) => [1, 3, 5].map((at) => Number.parseInt(colour.slice(at, at + 2), 16))
/** Whether a colour is a grey. @param {string} colour */
const isGrey = (colour) => new Set(channelsOf(colour)).size === 1
/** How light a colour is, in a video, of 255. @param {readonly number[]} colour */
const lightOf = (colour) => LIGHT_OF_VIDEO.shares.reduce((sum, share, channel) => sum + share * (colour[channel] ?? 0), 0)
/** How light the mix of white and a logo's colour behind is whose red is `BEHIND_BELOW_RED`. @param {string} behind */
const lightAtRed = (behind) => FULL - ((FULL - BEHIND_BELOW_RED) / (FULL - (channelsOf(behind)[0] ?? 0))) * (FULL - lightOf(channelsOf(behind)))
/** Whether two colours are within so much of each other in red, green and blue. @param {readonly number[]} one @param {readonly number[]} other @param {number} tolerance */
const isColour = (one, other, tolerance) => [0, 1, 2].every((channel) => Math.abs((one[channel] ?? 0) - (other[channel] ?? 0)) <= tolerance)
/** Two luminances' contrast. @param {number} one @param {number} other */
const contrast = (one, other) => (Math.max(one, other) + FLARE) / (Math.min(one, other) + FLARE)

/**
 * How light a colour is over a white picture and a black one, blended in sRGB values, as most editors do, and in linear
 * light: four luminances.
 *
 * @param {Rgba} colour a colour as read back
 * @returns {number[]} its luminance in each
 */
function lightsOf([r, g, b, a]) {
  return [0, FULL].flatMap((under) => [
    luminance([r, g, b].map((v) => linear((v * a + under * (FULL - a)) / FULL))),
    luminance([r, g, b].map((v) => (linear(v) * a + linear(under) * (FULL - a)) / FULL)),
  ])
}
/** The least contrast of two colours' luminances, each in the same four blends. @param {readonly number[]} bar @param {readonly number[]} word */
const leastOf = (bar, word) => {
  let least = Infinity
  for (let n = 0; n < bar.length; n += 1) least = Math.min(least, contrast(word[n] ?? 0, bar[n] ?? 0))
  return least
}
/**
 * Whether shares added up, each in a thousand, are more than a limit. The same shares can add up to a hair more or less by
 * their order, so a hair is no more. The least that is truly more than a whole limit is one part in as many as there are
 * pixels, over 1e-7 in a whole frame at 3840 × 2160, and 300,000 shares added up round by under 1e-9.
 *
 * @param {number} sum
 * @param {number} limit
 */
const isOver = (sum, limit) => sum - limit > 1e-8
/** The least of many numbers, too many to be a call's arguments. @param {readonly number[]} numbers */
const leastIn = (numbers) => numbers.reduce((least, one) => Math.min(least, one), Infinity)

/**
 * The least contrast of the words on the bar, both as decoded, over a white picture and a black one, blended in sRGB
 * values, as most editors do, and in linear light.
 *
 * @param {Rgba} bar the bar as read back
 * @param {Rgba} word the words as read back
 * @returns {number} the ratio
 */
export function leastContrast(bar, word) {
  return leastOf(lightsOf(bar), lightsOf(word))
}

/**
 * What is wrong with a file as read back.
 *
 * @param {FileReading} file the file
 * @param {{ width: number, height: number, isVideo: boolean }} want its frame's size, and whether it is the video
 * @param {Pick<GraphicStyle, 'id' | 'colours' | 'timing' | 'logo' | 'inkLeftPx' | 'inkRightPx'>} style the style it was drawn in
 * @returns {string[]} the faults, one line each
 */
export function fileFaults(file, { width, height, isVideo }, { id, colours, timing, logo, inkLeftPx, inkRightPx }) {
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
  for (const [name, { about, most, faint, bar, barApart, barColours, barLeast, word, rowColours, words, apart, stray, mixApart, ink, logo: square }] of Object.entries(file.frames)) {
    const at = isVideo ? (framesOf(timing)[name] ?? 0) : null
    // A lossy encoder may hold a flat area a frame early or late, so a fading place may read as the frames either side.
    const near = at === null ? [1] : [at - 1, at, at + 1].map((n) => opacityAt(Math.min(count - 1, Math.max(0, n)), timing, FRAME_RATE))
    if ((square === undefined) !== (logo === undefined)) found.push(`was read ${square === undefined ? 'without its' : 'with a'} logo's square in its ${name} frame`)
    if (about > endTolerance) found.push(`is not clear about the ${logo === undefined ? 'bar' : 'square and the bar'} in its ${name} frame: ${about} of 255`)
    if (name === 'first' || name === 'last') {
      const [barLeft, wordsLeft] = [bar[3], word[3]]
      if (barLeft > endTolerance || wordsLeft > endTolerance) found.push(`is not clear in its ${name} frame: the bar at ${barLeft} of 255, the words at ${wordsLeft}`)
      // The most opaque of the graphic's half a million pixels or more, its logo's square among them, and how many show at all.
      else if (most > middleTolerance || faint > FAINT_PER_THOUSAND) found.push(`is not clear in its ${name} frame: up to ${most} of 255 in the graphic, on ${faint.toFixed(1)} in a thousand`)
      continue
    }
    for (const [what, alpha, opacity] of /** @type {const} */ ([
      ['bar', bar[3], colours.barOpacity],
      ['words', word[3], 1],
      ...(square === undefined ? [] : /** @type {const} */ ([["logo's white", square.white[3], 1], ["logo's colour behind", square.behind[3], 1]])),
    ])) {
      // Whole numbers, as VNG-3's check has them, so a reading is never refused by a fraction it cannot show.
      // An opaque part held in full is held to the nearer of a video's two tolerances, as VNG-3's accent is.
      const tolerance = isVideo && opacity === 1 && Math.min(...near) === 1 ? endTolerance : middleTolerance
      const [low, high] = [Math.round(Math.min(...near) * opacity * FULL - tolerance), Math.round(Math.max(...near) * opacity * FULL + tolerance)]
      if (alpha < low || alpha > high) found.push(`has the ${what} at ${alpha} of 255 in its ${name} frame, not ${low} to ${Math.min(FULL, high)}`)
    }
    if (stray > STRAY_PER_THOUSAND) found.push(`shows past its edge in its ${name} frame, on ${stray.toFixed(2)} in a thousand of the strip about it`)
    if (Math.max(mixApart, square?.mixApart ?? 0) > (isVideo ? MIX_APART_PER_THOUSAND : 0)) found.push(`has ${mixApart.toFixed(2)} in a thousand of its letters' edges, and ${(square?.mixApart ?? 0).toFixed(2)} of its logo's, other than a mix of their two sides in its ${name} frame`)
    if (bar[3] - barLeast > (isVideo ? BAR_THIN_TOLERANCE : middleTolerance)) found.push(`has a hole in its bar in its ${name} frame: ${barLeast} of 255 where the rest is ${bar[3]}`)
    if (square !== undefined) {
      const [whole, allowed] = [Math.max(square.white[3], square.behind[3]), isVideo ? LOGO_APART_PER_THOUSAND : 0]
      if (whole - square.least > (isVideo ? BAR_THIN_TOLERANCE : middleTolerance)) found.push(`has a hole in its logo's square in its ${name} frame: ${square.least} of 255 where the rest is ${whole}`)
      if (square.whiteApart > allowed || square.behindApart > allowed) found.push(`has ${square.whiteApart.toFixed(2)} in a thousand of its logo's white and ${square.behindApart.toFixed(2)} of the colour behind apart from the rest in its ${name} frame`)
      // Held in full, the square is opaque, where its logo's edge crosses a pixel as anywhere: both sides of that are.
      if (name === 'held' && square.seeThrough > (isVideo ? SEE_THROUGH_PER_THOUSAND : 0)) found.push(`has ${square.seeThrough.toFixed(2)} in a thousand of its logo's square see-through in its ${name} frame`)
      if (square.besideApart > (isVideo ? BESIDE_LOGO_APART_PER_THOUSAND : 0)) found.push(`has ${square.besideApart.toFixed(2)} in a thousand of its bar beside the logo's square apart from the rest in its ${name} frame`)
      const [scale, wanted] = [width / OUTPUT_SIZES.uhd.width, SHOWN_THROUGH_PX[id]]
      const within = SHOWN_THROUGH_TOLERANCE_PX * (isVideo ? 1 : scale)
      if (wanted === undefined) found.push(`has a logo's square whose bounds nothing here gives for ${id}`)
      else if (/** @type {const} */ (['leftPx', 'topPx', 'widthPx', 'heightPx']).some((side) => Math.abs(square[side] - wanted[side] * scale) > within))
        found.push(`shows ${square.widthPx} × ${square.heightPx} through its logo, at ${square.leftPx}, ${square.topPx}, in its ${name} frame, not ${wanted.widthPx * scale} × ${wanted.heightPx * scale} at ${wanted.leftPx * scale}, ${wanted.topPx * scale}`)
    }
    if (barApart > (isVideo ? BAR_APART_PER_THOUSAND : 0)) found.push(`has ${barApart.toFixed(2)} in a thousand of its bar apart from the rest in its ${name} frame`)
    if (apart > (isVideo ? WORDS_APART_PER_THOUSAND : 0)) found.push(`has ${Math.round(apart)} in a thousand of its words' pixels apart from the rest in its ${name} frame`)
    if (name !== 'held') {
      const whole = file.frames['held']
      // The words themselves too, not the bar left bare where they were, whose own share of a fade is within theirs.
      for (const [what, now, held] of /** @type {const} */ ([['bar', bar, whole?.bar], ['words', word, whole?.word], ["logo's white", square?.white, whole?.logo?.white], ["logo's colour behind", square?.behind, whole?.logo?.behind]]))
        if (now && held && !isColour(now, held, COLOUR_TOLERANCE))
          found.push(`has the ${what} in another colour in its ${name} frame: ${now.slice(0, 3).join(', ')}, not ${held.slice(0, 3).join(', ')}`)
      continue
    }
    // Held, each part is the colour the style gives it; in a fade, above, the colour it is held.
    for (const [what, now, wanted] of /** @type {const} */ ([['bar', bar, colours.bar], ['words', word, colours.text], ["logo's white", square?.white, '#ffffff'], ["logo's colour behind", square?.behind, logo?.behind]]))
      if (now && wanted && !isColour(now, channelsOf(wanted), isVideo ? HELD_COLOUR_TOLERANCE : middleTolerance)) found.push(`has the ${what} at ${now.slice(0, 3).join(', ')}, not ${wanted}`)
    // A still's ink is read to the pixel; a video's has ripples about it.
    if (!isVideo && ink !== null && (ink[0] < inkLeftPx || ink[1] > inkRightPx)) found.push(`has ink from ${ink[0]} to ${ink[1]} px, not within ${inkLeftPx} to ${inkRightPx}`)
    if (words < 5) found.push(`shows its words, opaque white, on ${words} in a thousand of the bar`)
    // Its own check: a bar at the tolerance's edge would pass above and not here, or a part of one, or a row of words, or
    // one letter of a row (VNG-24). Each pixel of the bar and of the letters counts by its own colour, since the middles of
    // a colour's channels may together be none there is; and each colour's luminances are worked out once, as every pair
    // is asked and a video of a coloured bar has thousands.
    const barLights = barColours.map(([colour, share]) => ({ share, lights: lightsOf(colour) }))
    const allowed = isVideo ? BAR_APART_PER_THOUSAND : 0
    const rows = rowColours.map((row) => {
      /** How many in a thousand of the row's letters are under on each of the bar's colours. */
      const underOnEach = new Float64Array(barLights.length)
      const letters = row.map(([letter, share]) => {
        const lights = lightsOf(letter)
        let [underOn, least] = [0, Infinity]
        for (let n = 0; n < barLights.length; n += 1) {
          const ground = barLights[n]
          if (ground === undefined) continue
          const ratio = leastOf(ground.lights, lights)
          least = Math.min(least, ratio)
          if (ratio >= CONTRAST_AAA) continue
          underOn += ground.share
          underOnEach[n] = (underOnEach[n] ?? 0) + share
        }
        return { share, underOn, least }
      })
      return { letters, underOnEach }
    })
    // Where a row is under as a whole, most of its letters being: how much of the bar that is on.
    const under = barLights.reduce((sum, { share }, n) => sum + (rows.some(({ underOnEach }) => isOver(underOnEach[n] ?? 0, MOST_PER_THOUSAND)) ? share : 0), 0)
    /** How many in a thousand of a row's letters are under on more than so much of the bar, in the row where the most are. @param {number} most in a thousand */
    const lettersUnder = (most) => Math.max(...rows.map(({ letters }) => letters.reduce((sum, { share, underOn }) => sum + (isOver(underOn, most) ? share : 0), 0)))
    // Where a coloured bar tints the letters' edges, more of them may be under on its lightest places, but on most of the
    // bar no more than ever.
    const isTinted = isVideo && !isGrey(colours.bar)
    const [mostUnder, mostUnderOnMost] = [lettersUnder(allowed), isTinted ? lettersUnder(MOST_PER_THOUSAND) : 0]
    const least = leastIn(rows.flatMap(({ letters }) => letters.map((letter) => letter.least)))
    if (isOver(under, allowed)) found.push(`has words at ${least.toFixed(2)}:1 at the least, under ${CONTRAST_AAA}:1 on ${under.toFixed(2)} in a thousand of its bar`)
    else if (isOver(mostUnderOnMost, allowed) || isOver(mostUnder, isTinted ? TINTED_UNDER_PER_THOUSAND : allowed))
      found.push(`has letters at ${least.toFixed(2)}:1 at the least, under ${CONTRAST_AAA}:1 on ${mostUnder.toFixed(2)} in a thousand of a row's${isOver(mostUnderOnMost, allowed) ? `, and on most of its bar on ${mostUnderOnMost.toFixed(2)}` : ''}`)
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
 * @param {{ bar: FrameRect, scale: number, about: number, endTolerance: number, middleTolerance: number, mixTolerance: number, mixedPx: number, light?: { shares: readonly number[], reachPx: number, tintTolerance: number }, logo?: { box: FrameRect, cover: ArrayLike<number>, below: number } }} on the bar in the native frame, the frame's scale to it, how far about the graphic it is not read, and the tolerances; the share of red, green and blue in how light a pixel is, where that tells one pixel from another near an edge, with how near that is in the file's own pixels and how far each of the three may be tinted there; and the logo's square, with how much of each of its pixels the logo's white should cover, 0 to 255, and the red, or the light where that tells pixels apart, under which one is not white
 * @returns {FrameReading} what it holds
 */
export function readFrame(pixels, width, rows, { bar, scale, about, endTolerance, middleTolerance, mixTolerance, mixedPx, light, logo }) {
  const height = pixels.length / 4 / width
  /** An area of the native frame in this one's pixels, cut at its edges: left, top, right and bottom. @param {FrameRect} area @param {number} out how far out from it @returns {[number, number, number, number]} */
  const around = ({ leftPx, topPx, widthPx, heightPx }, out) => [
    Math.max(0, Math.round((leftPx - out) * scale)),
    Math.max(0, Math.round((topPx - out) * scale)),
    Math.min(width, Math.round((leftPx + widthPx + out) * scale)),
    Math.min(height, Math.round((topPx + heightPx + out) * scale)),
  ]
  /** Whether a place is in an area. @param {readonly [number, number, number, number]} area @param {number} x @param {number} y */
  const isIn = ([areaLeft, areaTop, areaRight, areaBottom], x, y) => x >= areaLeft && x < areaRight && y >= areaTop && y < areaBottom
  const [left, top, right, bottom] = around(bar, 0)
  // The bar with its own edge, which is read apart from neither it nor what is about it; and the logo's square with its.
  const wholeBar = around(bar, about)
  const wholeLogo = logo && around(logo.box, about)
  // Past the pixels where an encoder mixes the graphic with what is about it, nothing should show even there.
  const [mixedBar, mixedLogo] = [around(bar, mixedPx / scale), logo && around(logo.box, mixedPx / scale)]
  let [mostAbout, most, faint, inside, strip, stray] = [0, 0, 0, 0, 0, 0]
  for (let y = 0; y < height; y += 1)
    for (let x = 0; x < width; x += 1) {
      const alpha = pixels[4 * (y * width + x) + 3] ?? 0
      if (!isIn(wholeBar, x, y) && !(wholeLogo && isIn(wholeLogo, x, y))) mostAbout = Math.max(mostAbout, alpha)
      else {
        inside += 1
        most = Math.max(most, alpha)
        if (alpha > endTolerance) faint += 1
        if (!isIn(mixedBar, x, y) && !(mixedLogo && isIn(mixedLogo, x, y))) {
          strip += 1
          if (alpha > middleTolerance) stray += 1
        }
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
  /** Each pixel of the frame that is far enough inside an area of one kind to have a colour of its own, where light tells pixels apart. */
  const deep = new Uint8Array(light ? pixels.length / 4 : 0)
  /** Marks those of an area: along its rows, then down its columns, each that has only its own kind on both sides for as far as a tint reaches. @param {ArrayLike<number>} kinds what each of the area's pixels is @param {number} kind the kind looked for @param {number} areaLeft @param {number} areaTop @param {number} areaWidth */
  const markDeep = (kinds, kind, areaLeft, areaTop, areaWidth) => {
    if (!light) return
    const { reachPx } = light
    const areaHeight = kinds.length / areaWidth
    const along = new Uint8Array(kinds.length)
    for (let y = 0; y < areaHeight; y += 1)
      for (let x = 0, run = 0; x < areaWidth; x += 1) {
        run = kinds[y * areaWidth + x] === kind ? run + 1 : 0
        if (run > 2 * reachPx) along[y * areaWidth + x - reachPx] = 1
      }
    for (let x = 0; x < areaWidth; x += 1)
      for (let y = 0, run = 0; y < areaHeight; y += 1) {
        run = along[y * areaWidth + x] === 1 ? run + 1 : 0
        if (run > 2 * reachPx) deep[(areaTop + y - reachPx) * width + areaLeft + x] = 1
      }
  }
  if (light) {
    const covered = new Uint8Array(barPixels)
    for (const row of rows) for (let n = 0; n < barPixels; n += 1) if (row[n] !== 0) covered[n] = 1
    markDeep(covered, 0, left, top, barWidth)
    for (const row of rows) markDeep(row, 255, left, top, barWidth)
  }
  const [redShare = 0, greenShare = 0, blueShare = 0] = light?.shares ?? []
  /** How light a pixel is. @param {number} i */
  const lightAt = (i) => (pixels[i] ?? 0) * redShare + (pixels[i + 1] ?? 0) * greenShare + (pixels[i + 2] ?? 0) * blueShare
  /** Whether a pixel reads apart from a colour: by its alpha, by its red, green and blue, and near an edge by how light it is. Plain sums, since it is asked of every pixel of every frame. @param {number} i @param {Rgba} from */
  const isApart = (i, [red, green, blue, alpha]) => {
    if (Math.abs((pixels[i + 3] ?? 0) - alpha) > middleTolerance) return true
    const isTintable = light !== undefined && deep[i / 4] === 0
    const tolerance = isTintable ? light.tintTolerance : middleTolerance
    return (
      Math.abs((pixels[i] ?? 0) - red) > tolerance ||
      Math.abs((pixels[i + 1] ?? 0) - green) > tolerance ||
      Math.abs((pixels[i + 2] ?? 0) - blue) > tolerance ||
      (isTintable && Math.abs(lightAt(i) - (red * redShare + green * greenShare + blue * blueShare)) > middleTolerance)
    )
  }
  /** How many in a thousand of some places read apart from their middle, none to read being all of them. @param {readonly number[]} places @param {Rgba} from */
  const apartIn = (places, from) => (places.length === 0 ? 1 : places.filter((i) => isApart(i, from)).length / places.length) * 1000
  /** How many in a thousand of the pixels an edge crosses are not the mix, by how much of each `cover` says is covered, of what is on its two sides. @param {ArrayLike<number>} cover @param {(n: number) => number} placeOf where each is in the frame @param {Rgba} under @param {Rgba} over */
  const mixApartIn = (cover, placeOf, under, over) => {
    let [crossed, apart] = [0, 0]
    for (let n = 0; n < cover.length; n += 1) {
      const share = (cover[n] ?? 0) / 255
      if (share === 0 || share === 1) continue
      crossed += 1
      const i = placeOf(n)
      const [shown, hidden] = [over[3] * share, under[3] * (1 - share)]
      const alpha = shown + hidden
      if (
        Math.abs((pixels[i + 3] ?? 0) - alpha) > mixTolerance ||
        [0, 1, 2].some((channel) => Math.abs((pixels[i + channel] ?? 0) - ((over[channel] ?? 0) * shown + (under[channel] ?? 0) * hidden) / Math.max(alpha, 1)) > mixTolerance)
      )
        apart += 1
    }
    return (apart / Math.max(crossed, 1)) * 1000
  }
  const white = lettered.filter((i) => Math.min(pixels[i] ?? 0, pixels[i + 1] ?? 0, pixels[i + 2] ?? 0) >= 240 && (pixels[i + 3] ?? 0) >= 249).length
  /** The bar itself: every pixel of it no letter touches, beside the letters and at its edge as well, but for a video's own edge with the logo's square, where a lossy encoder mixes the two. @type {number[]} */
  const ground = []
  for (let n = 0; n < barPixels; n += 1)
    if (rows.every((row) => row[n] === 0) && !(wholeLogo && isIn(wholeLogo, left + (n % barWidth), top + Math.floor(n / barWidth)))) ground.push(at(n))
  const own = middle(ground)
  /** And the bar in that edge, but for the two pixels nearest the square. @type {number[]} */
  const beside = []
  if (wholeLogo) for (let n = 0; n < barPixels; n += 1) if (n % barWidth >= mixedPx && isIn(wholeLogo, left + (n % barWidth), top + Math.floor(n / barWidth))) beside.push(at(n))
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
  let [inkFrom, inkTo] = [Infinity, -1]
  for (let n = 0; n < barPixels; n += 1) {
    barLeast = Math.min(barLeast, pixels[at(n) + 3] ?? 0)
    if (!isApart(at(n), own)) continue
    inkFrom = Math.min(inkFrom, left + (n % barWidth))
    inkTo = Math.max(inkTo, left + (n % barWidth))
  }
  /** The logo's square, read where its white should be and where the colour behind it should show. @param {{ box: FrameRect, cover: ArrayLike<number>, below: number }} square @returns {LogoReading} */
  const readLogo = ({ box, cover, below }) => {
    const [boxLeft, boxTop, boxRight] = around(box, 0)
    const boxWidth = boxRight - boxLeft
    /** @type {number[]} */
    const whites = []
    /** @type {number[]} */
    const behinds = []
    let [least, seeThrough, from, to, over, under] = [255, 0, Infinity, -1, Infinity, -1]
    for (let n = 0; n < cover.length; n += 1) {
      const [x, y] = [n % boxWidth, Math.floor(n / boxWidth)]
      const place = 4 * ((boxTop + y) * width + boxLeft + x)
      least = Math.min(least, pixels[place + 3] ?? 0)
      if ((pixels[place + 3] ?? 0) < 255 - Math.max(endTolerance, 1)) seeThrough += 1
      if (cover[n] === 255) whites.push(place)
      else if (cover[n] === 0) behinds.push(place)
      if ((light ? lightAt(place) : (pixels[place] ?? 0)) < below) [from, to, over, under] = [Math.min(from, x), Math.max(to, x), Math.min(over, y), Math.max(under, y)]
    }
    markDeep(cover, 255, boxLeft, boxTop, boxWidth)
    markDeep(cover, 0, boxLeft, boxTop, boxWidth)
    const [white, behind] = [middle(whites), middle(behinds)]
    return { white, behind, whiteApart: apartIn(whites, white), behindApart: apartIn(behinds, behind), seeThrough: (seeThrough / cover.length) * 1000, besideApart: beside.length === 0 ? 0 : apartIn(beside, own), mixApart: mixApartIn(cover, (n) => 4 * ((boxTop + Math.floor(n / boxWidth)) * width + boxLeft + (n % boxWidth)), behind, white), least, leftPx: from, topPx: over, widthPx: to - from + 1, heightPx: under - over + 1 }
  }
  return {
    about: mostAbout,
    most,
    faint: (faint / inside) * 1000,
    stray: (stray / Math.max(strip, 1)) * 1000,
    ...(logo && { logo: readLogo(logo) }),
    bar: own,
    barApart: apartIn(ground, own),
    barColours: coloursIn([...ground, ...beside]),
    barLeast,
    word,
    rowColours: letters.map(coloursIn),
    words: (white / barPixels) * 1000,
    apart: Math.max(...letters.map((row) => apartIn(row, word))),
    mixApart: Math.max(...rows.map((row) => mixApartIn(row, at, own, word))),
    ink: inkTo < 0 ? null : [inkFrom / scale, (inkTo + 1) / scale],
  }
}

/**
 * Where each row should be, down from the bar's top, by VNG-7's criteria: on the style's own baseline, or moved down only
 * as far as the clear ink under the row before it asks, then up only as far as that over the bar's bottom or the row
 * after it asks, on an even pixel. Written to stand alone, as `readFrame` is.
 *
 * @param {readonly { abovePx: number, belowPx: number }[]} inks how far each row's ink reaches above and below its baseline
 * @param {{ baselinesPx: readonly (readonly number[])[], clearInkPx: number, barHeightPx: number }} style the style's own baselines, by the number of rows, its clear ink and its bar's height
 * @returns {number[]} each row's baseline
 */
export function placeRows(inks, { baselinesPx, clearInkPx, barHeightPx }) {
  const own = baselinesPx[inks.length - 1] ?? []
  /** @type {number[]} */
  const placed = []
  let floor = 0
  for (const [n, { abovePx, belowPx }] of inks.entries()) {
    placed.push(Math.max(own[n] ?? 0, 2 * Math.ceil((floor + clearInkPx + abovePx) / 2)))
    floor = (placed[n] ?? 0) + belowPx
  }
  let ceiling = barHeightPx
  for (const [n, { abovePx, belowPx }] of [...inks.entries()].reverse()) {
    placed[n] = Math.min(placed[n] ?? 0, 2 * Math.floor((ceiling - clearInkPx - belowPx) / 2))
    ceiling = (placed[n] ?? 0) - abovePx
  }
  return placed
}

/**
 * Reads a file back in the page's browser.
 *
 * @param {import('@playwright/test').Page} page any page of that browser
 * @param {Buffer} bytes the file
 * @param {boolean} isVideo whether it is the video
 * @param {GraphicStyle} style the style it was drawn in
 * @param {{ rows?: readonly Row[], fontFamily?: string, logoAddress?: string }} [drawn] what was typed; the stack its words should be in, where not the style's own; and the pack's logo, where the style has its square
 * @returns {Promise<FileReading>} what it holds
 */
async function readBack(page, bytes, isVideo, style, { rows = ROWS, fontFamily = style.fontFamily, logoAddress } = {}) {
  const { bar, timing, name, line, baselinesPx, clearInkPx, logo } = style
  const isTinted = isVideo && !isGrey(style.colours.bar)
  return page.evaluate(
    async ({ base64, reader, reading, placing, frames, bar, logo, texts, fontFamily, baselinesPx, clearInkPx, textStartPx, nativeWidth, frameRate, about, text, below, light, tolerance }) => {
      const data = Uint8Array.from(globalThis.atob(base64), (c) => c.charCodeAt(0))
      const { readFrame, placeRows } = await import(URL.createObjectURL(new globalThis.Blob([`export ${reading}\nexport ${placing}`], { type: 'text/javascript' })))
      /** @param {number} width @param {number} height @returns {any} */
      const surfaceOf = (width, height) => new globalThis.OffscreenCanvas(width, height).getContext('2d', { willReadFrequently: true })
      /** Sets a surface to write a row. @param {any} surface @param {(typeof texts)[number]} row */
      const write = (surface, { direction, weight, sizePx }) => {
        surface.font = `${weight} ${sizePx}px ${fontFamily}`
        surface.direction = direction
        surface.textAlign = 'left'
      }
      /** Where each row should be, by its ink measured here. @type {number[]} */
      const placed = placeRows(
        texts.map((row) => {
          const surface = surfaceOf(1, 1)
          write(surface, row)
          const ink = surface.measureText(row.text)
          return { abovePx: ink.actualBoundingBoxAscent, belowPx: ink.actualBoundingBoxDescent }
        }),
        { baselinesPx, clearInkPx, barHeightPx: bar.heightPx },
      )
      const picture = new globalThis.Image()
      if (logo !== undefined) {
        picture.src = logo.address
        await picture.decode()
      }
      /** How much of each of the bar's pixels each row's letters cover, and of the square's the logo's white, drawn here by the style and not read from the file. @type {{ rows: Uint8Array[], logo?: Uint8Array } | undefined} */
      let expected
      /** One frame, drawn by `draw`, read whole. @param {number} width @param {number} height @param {(surface: any) => void} draw */
      const read = (width, height, draw) => {
        const scale = width / nativeWidth
        /** What is drawn on a frame of this size, by `by`. @param {(surface: any) => void} by @param {number[]} area */
        const drawn = (by, [x, y, w, h] = [0, 0, width, height]) => {
          const surface = surfaceOf(width, height)
          by(surface)
          return surface.getImageData(x, y, w, h).data
        }
        /** How opaque `by` leaves each pixel of a box of the native frame. @param {{ leftPx: number, topPx: number, widthPx: number, heightPx: number }} box @param {(surface: any) => void} by */
        const coverOf = (box, by) => {
          const pixels = drawn(
            (surface) => {
              surface.scale(scale, scale)
              by(surface)
            },
            [box.leftPx, box.topPx, box.widthPx, box.heightPx].map((px) => Math.round(px * scale)),
          )
          return Uint8Array.from({ length: pixels.length / 4 }, (_, n) => pixels[4 * n + 3])
        }
        expected ??= {
          rows: texts.map((row, n) =>
            coverOf(bar, (surface) => {
              write(surface, row)
              // In the words' own colour, which a browser may smooth a letter's edge by.
              surface.fillStyle = text
              surface.fillText(row.text, textStartPx, bar.topPx + (placed[n] ?? 0))
            }),
          ),
          ...(logo && {
            logo: coverOf(logo.box, (surface) => {
              const { box, part } = logo
              surface.drawImage(picture, part.leftPx, part.topPx, part.widthPx, part.heightPx, box.leftPx, box.topPx, box.widthPx, box.heightPx)
            }),
          }),
        }
        return readFrame(drawn(draw), width, expected.rows, { bar, scale, about, ...tolerance, ...(light && { light }), ...(logo && { logo: { box: logo.box, cover: expected.logo, below } }) })
      }
      if (frames === null) {
        const still = await globalThis.createImageBitmap(new globalThis.Blob([data], { type: 'image/png' }))
        return { width: still.width, height: still.height, baselinesPx: placed, frames: { held: read(still.width, still.height, (surface) => surface.drawImage(still, 0, 0)) } }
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
        baselinesPx: placed,
        frames: seen,
      }
    },
    {
      base64: bytes.toString('base64'),
      reader: isVideo ? READER : '',
      reading: readFrame.toString(),
      placing: placeRows.toString(),
      frames: isVideo ? framesOf(timing) : null,
      bar,
      ...(logo !== undefined && logoAddress !== undefined && { logo: { box: logo.box, part: logo.part, address: logoAddress } }),
      texts: rows.map((row, n) => ({ ...row, ...(n === 0 ? name : line) })),
      fontFamily,
      baselinesPx,
      clearInkPx,
      textStartPx: style.textStartPx,
      nativeWidth: OUTPUT_SIZES.uhd.width,
      frameRate: FRAME_RATE,
      about: isVideo ? VIDEO_EDGE_PX : 0,
      light: isTinted ? LIGHT_OF_VIDEO : null,
      text: style.colours.text,
      below: isTinted && logo !== undefined ? lightAtRed(logo.behind) : BEHIND_BELOW_RED,
      tolerance: toleranceOf(isVideo),
    },
  )
}

/**
 * The stack a style's words are left with once its names for Latin letters are taken out: every other face it names, then
 * the system's own sans-serif, by VNG-7's criteria.
 *
 * @param {string} fontFamily the style's stack
 * @returns {string} the stack left
 */
export function withoutLatin(fontFamily) {
  const others = fontFamily.split(',').map((face) => face.trim()).filter((face) => face !== 'sans-serif' && !LATIN_FACES.includes(face.replaceAll("'", '')))
  return [...others, 'sans-serif'].join(', ')
}

/**
 * What is wrong with the files the built page makes, and with how it stops, puts away and fails to make one.
 *
 * @param {() => Promise<{ page: import('@playwright/test').Page, done: () => Promise<void> }>} fresh opens the built page anew, in English
 * @param {string} pack the brand pack it was built for
 * @param {URL} brands the packs' folder
 * @returns {Promise<string[]>} the problems found
 */
export async function graphicProblems(fresh, pack, brands = BRANDS) {
  /** @type {string[]} */
  const found = []
  const words = enGB.graphic.make
  const assets = new URL(`${pack}/assets/`, brands)
  /** @type {{ OWN_STYLES: readonly GraphicStyle[] }} */
  const { OWN_STYLES } = await import(new URL(`${pack}/styles.ts`, brands).href)
  // The neutral styles last, so what follows the files is done in one of them on every page.
  const styles = [...OWN_STYLES, ...NEUTRAL_STYLES]
  /** What a file in a style is read back against, beside what was typed. @param {GraphicStyle} style */
  const logoOf = ({ logo }) => (logo === undefined ? {} : { logoAddress: `data:image/svg+xml,${encodeURIComponent(readFileSync(new URL('logo.svg', assets), 'utf8'))}` })
  /** @param {import('@playwright/test').Page} page */
  const parts = (page) => ({
    make: page.getByRole('button', { name: words.start, exact: true }),
    cancel: page.getByRole('button', { name: words.cancel, exact: true }),
    save: page.locator('.make a[download]'),
    said: page.locator('.make [role="status"]'),
    /** @param {string} name */
    choose: (name) => page.locator('main .segment', { hasText: new RegExp(`^${name}$`) }).click(),
  })
  /** @param {import('@playwright/test').Page} page @param {readonly Row[]} rows */
  const type = async (page, rows = ROWS) => {
    for (const [n, id] of FIELDS.entries()) await page.locator(`#${id}`).fill(rows[n]?.text ?? '')
  }
  /** Chooses a style; a page with one says it and offers no choice. @param {import('@playwright/test').Page} page @param {GraphicStyle} style */
  const wear = async (page, { id }) => {
    if ((await page.locator('.choice-style').count()) > 0) await parts(page).choose(enGB.form.styles[id])
  }
  /** Makes the file the form asks for and saves it, as a person does. @param {import('@playwright/test').Page} page @param {'video' | 'still'} output what the form asks for @returns {Promise<{ name: string, bytes: Buffer }>} the name it was saved under, and what was saved */
  const saved = async (page, output) => {
    const { make, save } = parts(page)
    await make.click()
    await save.waitFor({ timeout: MAKING_MILLISECONDS })
    const [download] = await Promise.all([page.waitForEvent('download'), save.click()])
    const [name, bytes] = [download.suggestedFilename(), await readFile(await download.path())]
    if (output === 'still' && !bytes.subarray(0, PNG_SIGNATURE.length).equals(PNG_SIGNATURE)) found.push(`${name} is no PNG`)
    return { name, bytes }
  }

  for (const style of styles) {
    const { page, done } = await fresh()
    try {
      /** @type {string[]} */
      const asked = []
      page.on('request', (request) => asked.push(`${request.url()} ${request.postData() ?? ''}`))
      const { make, cancel, save, said, choose } = parts(page)
      /** Every file asked for of what is already typed, held to a style, and the preview beside them. @param {GraphicStyle} style @param {string} what @param {readonly ('video' | 'still')[]} outputs @param {readonly Row[]} rows @returns {Promise<FileReading[]>} the files read */
      const readFiles = async (style, what, outputs, rows) => {
        /** @type {FileReading[]} */
        const files = []
        const drawn = { rows, ...logoOf(style) }
        // Every row meant to be made: with one refused there is no preview, and no file would come however long it was waited for.
        if ((await page.locator('.preview-frame canvas').count()) === 0) {
          found.push(`${what}, is refused in ${style.id}`)
          return files
        }
        for (const [size, label] of /** @type {const} */ ([['uhd', '4k'], ['hd', 'hd']]))
          for (const output of outputs) {
            const isVideo = output === 'video'
            const name = `name-graphic-${label}.${isVideo ? 'webm' : 'png'}`
            await choose(enGB.form.size[size])
            await choose(enGB.form.output[output])
            const file = await saved(page, output)
            if (file.name !== name || !(await said.textContent())?.includes(name)) found.push(`${name} was saved as ${file.name}, the page saying "${await said.textContent()}"`)
            files.push(await readBack(page, file.bytes, isVideo, style, drawn))
            found.push(...fileFaults(/** @type {FileReading} */ (files.at(-1)), { ...OUTPUT_SIZES[size], isVideo }, style).map((fault) => `${name} in ${style.id}, ${what}, ${fault}`))
          }
        // The preview is the same picture, on a canvas of the smaller size, there since before the files were.
        const shown = await page.locator('.preview-frame canvas').evaluate((/** @type {any} */ canvas) => canvas.toDataURL('image/png'))
        const preview = await readBack(page, Buffer.from(shown.slice(shown.indexOf(',') + 1), 'base64'), false, style, drawn)
        found.push(...fileFaults(preview, { ...OUTPUT_SIZES.hd, isVideo: false }, style).map((fault) => `the preview in ${style.id}, ${what}, ${fault}`))
        return files
      }
      // Typed on the page as it opens, before the style is chosen, and not again after, so what is typed is seen to outlive
      // the choice.
      await type(page)
      await wear(page, style)
      await readFiles(style, 'three lines', ['video', 'still'], ROWS)
      if (OWN_STYLES.includes(style))
        for (const { what, rows, moves } of CONFIGURATIONS) {
          await type(page, rows)
          const files = await readFiles(style, what, ['still'], rows)
          if (moves && files.some(({ baselinesPx }) => baselinesPx?.join() === style.baselinesPx[rows.length - 1]?.join())) found.push(`${what}, moved no row in ${style.id}, so nothing was shown of how one is moved`)
        }
      const leaked = asked.filter((one) => /zq/i.test(decodeURIComponent(one)))
      if (leaked.length > 0) found.push(`making the files asked the network for what was typed: ${leaked.join(' ')}`)

      // The rest once, on the last page, in a neutral style on every build.
      if (style !== styles.at(-1)) continue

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

  // The words' faces, in a pack's own style (VNG-7).
  for (const style of OWN_STYLES) {
    const asDrawn = { ...OUTPUT_SIZES.uhd, isVideo: false }
    const face = readdirSync(assets).find((name) => name.endsWith('.woff2'))
    if (face === undefined) return [...found, `${pack} has no typeface to stand in Arial's place`]
    /** Gives a page the pack's own typeface under another name, at both weights the words are set in. @param {import('@playwright/test').Page} on @param {string} family */
    const standIn = (on, family) =>
      on.evaluate(
        async ({ family, weights, base64 }) => {
          for (const weight of weights) {
            const added = new globalThis.FontFace(family, Uint8Array.from(globalThis.atob(base64), (c) => c.charCodeAt(0)), { weight: String(weight) })
            globalThis.document.fonts.add(await added.load())
          }
        },
        { family, weights: [style.name.weight, style.line.weight], base64: readFileSync(new URL(face, assets)).toString('base64') },
      )
    /** What is typed about a line that only one of the two typefaces fits. @param {string} line @returns {readonly Row[]} */
    const about = (line) => [ltr('Jo Bell'), ltr(line), ltr('电影系讲师')]
    // The words follow the device's face: with Arial's name another typeface's, the line that was too long is made, in
    // that typeface, and the one that was made is too long.
    for (const [whose, refused, taken] of /** @type {const} */ ([['the device', FITS_STAND_IN_ALONE, FITS_ARIAL_ALONE], ['a stand-in', FITS_ARIAL_ALONE, FITS_STAND_IN_ALONE]])) {
      const { page: worded, done: end } = await fresh()
      try {
        const { make, cancel, save, choose } = parts(worded)
        const line = worded.locator('#graphic-line-1')
        if (whose === 'a stand-in') await standIn(worded, LATIN_FACES[0] ?? '')
        await wear(worded, style)
        await choose(enGB.form.output.still)
        await type(worded, about(refused))
        await make.click()
        if ((await line.getAttribute('aria-invalid')) !== 'true' || (await cancel.count()) + (await save.count()) !== 0) found.push(`with Arial ${whose}'s, "${refused}" is not too long in ${style.id}, or is made though it is`)
        await type(worded, about(taken))
        if ((await line.getAttribute('aria-invalid')) === 'true') {
          found.push(`with Arial ${whose}'s, "${taken}" is refused in ${style.id}`)
          continue
        }
        const { bytes } = await saved(worded, 'still')
        // Read on a page where Arial is the device's own again, and the stand-in goes by a name of its own.
        const { page: reader, done: close } = await fresh()
        try {
          await standIn(reader, STAND_IN)
          /** @param {string} fontFamily */
          const faultsIn = async (fontFamily) => fileFaults(await readBack(reader, bytes, false, style, { rows: about(taken), fontFamily, ...logoOf(style) }), asDrawn, style)
          const [inDevices, inStandIn] = [await faultsIn(style.fontFamily), await faultsIn(`${STAND_IN}, ${style.fontFamily}`)]
          const [own, other] = whose === 'a stand-in' ? [inStandIn, inDevices] : [inDevices, inStandIn]
          found.push(...own.map((fault) => `a still in ${style.id} with Arial ${whose}'s ${fault}`))
          if (other.length === 0) found.push(`a still in ${style.id} with Arial ${whose}'s reads alike in either typeface`)
        } finally {
          await close()
        }
      } finally {
        await end()
      }
    }
    // With none of the stack's faces for Latin letters: their names taken out of the page's own script on its way.
    const { page: bare, done: end } = await fresh()
    try {
      // Each script's names taken out, and any of them left in one: a stack in another order would keep its own, unseen.
      let taken = 0
      /** @type {Set<string>} */
      const left = new Set()
      const names = new RegExp(LATIN_FACES.map((name) => (name.includes(' ') ? `\\\\?'${name}\\\\?'` : name)).join(', *') + ', *', 'g')
      await bare.route(/\.js$/, async (route) => {
        const script = await (await route.fetch()).text()
        taken += script.match(names)?.length ?? 0
        const body = script.replace(names, '')
        for (const name of LATIN_FACES) if (new RegExp(`\\b${name}\\b`).test(body)) left.add(name)
        await route.fulfill({ contentType: 'text/javascript', body })
      })
      await bare.reload()
      await wear(bare, style)
      await parts(bare).choose(enGB.form.output.still)
      await type(bare)
      if (taken === 0 || left.size > 0) {
        found.push(`the page's script does not name ${LATIN_FACES.join(', ')} together and in that order wherever it names one${left.size > 0 ? `, ${[...left].join(', ')} being left` : ''}, so nothing was shown of its words without them`)
        continue
      }
      if ((await bare.locator('.preview-frame canvas').count()) === 0) {
        found.push(`with no ${LATIN_FACES.join(', ')}, words are refused in ${style.id}`)
        continue
      }
      const { bytes } = await saved(bare, 'still')
      const file = await readBack(bare, bytes, false, style, { fontFamily: withoutLatin(style.fontFamily), ...logoOf(style) })
      found.push(...fileFaults(file, asDrawn, style).map((fault) => `a still in ${style.id} with no ${LATIN_FACES.join(', ')} ${fault}`))
    } finally {
      await end()
    }
  }
  return found
}
