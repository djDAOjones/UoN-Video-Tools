/**
 * Says a {@link SourceReport} as something a lecturer can read. The panel
 * itself is `src/ui/source-panel.ts`'s.
 *
 * Two rules shape this file. Plain language, per spec section 9.2 — the reader
 * wants to know whether their video is going to be fine. And honesty about
 * what was not examined: Mediabunny cannot see subtitle or chapter tracks, so
 * this never says "no captions", only what it did find.
 *
 * On screen they are "captions" — the word staff and EchoVideo use (VH-86).
 * In code they stay `subtitle`, which is the ISOBMFF and WebVTT term.
 */

import { locale, sentenceGap, t } from '../../i18n'
import { listFormatter } from '../../../../shared/core/language/intl'
import type { SourceReport } from '../../../../shared/core/media/source-report'
import {
  formatChannels,
  formatCodec,
  formatDuration,
  formatFileSize,
  formatFrameRate,
  formatResolution,
} from './format'

export interface Row {
  readonly term: string
  readonly detail: string
  /** Advisory note shown beneath the value, for things worth knowing but not alarming. */
  readonly note?: string
}

/** Something in the source that will NOT be in the new file. */
export interface Loss {
  readonly title: string
  readonly detail: string
}

/**
 * What the new file will not carry, said before processing starts.
 *
 * Separate from {@link buildRows} because the two are shown differently, and
 * the difference is the point (VH-87): the facts sit in a disclosure that
 * starts closed, and a loss inside a closed disclosure is a loss nobody was
 * told about — the outcome `AGENTS.md` ranks worst. The rule that sorts a
 * sentence into one or the other: what will not be in the new file is a loss;
 * what merely describes the file is a fact.
 *
 * Exported for tests. Rendering needs a DOM and the suite runs in Node, but
 * the decisions worth protecting are all here.
 */
export function buildLosses(report: SourceReport): Loss[] {
  const losses: Loss[] = []
  const { source } = t()

  // The output carries one video and one audio track, so anything beyond that
  // is content the user loses (review R-09). Finding out afterwards is too
  // late.
  const extraVideo = Math.max(0, report.videoTrackCount - 1)
  const extraAudio = Math.max(0, report.audioTrackCount - 1)
  if (extraVideo > 0 || extraAudio > 0) {
    const found: string[] = []
    if (extraVideo > 0) found.push(source.moreVideoTracks({ count: extraVideo }))
    if (extraAudio > 0) found.push(source.moreSoundTracks({ count: extraAudio }))
    losses.push({
      title: source.losses.extraTracksTitle({ found }),
      detail: source.losses.extraTracksDetail,
    })
  }

  const { tracks } = report
  if (!tracks.scanned) {
    // Only for containers the handler scan cannot read. Saying "no captions"
    // about a file we never checked would be worse than admitting we did not.
    // Any caption track is lost as surely as a scanned one, so the same
    // passage follows (VH-186, A-14).
    losses.push({
      title: source.losses.uncheckedTitle,
      detail: [source.losses.uncheckedDetail, source.losses.captionsConsequence].join(sentenceGap()),
    })
  } else {
    const found = embeddedTextTracks(tracks)
    if (found.length > 0) {
      // It used to offer a caption file field as the way out; that field is
      // gone (VH-86). Keeping the original does not make the new file
      // accessible to its viewers, so the warning says what follows (spec
      // 8.3 step 3, A-14): the place it is published must supply captions.
      // Each kind of track found is named with its own consequence — a
      // chapter track found alone was told only about captions (Codex review
      // of VH-114).
      const consequences: string[] = []
      if (tracks.subtitleTracks > 0) consequences.push(source.losses.captionsConsequence)
      if (tracks.chapterTracks > 0) consequences.push(source.losses.chaptersConsequence)
      consequences.push(source.losses.keepOriginals)
      losses.push({ title: source.captionsFound({ found }), detail: consequences.join(sentenceGap()) })
    }
  }

  return losses
}

