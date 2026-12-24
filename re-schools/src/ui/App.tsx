/**
 * The RE in Schools Video Tool's page (UVT-12): five steps down one page.
 * Choose a recording, keep the part wanted, set the title card, choose the
 * ending, and create the video. Everything is made in this browser; the
 * recording never leaves the device.
 */
import {
  Button,
  Checkbox,
  FileUploaderDropContainer,
  Heading,
  InlineNotification,
  ProgressBar,
  SkipToContent,
  TextArea,
  TextInput,
} from '@carbon/react'
import { useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { flushSync } from 'react-dom'

import uonLogoSvg from '../../../shared/brand/uon/assets/logo.svg?raw'
import { ILLUSTRATIONS, PARTNERS, type PartnerId } from '../config/assets'
import { PREVIEW } from '../config/card'
import { PREVIEW_TIMING } from '../config/timing'
import { describeProblem, layoutCard } from '../core/card-layout'
import { fitInside } from '../core/frame'
import { formatSize, formatTime, outputFileName } from '../core/text'
import { exactField, fieldSeconds, readTrim, typedField, type TimeField } from '../core/trim'
import { buildTimeline } from '../core/timeline'
import { assetUrl, loadAssets, loadIllustration, type LoadedAssets } from '../media/assets'
import { drawGraphics, type SceneArt } from '../render/scene'
import { measureOn, type Surface } from '../render/surface'
import { Player } from './Player'
import { ScenePreview, type DrawFrame } from './ScenePreview'
import { loadSettings, saveSettings, type Settings } from './settings'
import { useRenderJob } from './use-render-job'

/** What the page shows that is worked out at start-up. */
export interface AppProps {
  /** The footer's version line. */
  readonly version: string
}

/**
 * A question asked before a finished video is let go (UVT-13, WCAG 3.3.6): by Create, or by another recording. It
 * belongs to the video it was asked about, by its address, and lapses once that video is gone.
 */
type DiscardQuestion = { readonly url: string } & (
  { readonly kind: 'create' } | { readonly kind: 'recording'; readonly file: File }
)

/** A recording chosen, and an address the page's player reads it from. */
interface Recording {
  readonly file: File
  readonly url: string
}

/** What the player reports of a recording once it has read it. */
interface RecordingFacts {
  readonly seconds: number
  readonly width: number
  readonly height: number
}

/** The player's readiness from which it holds a frame to draw. */
const HAS_CURRENT_FRAME = 2
/** A percentage's hundred. */
const PERCENT = 100
/** Progress is said to a screen reader in steps of this many percent. */
const ANNOUNCE_STEP_PERCENT = 10

/**
 * The University's white logo as one path, as the lobby draws it (`lobbyLogo()` in scripts/build-lobby.mjs): the
 * shared file's view box and its shapes joined in order under the even-odd rule, the drawing checked against the
 * file's own render for the bytes the root gate pins (`LOGO_SHA256`). One path, since the accessibility gate measures
 * a graphic's shapes against each other and cannot settle many touching ones (WCAG 1.4.11). The file's empty backing
 * rectangle paints nothing and is left out.
 */
const UON_LOGO = {
  viewBox: /viewBox="([^"]+)"/.exec(uonLogoSvg)?.[1] ?? '0 0 197 72',
  path: [...uonLogoSvg.matchAll(/<path\b[^>]*\sd="([^"]+)"/g)].map(([, d]) => d).join(' '),
}

/** The illustration picker's choices: each illustration, then none. */
const ILLUSTRATION_CHOICES: readonly {
  readonly id: string | null
  readonly label: string
  readonly thumbPath: string | null
}[] = [...ILLUSTRATIONS, { id: null, label: 'No illustration', thumbPath: null }]

/** Whether this copy holds the repository's placeholder pictures and music, not the project's own. */
const PLACEHOLDER_MEDIA = __MEDIA_KIND__ === 'placeholder'

/** Whether this browser has the video encoder the tool is built on. */
const SUPPORTED = typeof VideoEncoder !== 'undefined' && typeof OffscreenCanvas !== 'undefined'

