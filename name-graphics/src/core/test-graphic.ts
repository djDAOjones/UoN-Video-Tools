/**
 * The output spike's test graphic, its pure part (VNG-3): where the bar is
 * and how opaque everything is at a moment, where the checks read the frame,
 * and what each place should read. No canvas, no clock, no DOM: the numbers
 * come in as arguments (`src/config/output.ts` holds them), so the frames are
 * the same on every run, the page (`src/spike/output.ts`) and the runner
 * (`scripts/spike-output.mjs`) judge a decoded frame by the same places, and
 * the whole is tested in Vitest.
 */

/** The graphic's timing, in seconds. */
export interface Timeline {
  readonly lengthSeconds: number
  readonly slideInSeconds: number
  readonly fadeOutSeconds: number
}

/** The graphic at one moment. */
export interface GraphicState {
  /** How far the bar has slid in: 0 wholly off the frame's left edge, 1 home. */
  readonly slide: number
  /** Everything's opacity: 1 until the fade-out, 0 at the end. */
  readonly opacity: number
}

/** A place in the frame, as fractions of the bar's width and height from its top-left corner. */
interface BarFraction {
  readonly across: number
  readonly down: number
}

/** The graphic's geometry, as fractions of the frame (the bar) or of the bar (the accent and the places read). */
export interface Layout {
  readonly barLeft: number
  readonly barTop: number
  readonly barWidth: number
  readonly barHeight: number
  /** The opaque accent block at the bar's left, its width as a fraction of the bar's width. */
  readonly accentWidth: number
  /** Where the checks read the bar's own alpha: before its soft edge, below its text. */
  readonly barProbe: BarFraction
  /** Where the checks read the accent's alpha. */
  readonly accentProbe: BarFraction
  /** Where the checks read the ground, as fractions of the frame's width and height: outside the bar. */
  readonly groundProbe: { readonly across: number; readonly down: number }
}

/** A frame's size in pixels. */
export interface Size {
  readonly width: number
  readonly height: number
}

/** A pixel. */
export interface Point {
  readonly x: number
  readonly y: number
}

/** A rectangle in pixels. */
export interface Rect {
  readonly left: number
  readonly top: number
  readonly width: number
  readonly height: number
}

/** The alpha, 0 to 255, read at the three places. */
export interface PlaceReading {
  readonly ground: number
  readonly bar: number
  readonly accent: number
}

/** What the places should read, and how far a lossy file may stray. */
export interface Expectation {
  /** The bar's own alpha, 0 to 1, before the graphic's opacity. */
  readonly barAlpha: number
  /** The graphic's opacity at the frame read. */
  readonly opacity: number
  /**
   * The opacity's range a place may follow, the frames either side of the one
   * read: a lossy encoder may hold a flat area a frame late in a fade, which
   * is not a lost alpha. Equal to `opacity` at both ends where it is not
   * changing.
   */
  readonly opacityLow: number
  readonly opacityHigh: number
  /** How far the ground may read above 0, and the accent below 255 at full opacity. */
  readonly endTolerance: number
  /** How far a partly transparent place may stray from its expected alpha. */
  readonly middleTolerance: number
}

const clamp01 = (value: number): number => Math.min(1, Math.max(0, value))

/** The graphic at `seconds` from its start: an ease-out slide, a hold, then a linear fade. */
export function testGraphicAt(seconds: number, timeline: Timeline): GraphicState {
  const slideLinear = clamp01(seconds / timeline.slideInSeconds)
  const slide = 1 - (1 - slideLinear) ** 3
  const opacity = clamp01((timeline.lengthSeconds - seconds) / timeline.fadeOutSeconds)
  return { slide, opacity }
}

/** The number of frames in the graphic at `frameRate` frames a second. */
export function frameCount(timeline: Timeline, frameRate: number): number {
  return Math.round(timeline.lengthSeconds * frameRate)
}

/** The moment halfway through the fade-out, where the checks read a fading frame. */
export function midFadeSeconds(timeline: Timeline): number {
  return timeline.lengthSeconds - timeline.fadeOutSeconds / 2
}