/** e.g. `['1 caption track', '2 chapter tracks']`; empty when there are none. */
function embeddedTextTracks(tracks: SourceReport['tracks']): string[] {
  const found: string[] = []
  if (tracks.subtitleTracks > 0) found.push(t().source.captionTracks({ count: tracks.subtitleTracks }))
  if (tracks.chapterTracks > 0) found.push(t().source.chapterTracks({ count: tracks.chapterTracks }))
  return found
}

/**
 * Turns a report into the "Video properties" rows, in the order they are
 * shown.
 *
 * Facts only. Anything the new file will not carry is {@link buildLosses}'s,
 * and the same track may appear in both: the Captions row here says what was
 * found, the loss says what happens to it.
 */
export function buildRows(report: SourceReport): Row[] {
  const { video, audio, tracks } = report
  const { source } = t()

  const rateDetail = video.isVariableFrameRate
    ? source.variesOnAverage({ rate: formatFrameRate(video.frameRate.bestGuess) })
    : formatFrameRate(video.frameRate.bestGuess, 'alone')

  const rateNotes: string[] = []
  if (video.isVariableFrameRate) rateNotes.push(source.variesNote)
  // Only worth raising when conforming would meaningfully change the frame
  // count — an NTSC source shifts by a tenth of a percent and nobody cares.
  // Up or down alike, and the preset may cap the rate again, so it names none.
  if (Math.abs(video.conform.frameDeltaRatio) > 0.1) rateNotes.push(source.outputRate)

  const rows: Row[] = [
    { term: source.rows.duration, detail: formatDuration(report.durationSeconds, 'alone') },
    {
      term: source.rows.videoFormat,
      detail: formatCodec(video.codec, 'alone'),
      // The verdict below says what to do about it, in view (VH-60). This is
      // the fact behind that verdict, for whoever opens the list.
      ...(video.canDecode ? {} : { note: source.cannotDecodeVideo }),
    },
    { term: source.rows.fileSize, detail: formatFileSize(report.fileSizeBytes, 'alone') },
    {
      term: source.rows.resolution,
      detail: formatResolution(video.displayWidth, video.displayHeight),
      ...(video.rotation !== 0 ? { note: source.rotated({ degrees: video.rotation }) } : {}),
    },
    {
      term: source.rows.frameRate,
      detail: rateDetail,
      ...(rateNotes.length > 0 ? { note: rateNotes.join(' ') } : {}),
    },
  ]

  if (audio) {
    rows.push(
      {
        term: source.rows.soundFormat,
        detail: formatCodec(audio.codec, 'alone'),
        ...(audio.canDecode ? {} : { note: source.cannotDecodeAudio }),
      },
      { term: source.rows.soundChannels, detail: formatChannels(audio.channelCount) },
      {
        term: source.rows.sampleRate,
        // The figure, with its meaning beside it (spec 9.2).
        detail: source.sampleRate({
          kilohertz: Math.round(audio.sampleRate / 100) / 10,
          hertz: audio.sampleRate,
        }),
      },
    )
  } else {
    // One row, not three: a codec, a channel count and a sample rate of
    // nothing are three ways of saying the same absence.
    rows.push({ term: source.rows.sound, detail: source.noSoundTrack, note: source.noSoundNote })
  }

  const found = tracks.scanned ? embeddedTextTracks(tracks) : []
  rows.push({
    term: source.rows.captions,
    detail: !tracks.scanned
      ? source.captionsUnchecked
      : found.length > 0
        ? source.captionsFound({ found })
        : source.captionsNone,
  })

  rows.push({ term: source.rows.fileType, detail: report.container })
  return rows
}

/**
 * Step 1's read line, as the page draws it: "Video read.", then "No sound."
 * in bold when the file has none, so the loss is seen and said (VH-148).
 */
export function readLine(report: SourceReport): { readonly read: string; readonly noSound: string | null } {
  const { source } = t()
  return { read: source.readSummary, noSound: report.audio ? null : source.noSound }
}

/** A noun list as the language joins it, for the callers that need one outside a table. */
export const joinNouns = (items: readonly string[]): string => listFormatter(locale())(items)