/**
 * What a Carbon text field is described by: its error while it is refused, else its helper text. Carbon points a
 * refused field at its error by `aria-errormessage` alone, which a screen reader is not bound to read, and drops the
 * helper text from its description; the error is named here as its description too (UVT-13, WCAG 3.3.1, 4.1.2).
 * @param id The field's id, from which Carbon names its error and helper text.
 * @param invalid Whether the field shows its error.
 * @returns The id of the element that describes the field.
 */
function describedBy(id: string, invalid: boolean): string {
  return invalid ? `${id}-error-msg` : `${id}-helper-text`
}

/** The recording's current frame, or a plain ground, under a preview's card. */
function drawStandIn(
  surface: Surface,
  width: number,
  height: number,
  player: HTMLVideoElement | null,
): void {
  surface.fillStyle = PREVIEW.standInColour
  surface.fillRect(0, 0, width, height)
  if (player === null || player.readyState < HAS_CURRENT_FRAME || player.videoWidth === 0) return
  const size = fitInside(player.videoWidth, player.videoHeight, width, height)
  surface.drawImage(
    player,
    (width - size.width) / 2,
    (height - size.height) / 2,
    size.width,
    size.height,
  )
}

/** The page. */
export function App({ version }: AppProps) {
  const [settings, setSettings] = useState<Settings>(loadSettings)
  const change = (changed: Partial<Settings>): void =>
    setSettings((now) => ({ ...now, ...changed }))
  useEffect(() => saveSettings(settings), [settings])
  const job = useRenderJob()

  // The tool's own media, loaded once.
  const [assets, setAssets] = useState<LoadedAssets | null>(null)
  const [assetError, setAssetError] = useState<string | null>(null)
  useEffect(() => {
    let live = true
    loadAssets().then(
      (loaded) => {
        if (live) setAssets(loaded)
      },
      (cause: unknown) => {
        if (live) setAssetError(cause instanceof Error ? cause.message : String(cause))
      },
    )
    return () => {
      live = false
    }
  }, [])

  // The illustration chosen, loaded when the choice changes.
  // A failure belongs to the illustration that failed: another choice, or none, is not held up by it.
  const [illustration, setIllustration] = useState<{
    readonly id: string
    readonly picture: ImageBitmap
  } | null>(null)
  const [illustrationError, setIllustrationError] = useState<{
    readonly id: string
    readonly message: string
  } | null>(null)
  useEffect(() => {
    const chosen = ILLUSTRATIONS.find((candidate) => candidate.id === settings.illustrationId)
    if (chosen === undefined) return
    let live = true
    loadIllustration(chosen).then(
      (picture) => {
        if (!live) {
          // Loaded after the choice moved on: let go at once.
          picture.close()
          return
        }
        setIllustration({ id: chosen.id, picture })
        setIllustrationError(null)
      },
      (cause: unknown) => {
        if (live)
          setIllustrationError({
            id: chosen.id,
            message: cause instanceof Error ? cause.message : String(cause),
          })
      },
    )
    return () => {
      live = false
    }
  }, [settings.illustrationId])
  // A picture replaced is let go, not left for the browser to find.
  useEffect(() => {
    if (illustration === null) return
    return () => illustration.picture.close()
  }, [illustration])
  const illustrationPicture =
    illustration !== null && illustration.id === settings.illustrationId
      ? illustration.picture
      : null
  const illustrationProblem =
    illustrationError !== null && illustrationError.id === settings.illustrationId
      ? illustrationError.message
      : null

  // The recording and the part of it kept.
  const [recording, setRecording] = useState<Recording | null>(null)
  const [facts, setFacts] = useState<RecordingFacts | null>(null)
  const [recordingError, setRecordingError] = useState<string | null>(null)
  // Each field keeps the exact time behind its text until the user types in it.
  const [startField, setStartField] = useState<TimeField>(exactField(0))
  const [endField, setEndField] = useState<TimeField>(typedField(''))
  const player = useRef<HTMLVideoElement | null>(null)
  const uploader = useRef<HTMLButtonElement | null>(null)
  const createButton = useRef<HTMLButtonElement | null>(null)
  const keepButton = useRef<HTMLButtonElement | null>(null)
  const chooseRecording = (file: File): void => {
    // A video made from the recording before is let go with it.
    job.reset()
    setRecording({ file, url: URL.createObjectURL(file) })
    setFacts(null)
    setRecordingError(null)
    setStartField(exactField(0))
    setEndField(typedField(''))
  }
  // A recording's address is given up when another replaces it, or the page goes.
  useEffect(() => {
    if (recording === null) return
    return () => URL.revokeObjectURL(recording.url)
  }, [recording])

  const reading =
    facts === null
      ? null
      : readTrim(fieldSeconds(startField), fieldSeconds(endField), facts.seconds)
  const startProblem = reading?.startProblem ?? null
  const endProblem = reading?.endProblem ?? null
  const trim = reading?.trim ?? null

  // The card's text, fitted with the page's own measure of the card's faces.
  const measure = useMemo(() => {
    if (assets === null) return null
    const surface = new OffscreenCanvas(1, 1).getContext('2d')
    return surface === null ? null : measureOn(surface)
  }, [assets])
  const card = useMemo(
    () => (measure === null ? null : layoutCard(settings.title, settings.subtitle, measure)),
    [measure, settings.title, settings.subtitle],
  )
  const cardProblem =
    settings.hasTitleCard && card !== null && card.problem !== null ? card.problem : null
  const titleInvalid =
    cardProblem !== null && (cardProblem.kind === 'title-missing' || cardProblem.field === 'title')

  const art = useMemo<SceneArt | null>(() => {
    if (assets === null) return null
    const partnerLogos: ImageBitmap[] = []
    for (const partner of PARTNERS) {
      const logo = assets.partnerLogos.get(partner.id)
      if (logo !== undefined && settings.partnerIds.includes(partner.id)) partnerLogos.push(logo)
    }
    return {
      illustration: illustrationPicture,
      projectLogo: assets.projectLogo,
      partnerLogos,
      uonLogo: assets.uonLogo,
    }
  }, [assets, illustrationPicture, settings.partnerIds])

  // The previews: the same drawing as the finished video, around a stand-in recording.
  const hasPartnerCard = settings.partnerIds.length > 0 || settings.projectLogoOnEnding
  const hasEnding = hasPartnerCard || settings.hasUonCard
  const openingTimeline = useMemo(
    () =>
      buildTimeline({
        hasTitleCard: true,
        recordingSeconds: PREVIEW_TIMING.recordingSeconds,
        hasPartnerCard: false,
        hasUonCard: false,
        frameRate: PREVIEW_TIMING.frameRate,
      }),
    [],
  )
  const endingTimeline = useMemo(
    () =>
      buildTimeline({
        hasTitleCard: false,
        recordingSeconds: PREVIEW_TIMING.recordingSeconds,
        hasPartnerCard,
        hasUonCard: settings.hasUonCard,
        frameRate: PREVIEW_TIMING.frameRate,
      }),
    [hasPartnerCard, settings.hasUonCard],
  )
  const drawOpening = useMemo<DrawFrame | null>(() => {
    if (card === null || art === null) return null
    return (surface, width, height, timeSeconds) => {
      drawStandIn(surface, width, height, player.current)
      drawGraphics(
        surface,
        width,
        height,
        { card, projectLogoOnEnding: false, art, timeline: openingTimeline },
        timeSeconds,
      )
    }
  }, [card, art, openingTimeline])
  const firstEnding = endingTimeline.endingScenes[0]
  const drawEnding = useMemo<DrawFrame | null>(() => {
    if (art === null || endingTimeline.endingScenes.length === 0) return null
    return (surface, width, height, timeSeconds) => {
      drawStandIn(surface, width, height, player.current)
      drawGraphics(
        surface,
        width,
        height,
        {
          card: null,
          projectLogoOnEnding: settings.projectLogoOnEnding,
          art,
          timeline: endingTimeline,
        },
        timeSeconds,
      )
    }
  }, [art, endingTimeline, settings.projectLogoOnEnding])

  // The job, and why it cannot start yet.
  const working = job.state.status === 'working'
  let blocked: string | null = null
  if (!SUPPORTED)
    blocked = 'This browser cannot make videos. Open this page in Chrome or Edge on a computer.'
  else if (assetError !== null)
    blocked = `The tool’s own pictures and music did not load (${assetError}). Reload the page.`
  else if (assets === null) blocked = 'Loading the tool’s pictures and music.'
  else if (recording === null) blocked = 'Choose a recording in step 1.'
  else if (recordingError !== null) blocked = recordingError
  else if (facts === null) blocked = 'Reading the recording.'
  else if (trim === null) blocked = startProblem ?? endProblem ?? 'Set the start and end in step 2.'
  else if (cardProblem !== null) blocked = `Title card: ${describeProblem(cardProblem)}`
  else if (
    settings.hasTitleCard &&
    settings.illustrationId !== null &&
    illustrationPicture === null
  ) {
    blocked =
      illustrationProblem === null
        ? 'Loading the illustration.'
        : `The illustration did not load (${illustrationProblem}). Choose another illustration, or No illustration.`
  }

  // A mark of what a video is made from, so a video made before a change can say so.
  const choices =
    trim === null
      ? null
      : JSON.stringify({
          trim,
          card: settings.hasTitleCard
            ? [settings.title, settings.subtitle, settings.illustrationId, settings.openingMusic]
            : null,
          // With no ending card there is no closing music, whatever its box says.
          ending: [
            settings.projectLogoOnEnding,
            settings.partnerIds,
            settings.hasUonCard,
            hasEnding && settings.closingMusic,
          ],
        })

  const create = (): void => {
    if (
      blocked !== null ||
      assets === null ||
      recording === null ||
      trim === null ||
      art === null ||
      choices === null
    )
      return
    job.start({
      recording: recording.file,
      madeFrom: choices,
      fileName: settings.hasTitleCard
        ? outputFileName(settings.title, settings.subtitle)
        : outputFileName(recording.file.name.replace(/\.[^.]+$/, ''), 'finished'),
      spec: {
        hasTitleCard: settings.hasTitleCard,
        title: settings.title,
        subtitle: settings.subtitle,
        trimStartSeconds: trim.startSeconds,
        trimEndSeconds: trim.endSeconds,
        projectLogoOnEnding: settings.projectLogoOnEnding,
        hasUonCard: settings.hasUonCard,
      },
      art: { ...art, illustration: settings.hasTitleCard ? art.illustration : null },
      files: {
        fontLight: assets.fontLight,
        fontRegular: assets.fontRegular,
        openingMusic: settings.openingMusic ? assets.openingMusic : null,
        closingMusic: settings.closingMusic ? assets.closingMusic : null,
      },
    })
  }

  // A finished video is let go only once the user says so (UVT-13, WCAG 3.3.6): Create again and another recording
  // each ask first, saved or not, since the page cannot see whether the browser's download finished; pressing Save
  // changes only what the question says. Each question takes focus to its safe answer, Keep it.
  const [savedUrl, setSavedUrl] = useState<string | null>(null)
  const finishedUrl = job.state.status === 'done' ? job.state.url : null
  const [asked, setQuestion] = useState<DiscardQuestion | null>(null)
  const question = asked !== null && asked.url === finishedUrl ? asked : null
  const saved = finishedUrl !== null && savedUrl === finishedUrl
  useEffect(() => {
    if (question !== null) keepButton.current?.focus()
  }, [question])
  const keep = (): void => {
    const was = question
    // Focus goes back to where the question was raised from, drawn again before the key that answered is done.
    flushSync(() => setQuestion(null))
    ;(was?.kind === 'recording' ? uploader.current : createButton.current)?.focus()
  }
  const discard = (): void => {
    const was = question
    setQuestion(null)
    if (was?.kind === 'recording') chooseRecording(was.file)
    else create()
  }

  const percent = job.state.status === 'working' ? Math.floor(job.state.share * PERCENT) : 0
  let announcement = ''
  // With Announce progress off, the start is said once and nothing more until the outcome (WCAG 2.2.4).
  if (job.state.status === 'working')
    announcement = settings.announceProgress
      ? `Creating the video: ${Math.floor(percent / ANNOUNCE_STEP_PERCENT) * ANNOUNCE_STEP_PERCENT} percent.`
      : 'Creating the video.'
  else if (job.state.status === 'done')
    announcement = 'The video is ready. Play it or save it below.'
  else if (job.state.status === 'cancelled') announcement = 'Cancelled. No video was made.'
  else if (job.state.status === 'error')
    announcement = `The video could not be made. ${job.state.message}`

  const togglePartner = (id: PartnerId, chosen: boolean): void =>
    change({
      partnerIds: PARTNERS.filter((partner) =>
        partner.id === id ? chosen : settings.partnerIds.includes(partner.id),
      ).map((partner) => partner.id),
    })

  return (
    <>
      <SkipToContent className="on-brand-blue" href="#main">
        Skip to main content
      </SkipToContent>
      <header className="band band--header on-brand-blue">
        <div className="band-inner">
          {/* Drawn inline, as the lobby draws it, so its shapes are measured against the band (WCAG 1.4.11) and take
              the band's colour, forced colours included; as an image it could not be checked (UVT-13). */}
          <svg
            className="brand-logo"
            viewBox={UON_LOGO.viewBox}
            role="img"
            aria-label="University of Nottingham"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path fill="currentColor" fillRule="evenodd" d={UON_LOGO.path} />
          </svg>
        </div>
      </header>
      <main className="main" id="main" tabIndex={-1}>
        <Heading className="page-title">RE in Schools Video Tool</Heading>
        <div className="lede">
          <p>
            Finish an interview recording for Introducing Religion and Worldviews: trim it, open it
            with the project’s title card and close it with the partners’ logos.
          </p>
          <p>The video is made on this computer. Your recording is not uploaded anywhere.</p>
        </div>
        {PLACEHOLDER_MEDIA && (
          <InlineNotification
            kind="info"
            lowContrast
            hideCloseButton
            title="This copy uses placeholder pictures and music."
            subtitle="The project’s illustrations, the partners’ logos and the music are not kept in the public repository. Videos for the project are made on the project team’s copy, which has them."
          />
        )}
        {!SUPPORTED && (
          <InlineNotification
            kind="error"
            lowContrast
            hideCloseButton
            title="This browser cannot make videos."
            subtitle="Open this page in Chrome or Edge on a computer."
          />
        )}

        <section className="step" aria-labelledby="step-recording">
          <h2 id="step-recording">1. Choose your recording</h2>
          <p>Use the graded export with its finished sound, as an MP4 or MOV file.</p>
          <FileUploaderDropContainer
            accept={['video/mp4', 'video/quicktime', '.mp4', '.mov', '.m4v']}
            labelText={
              recording === null
                ? 'Drag a recording here, or click to choose one'
                : 'Drag another recording here, or click to choose one'
            }
            name="recording"
            disabled={working}
            // Carbon disables only the hidden file input: its drop zone's button, which stays focusable, says so too (UVT-13, WCAG 4.1.2).
            aria-disabled={working || undefined}
            innerRef={uploader}
            onAddFiles={(_event, { addedFiles }) => {
              const file = addedFiles[0]
              if (file === undefined) return
              if (finishedUrl !== null) setQuestion({ kind: 'recording', file, url: finishedUrl })
              else chooseRecording(file)
            }}
          />
          {question?.kind === 'recording' && (
            <Question
              keepButton={keepButton}
              onKeep={keep}
              onDiscard={discard}
              saved={saved}
              discardLabel="Discard it and use the new recording"
            >
              {`Choosing ${question.file.name} lets go of the video you made.`}
            </Question>
          )}
          {recording !== null && (
            <p className="facts">
              <strong>{recording.file.name}</strong>
              {' · '}
              {formatSize(recording.file.size)}
              {facts !== null &&
                ` · ${formatTime(facts.seconds)} long · ${facts.width} × ${facts.height}`}
            </p>
          )}
          {recordingError !== null && (
            <InlineNotification
              kind="error"
              lowContrast
              hideCloseButton
              title="This recording cannot be used."
              subtitle={recordingError}
            />
          )}
        </section>

        <section className="step" aria-labelledby="step-trim">
          <h2 id="step-trim">2. Keep the part you want</h2>
          {recording === null ? (
            <p>Choose a recording first.</p>
          ) : (
            <>
              <p>
                Play the recording, pause where the video should start or end, and press the button.
                Or type a time.
              </p>
              <Player
                key={recording.url}
                videoRef={player}
                noun="recording"
                src={recording.url}
                onLoadedMetadata={(event) => {
                  const loaded = event.currentTarget
                  if (!Number.isFinite(loaded.duration) || loaded.videoWidth === 0) {
                    setRecordingError(
                      'This file has no picture this browser can read. Export it as an H.264 MP4 and choose that.',
                    )
                    return
                  }
                  setFacts({
                    seconds: loaded.duration,
                    width: loaded.videoWidth,
                    height: loaded.videoHeight,
                  })
                  setEndField(exactField(loaded.duration))
                }}
                onError={() =>
                  setRecordingError(
                    'This browser cannot play this file. Export it as an H.264 MP4 and choose that.',
                  )
                }
              />
              <div className="trim-fields">
                <div className="trim-field">
                  <TextInput
                    id="trim-start"
                    labelText="Start"
                    helperText="Minutes and seconds, such as 0:05.5"
                    value={startField.text}
                    invalid={startProblem !== null}
                    invalidText={startProblem ?? ''}
                    aria-describedby={describedBy('trim-start', startProblem !== null)}
                    onChange={(event) => setStartField(typedField(event.target.value))}
                  />
                  <Button
                    kind="tertiary"
                    size="md"
                    onClick={() => setStartField(exactField(player.current?.currentTime ?? 0))}
                  >
                    Start at the player’s position
                  </Button>
                </div>
                <div className="trim-field">
                  <TextInput
                    id="trim-end"
                    labelText="End"
                    helperText="Minutes and seconds, such as 4:30"
                    value={endField.text}
                    invalid={endProblem !== null}
                    invalidText={endProblem ?? ''}
                    aria-describedby={describedBy('trim-end', endProblem !== null)}
                    onChange={(event) => setEndField(typedField(event.target.value))}
                  />
                  <Button
                    kind="tertiary"
                    size="md"
                    onClick={() => setEndField(exactField(player.current?.currentTime ?? 0))}
                  >
                    End at the player’s position
                  </Button>
                </div>
              </div>
              {trim !== null && facts !== null && (
                <p className="facts">
                  Keeping {formatTime(trim.endSeconds - trim.startSeconds)} of{' '}
                  {formatTime(facts.seconds)}.
                </p>
              )}
            </>
          )}
        </section>

        <section className="step" aria-labelledby="step-card">
          <h2 id="step-card">3. Title card</h2>
          <Checkbox
            id="has-title-card"
            labelText="Open the video with the title card"
            checked={settings.hasTitleCard}
            onChange={(_event, { checked }) => change({ hasTitleCard: checked })}
          />
          {settings.hasTitleCard && (
            <>
              <div className="card-fields">
                <TextInput
                  id="card-title"
                  labelText="Title"
                  helperText="The series, such as Studying Nonreligion"
                  value={settings.title}
                  invalid={titleInvalid}
                  invalidText={cardProblem === null ? '' : describeProblem(cardProblem)}
                  aria-describedby={describedBy('card-title', titleInvalid)}
                  onChange={(event) => change({ title: event.target.value })}
                />
                <TextArea
                  id="card-subtitle"
                  labelText="Subtitle"
                  helperText="Press Enter to start a new line. A longer subtitle moves the text up; the type never gets smaller."
                  rows={3}
                  value={settings.subtitle}
                  invalid={
                    cardProblem !== null &&
                    cardProblem.kind !== 'title-missing' &&
                    cardProblem.field === 'subtitle'
                  }
                  invalidText={cardProblem === null ? '' : describeProblem(cardProblem)}
                  onChange={(event) => change({ subtitle: event.target.value })}
                />
              </div>
              {/* Buttons, not radios (UVT-13): the owner's choice of 2026-12-08, as the lobby's language switch (UVT-11),
                  since the accessibility gate counts each radio as a Tab stop of its own. The chosen one is marked
                  aria-current, by its stripe and weight, and by the word Chosen under it. */}
              <fieldset className="picker">
                <legend>Illustration</legend>
                <div className="picker-grid">
                  {ILLUSTRATION_CHOICES.map((option) => {
                    const chosen = settings.illustrationId === option.id
                    return (
                      <div key={option.id ?? 'none'} className="picker-cell">
                        <button
                          type="button"
                          className="picker-option"
                          aria-current={chosen ? 'true' : undefined}
                          onClick={() => change({ illustrationId: option.id })}
                        >
                          {option.thumbPath === null ? (
                            <span className="picker-none" aria-hidden="true" />
                          ) : (
                            <img src={assetUrl(option.thumbPath)} alt="" loading="lazy" />
                          )}
                          <span>{option.label}</span>
                        </button>
                        {/* Under the tile, outside its button, so the button's name is its visible label (WCAG 2.5.3). */}
                        {chosen && (
                          <span className="picker-chosen" aria-hidden="true">
                            Chosen
                          </span>
                        )}
                      </div>
                    )
                  })}
                </div>
              </fieldset>
              <Checkbox
                id="opening-music"
                labelText="Play the music under the title card"
                checked={settings.openingMusic}
                onChange={(_event, { checked }) => change({ openingMusic: checked })}
              />
              <ScenePreview
                description={`Preview of the title card. Title: ${settings.title === '' ? 'none yet' : settings.title}. Subtitle: ${settings.subtitle === '' ? 'none' : settings.subtitle.replace(/\n/g, ', ')}.`}
                draw={drawOpening}
                restSeconds={
                  openingTimeline.recordingStartSeconds - PREVIEW_TIMING.restBeforeEndSeconds
                }
                playFromSeconds={0}
                playToSeconds={
                  openingTimeline.recordingStartSeconds +
                  openingTimeline.revealSeconds +
                  PREVIEW_TIMING.openingTailSeconds
                }
                playLabel="Play the opening"
              />
            </>
          )}
        </section>

        <section className="step" aria-labelledby="step-ending">
          <h2 id="step-ending">4. Ending</h2>
          <fieldset className="choices">
            <legend>Logos to close the video with</legend>
            <Checkbox
              id="ending-project"
              labelText="Introducing Religion and Worldviews, the project’s logo"
              checked={settings.projectLogoOnEnding}
              onChange={(_event, { checked }) => change({ projectLogoOnEnding: checked })}
            />
            {PARTNERS.map((partner) => (
              <Checkbox
                key={partner.id}
                id={`ending-${partner.id}`}
                labelText={partner.name}
                checked={settings.partnerIds.includes(partner.id)}
                onChange={(_event, { checked }) => togglePartner(partner.id, checked)}
              />
            ))}
            <Checkbox
              id="ending-uon"
              labelText="University of Nottingham, on its own card at the end"
              checked={settings.hasUonCard}
              onChange={(_event, { checked }) => change({ hasUonCard: checked })}
            />
          </fieldset>
          {hasEnding && (
            <Checkbox
              id="closing-music"
              labelText="Play the music under the ending"
              checked={settings.closingMusic}
              onChange={(_event, { checked }) => change({ closingMusic: checked })}
            />
          )}
          {firstEnding === undefined ? (
            <p>No logos are chosen, so the video ends with the recording.</p>
          ) : (
            <ScenePreview
              description={`Preview of the ending: ${[
                ...(settings.projectLogoOnEnding ? ['the project’s logo'] : []),
                ...PARTNERS.filter((partner) => settings.partnerIds.includes(partner.id)).map(
                  (partner) => partner.name,
                ),
                ...(settings.hasUonCard ? ['then the University of Nottingham’s card'] : []),
              ].join(', ')}.`}
              draw={drawEnding}
              restSeconds={firstEnding.endSeconds - PREVIEW_TIMING.restBeforeEndSeconds}
              playFromSeconds={Math.max(
                0,
                endingTimeline.recordingEndSeconds - PREVIEW_TIMING.endingLeadSeconds,
              )}
              playToSeconds={endingTimeline.totalSeconds}
              playLabel="Play the ending"
            />
          )}
        </section>

        <section className="step" aria-labelledby="step-create">
          <h2 id="step-create">5. Create the video</h2>
          <p className="visually-hidden" role="status">
            {announcement}
          </p>
          <Checkbox
            id="announce-progress"
            labelText="Announce progress"
            aria-describedby="announce-progress-help"
            checked={settings.announceProgress}
            onChange={(_event, { checked }) => change({ announceProgress: checked })}
          />
          {/* Carbon draws a checkbox's help without naming it as the box's description, so the page draws its own (WCAG 3.3.5). */}
          <div id="announce-progress-help" className="cds--form__helper-text">
            Tells a screen reader how far the video has got while it is made. The result is always
            announced.
          </div>
          {question?.kind === 'create' && (
            <Question
              keepButton={keepButton}
              onKeep={keep}
              onDiscard={discard}
              saved={saved}
              discardLabel="Discard it and create again"
            >
              Creating it again lets go of the video you made.
            </Question>
          )}
          {job.state.status !== 'working' && question?.kind !== 'create' && (
            <>
              <Button
                ref={createButton}
                kind="primary"
                disabled={blocked !== null}
                aria-describedby={blocked === null ? undefined : 'create-blocked'}
                onClick={() =>
                  finishedUrl !== null
                    ? setQuestion({ kind: 'create', url: finishedUrl })
                    : create()
                }
              >
                {job.state.status === 'done' ? 'Create it again' : 'Create the video'}
              </Button>
              {blocked !== null && (
                <p id="create-blocked" className="blocked">
                  {blocked}
                </p>
              )}
            </>
          )}
          {job.state.status === 'working' && (
            <div className="progress">
              <ProgressBar
                label="Creating the video"
                helperText={`${percent}% · keep this tab open and in front`}
                value={percent}
                max={PERCENT}
                status="active"
              />
              <Button kind="tertiary" size="md" onClick={job.cancel}>
                Cancel
              </Button>
            </div>
          )}
          {job.state.status === 'cancelled' && (
            <p className="facts">Cancelled. No video was made.</p>
          )}
          {job.state.status === 'error' && (
            <InlineNotification
              kind="error"
              lowContrast
              hideCloseButton
              title="The video could not be made."
              subtitle={job.state.message}
            />
          )}
          {job.state.status === 'done' && (
            <div className="result">
              <InlineNotification
                kind="success"
                lowContrast
                hideCloseButton
                title="The video is ready."
                subtitle={`${formatTime(job.state.seconds)} long, ${formatSize(job.state.bytes)}. Check it, then save it.`}
              />
              {choices !== job.state.madeFrom && (
                <InlineNotification
                  kind="warning"
                  lowContrast
                  hideCloseButton
                  title="This video was made before your latest changes."
                  subtitle="Create it again to include them."
                />
              )}
              {/* The tool adds no captions to the video: they are its maker's to add afterwards (UVT-13, 2026-12-23). */}
              <Player key={job.state.url} noun="video" src={job.state.url} />
              <a
                className="cds--btn cds--btn--primary save-link"
                href={job.state.url}
                download={job.state.fileName}
                onClick={() => setSavedUrl(job.state.status === 'done' ? job.state.url : null)}
              >
                Save the video
              </a>
              <p className="facts">Saved as {job.state.fileName}</p>
            </div>
          )}
        </section>
      </main>
      <footer className="band band--footer on-brand-blue">
        <div className="band-inner">
          <p className="version">{version}</p>
        </div>
      </footer>
    </>
  )
}

/** What the question before letting a video go shows, and its two answers. */
interface QuestionProps {
  /** Why the question is asked. */
  readonly children: string
  readonly discardLabel: string
  /** Whether Save was pressed for this video: the question then asks the user to check the file is there. */
  readonly saved: boolean
  readonly keepButton: RefObject<HTMLButtonElement | null>
  readonly onKeep: () => void
  readonly onDiscard: () => void
}

/** The question asked before a finished video is let go: Keep it, the safe answer first, or discard it (UVT-13). */
function Question({ children, discardLabel, saved, keepButton, onKeep, onDiscard }: QuestionProps) {
  return (
    <div
      className="question"
      role="group"
      aria-labelledby="question-title"
      aria-describedby="question-why"
    >
      <p id="question-title" className="question-title">
        Keep the video you made?
      </p>
      <p id="question-why">
        {children}{' '}
        {saved
          ? 'Check that the saved file is in your downloads before you let it go.'
          : 'It has not been saved. Save it first if you need it.'}
      </p>
      <div className="question-actions">
        <Button ref={keepButton} kind="primary" onClick={onKeep}>
          Keep it
        </Button>
        <Button kind="tertiary" onClick={onDiscard}>
          {discardLabel}
        </Button>
      </div>
    </div>
  )
}
