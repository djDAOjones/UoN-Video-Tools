/**
 * Branding choice, loading and timing, spec section 4.
 *
 * This module picks and loads each master; `src/core/closing-timeline.ts`
 * places it on the timeline (VH-42). The pipeline uses `shared/media/clips.ts`
 * for the opaque parts and `shared/media/composite.ts` for the build over
 * picture in the two transition modes (VH-22).
 *
 * Both overlay modes are withdrawn from the interface. Their readback WAS
 * wrong in Firefox; VH-44 fixed that and verified it in all three engines, so
 * what keeps them out now is VH-45's decision rather than a defect — restoring
 * them is VH-46b. The pipeline paths never left.
 *
 * The real closing masters carry NO audio, which the maintainer confirms is
 * intended (2026-08-25) — so spec 4.4's mastered audio bed, and the rule that
 * it passes through unprocessed, describe nothing on current assets. The
 * pass-through path is kept because the placeholders still have a bed and a
 * future master might, but nothing depends on it.
 *
 * Loudness analysis still runs on source content only (spec 4.4): measuring a
 * five-second sting together with fifty minutes of speech would bias the
 * integrated figure and mis-level the whole video.
 */

import { BlobSource, Input, Mp4InputFormat, WebMInputFormat } from 'mediabunny'

import type { LanguageTag } from '../../../shared/core/language/languages'
import { errorKind } from '../../../shared/core/error-kind'
import { log } from '../../../shared/core/logger'
import type { Clip } from '../../../shared/media/clips'
import {
  BRANDING_DURATIONS,
  CLOSING_DEFAULTS,
  brandingAssetHeight,
  brandingAssetUrl,
  closingInternalTailName,
  closingOnsetName,
  closingTailName,
  type BrandingColour,
  type BrandingSegment,
  type BrandingStyle,
} from '../config/branding'
import type { OutputShape } from '../config/presets'

/** Which end of the job the loaded clip belongs to. */
export interface BrandingClip extends Clip {
  readonly segment: BrandingSegment
}

/**
 * Fetches the master matching this output.
 *
 * @returns `null` when the asset cannot be fetched. Branding is a nice-to-have
 *   relative to a correctly levelled video: a missing asset warns and is
 *   skipped rather than failing the whole job.
 */
/**
 * Fetches one branding asset.
 *
 * Both container formats are offered every time rather than chosen by file
 * extension: the tails are MP4 and the onsets are WebM, and a URL is not a
 * reliable statement about what is inside it.
 *
 * @returns `null` when the asset cannot be fetched. Branding is a nice-to-have
 *   relative to a correctly levelled video, so a missing asset warns and is
 *   skipped rather than failing the job.
 */
async function fetchClip(url: string, segment: BrandingSegment): Promise<BrandingClip | null> {
  try {
    const response = await fetch(url)
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    const input = new Input({
      formats: [new Mp4InputFormat(), new WebMInputFormat()],
      source: new BlobSource(await response.blob()),
    })
    const track = await input.getPrimaryVideoTrack()
    if (!track) throw new Error('Branding asset has no video track')

    const durationSeconds = await track.computeDuration()
    log.info('branding', 'clip loaded', { segment, url, durationSeconds })
    return { input, durationSeconds, segment }
  } catch (cause) {
    log.warn('branding', 'clip unavailable; continuing without it', {
      segment,
      url,
      reason: errorKind(cause),
    })
    return null
  }
}

/**
 * Loads the opaque part of a segment.
 *
 * For `closing` this is the real 4 s tail, which is the whole of "hard cut".
 *
 * `opening` is DORMANT and returns `null` (VH-23, iceboxed 2026-08-27). There
 * are no approved opening assets and the maintainer's position is that there
 * will not be until far later in the product's life; the generated
 * placeholders that used to stand in have been removed from `public/branding/`
 * so that no unapproved University graphic can be served by a deployed build,
 * which is the risk VH-33 named.
 *
 * The path is refused here rather than deleted throughout. Everything
 * downstream — the timeline offsets, the subtitle shift, the estimate — is
 * written in terms of an opening duration that is currently zero, and is
 * tested that way. Tearing that out would cost more than it saves and would
 * have to be rebuilt to bring the feature back. Returning `null` is the same
 * answer the pipeline already handles for branding that fails to load: the
 * segment is skipped, and the caller reports what was applied.
 */
export async function loadBrandingClip(
  segment: BrandingSegment,
  shape: OutputShape,
  options: {
    readonly brandingBaseUrl: string
    readonly colour?: BrandingColour
    /** Internal use only's tail, its words in this language (VH-126). */
    readonly internal?: LanguageTag
  },
): Promise<BrandingClip | null> {
  if (segment === 'opening') {
    log.info('branding', 'opening requested but dormant', { reason: 'no approved asset (VH-23)' })
    return null
  }
  const colour = options.colour ?? CLOSING_DEFAULTS.colour
  const height = brandingAssetHeight(shape.height)
  // Never the official tail in its place: a video asked to say Internal use
  // only that cannot is reported as having no closing, not quietly unmarked.
  // The student edition has no official tail (VH-129): `__EDITION__` is
  // tested here, at the site, so the bundler folds the branch and its bundle
  // never names one. The job and the pipeline refuse such a request before
  // this; were one to reach here, it would have no closing.
  const name = options.internal
    ? closingInternalTailName(options.internal, colour, height)
    : __EDITION__ === 'student'
      ? null
      : closingTailName(colour, height)
  if (name === null) {
    log.warn('branding', 'official closing refused', {
      reason: 'the student edition has none (VH-129)',
    })
    return null
  }
  return fetchClip(brandingAssetUrl(name, options.brandingBaseUrl), segment)
}

/**
 * Loads the 1 s transparent onset that the two transition modes composite.
 *
 * Kept separate from {@link loadBrandingClip} because it is optional in a way
 * the tail is not: if this returns `null` the job can still fall back to
 * "hard cut" and produce branding, which is why alpha decode failing in some
 * browser is a degradation rather than an outage (VH-12).
 */
export async function loadClosingOnset(
  shape: OutputShape,
  options: {
    readonly brandingBaseUrl: string
    readonly style?: BrandingStyle
    readonly colour?: BrandingColour
  },
): Promise<BrandingClip | null> {
  const url = brandingAssetUrl(
    closingOnsetName(
      options.style ?? CLOSING_DEFAULTS.style,
      options.colour ?? CLOSING_DEFAULTS.colour,
      brandingAssetHeight(shape.height),
    ),
    options.brandingBaseUrl,
  )
  return fetchClip(url, 'closing')
}

/** Nominal duration for a segment, used before the asset is loaded. */
export function nominalDuration(segment: BrandingSegment): number {
  return segment === 'opening'
    ? BRANDING_DURATIONS.openingSeconds
    : BRANDING_DURATIONS.closingSeconds
}
