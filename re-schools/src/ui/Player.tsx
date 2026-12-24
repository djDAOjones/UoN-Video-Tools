/**
 * A video player with the page's own controls (UVT-13): a Play or Pause button, a position slider the arrow keys move,
 * and the time in words. The browser's own controls are not shown: each of their parts takes a Tab of its own inside
 * the one video element, which the accessibility gate reads as focus held in place (WCAG 2.1.2), so the owner chose
 * Carbon's controls instead on 2026-12-08. Volume and full screen are not offered.
 */
import { Button, Slider } from '@carbon/react'
import { useRef, useState, type ReactEventHandler, type RefObject } from 'react'

import { formatTime } from '../core/text'

/** A player's content and what the page needs from its video. */
export interface PlayerProps {
  /** The video's address. */
  readonly src: string
  /** What the video is, after "the", as in "Play the recording". */
  readonly noun: string
  /** The video element, for a page that reads its position. */
  readonly videoRef?: RefObject<HTMLVideoElement | null>
  /** Called once the video's length and frame are known. */
  readonly onLoadedMetadata?: ReactEventHandler<HTMLVideoElement>
  /** Called when the browser cannot play the video. */
  readonly onError?: ReactEventHandler<HTMLVideoElement>
}

/**
 * The slider's tick: a tenth of a second, as the trim's times are typed. The slider counts whole ticks, its last the
 * video's exact length, since Carbon snaps a fractional step against a length that is no multiple of it and an arrow
 * press can then land where it began.
 */
const TICK_SECONDS = 0.1

/**
 * A video with a Play or Pause button, a position slider and its time.
 * A new address is a new player: the page keys each by its address, so nothing of an earlier video is kept.
 * @param props The video and its noun.
 * @returns The player.
 */
export function Player({ src, noun, videoRef, onLoadedMetadata, onError }: PlayerProps) {
  const [playing, setPlaying] = useState(false)
  const [seconds, setSeconds] = useState(0)
  const [length, setLength] = useState(0)
  const [failed, setFailed] = useState(false)
  const own = useRef<HTMLVideoElement | null>(null)
  const attach = (element: HTMLVideoElement | null) => {
    own.current = element
    if (videoRef !== undefined) videoRef.current = element
  }
  const toggle = () => {
    const video = own.current
    if (video === null) return
    if (video.paused) video.play().catch(() => setPlaying(false))
    else video.pause()
  }
  const ready = length > 0 && !failed
  const ticks = Math.max(1, Math.round(length / TICK_SECONDS))
  // The last tick is the end alone: a position short of it, rounded up, would leave ArrowRight nowhere to go.
  const tick = seconds >= length ? ticks : Math.min(Math.round(seconds / TICK_SECONDS), ticks - 1)
  const toSeconds = (at: number): number => (at >= ticks ? length : at * TICK_SECONDS)
  return (
    <div className="player-block">
      {/* No captions: a finished video's are its maker's to add afterwards, no part of this tool (UVT-13, 2026-12-23). */}
      {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
      <video
        ref={attach}
        className="player"
        src={src}
        preload="metadata"
        playsInline
        onLoadedMetadata={(event) => {
          const duration = event.currentTarget.duration
          setLength(Number.isFinite(duration) ? duration : 0)
          setSeconds(event.currentTarget.currentTime)
          onLoadedMetadata?.(event)
        }}
        onTimeUpdate={(event) => setSeconds(event.currentTarget.currentTime)}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
        onError={(event) => {
          setFailed(true)
          setPlaying(false)
          onError?.(event)
        }}
      />
      <div className="player-controls">
        <Button kind="tertiary" size="md" disabled={!ready} onClick={toggle}>
          {playing ? `Pause the ${noun}` : `Play the ${noun}`}
        </Button>
        {/* The slider is drawn once the video's length is known: before, it would have no range to move in. */}
        {ready && (
          <Slider
            className="player-position"
            labelText={`Position in the ${noun}`}
            hideTextInput
            min={0}
            max={ticks}
            step={1}
            value={tick}
            formatLabel={(value) => formatTime(toSeconds(value))}
            // Carbon reports every change of its value, the one this render gave it included, from an effect run after
            // the render: that value is no move of the user's, and seeking to it would pull a playing video back.
            onChange={({ value }) => {
              const video = own.current
              if (video === null || value === tick) return
              video.currentTime = toSeconds(value)
              setSeconds(toSeconds(value))
            }}
          />
        )}
        <p className="player-time">
          {failed
            ? `This ${noun} cannot be played here.`
            : ready
              ? `${formatTime(seconds)} of ${formatTime(length)}`
              : `Loading the ${noun}.`}
        </p>
      </div>
    </div>
  )
}