/** The bar's rectangle at `slide`: wholly off the frame's left edge at 0, home at 1. */
export function barRect(size: Size, layout: Layout, slide: number): Rect {
  const width = size.width * layout.barWidth
  const home = size.width * layout.barLeft
  return {
    left: -width + (home + width) * slide,
    top: size.height * layout.barTop,
    width,
    height: size.height * layout.barHeight,
  }
}

/** Where the checks read the frame, with the bar home: the ground, the bar's body and the accent. */
export function probePoints(size: Size, layout: Layout): { ground: Point; bar: Point; accent: Point } {
  const bar = barRect(size, layout, 1)
  const at = (fraction: BarFraction): Point => ({
    x: Math.round(bar.left + bar.width * fraction.across),
    y: Math.round(bar.top + bar.height * fraction.down),
  })
  const ground = {
    x: Math.round((size.width - 1) * layout.groundProbe.across),
    y: Math.round((size.height - 1) * layout.groundProbe.down),
  }
  return { ground, bar: at(layout.barProbe), accent: at(layout.accentProbe) }
}

/** The tolerances an expectation carries. */
export interface Tolerance {
  readonly endTolerance: number
  readonly middleTolerance: number
}

/**
 * What the places should read in the frame at `seconds`: the graphic's
 * opacity there, and its range over the frames either side, at `frameRate`.
 */
export function expectationAt(
  seconds: number,
  timeline: Timeline,
  frameRate: number,
  barAlpha: number,
  tolerance: Tolerance,
): Expectation {
  const at = (t: number): number => testGraphicAt(t, timeline).opacity
  const step = 1 / frameRate
  const opacity = at(seconds)
  const around = [at(seconds - step), opacity, at(seconds + step)]
  return { barAlpha, opacity, opacityLow: Math.min(...around), opacityHigh: Math.max(...around), ...tolerance }
}

/** The places' expected alpha, 0 to 255. */
export function expectedReading(expectation: Expectation): PlaceReading {
  return {
    ground: 0,
    bar: Math.round(expectation.barAlpha * expectation.opacity * 255),
    accent: Math.round(expectation.opacity * 255),
  }
}

/** The alpha range, 0 to 255 inclusive, a place may read. */
export type AlphaRange = readonly [low: number, high: number]

/**
 * The range each place may read: the ground up to the end tolerance; the bar
 * and the accent over the opacity's range (the frames either side), with the
 * end tolerance for the accent held at full opacity and the middle one
 * otherwise; clamped to 0 to 255.
 */
export function expectedRanges(expectation: Expectation): Record<keyof PlaceReading, AlphaRange> {
  const { barAlpha, opacityLow, opacityHigh, endTolerance, middleTolerance } = expectation
  const steady = opacityLow === 1 && opacityHigh === 1
  const range = (alpha: number, tolerance: number): AlphaRange => [
    Math.max(0, Math.round(alpha * opacityLow * 255) - tolerance),
    Math.min(255, Math.round(alpha * opacityHigh * 255) + tolerance),
  ]
  return {
    ground: [0, endTolerance],
    bar: range(barAlpha, middleTolerance),
    accent: range(1, steady ? endTolerance : middleTolerance),
  }
}

/** The problems with a reading: each place outside its range, or read as no alpha at all. */
export function placeProblems(reading: PlaceReading, expectation: Expectation): string[] {
  const unread = Object.entries(reading).filter(([, alpha]) => !Number.isFinite(alpha))
  if (unread.length > 0) return unread.map(([place]) => `the ${place} reads no alpha`)
  const ranges = expectedRanges(expectation)
  const expected = expectedReading(expectation)
  const places = ['ground', 'bar', 'accent'] as const
  return places
    .filter((place) => reading[place] < ranges[place][0] || reading[place] > ranges[place][1])
    .map((place) => {
      const [low, high] = ranges[place]
      return `the ${place} reads alpha ${reading[place]}, not ${expected[place]} (${low} to ${high})`
    })
}
