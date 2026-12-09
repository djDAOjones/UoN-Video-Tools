/**
 * A preview of part of the video (UVT-12): a canvas showing a card at rest,
 * and a button that plays its moves. It draws with the same code as the
 * finished video.
 */
import { Button } from '@carbon/react'
import { useEffect, useRef, useState } from 'react'

import { PREVIEW } from '../config/card'
import type { Surface } from '../render/surface'

/** Draws the video's frame at a time onto a surface of the given size. */
export type DrawFrame = (surface: Surface, width: number, height: number, timeSeconds: number) => void

/** A preview's content. */
export interface ScenePreviewProps {
  /** What the canvas shows, in words, shown under it and read in its place. */
  readonly description: string
  /** The frame at a time, or null while there is nothing to draw. */
  readonly draw: DrawFrame | null
  /** The time shown while nothing is playing. */
  readonly restSeconds: number
  /** The stretch the button plays. */
  readonly playFromSeconds: number
  readonly playToSeconds: number
  /** The button's words. */
  readonly playLabel: string
}

const MILLISECONDS_IN_SECOND = 1000

/** The preview canvas and its play button. */
export function ScenePreview({ description, draw, restSeconds, playFromSeconds, playToSeconds, playLabel }: ScenePreviewProps) {
  const canvas = useRef<HTMLCanvasElement | null>(null)
  const [playing, setPlaying] = useState(false)

  useEffect(() => {
    const surface = canvas.current?.getContext('2d') ?? null
    if (surface === null || draw === null) return
    const paint = (timeSeconds: number): void => draw(surface, PREVIEW.widthPx, PREVIEW.heightPx, timeSeconds)
    if (!playing) {
      paint(restSeconds)
      return
    }
    let request = 0
    const startedAt = performance.now()
    const step = (now: number): void => {
      const timeSeconds = playFromSeconds + (now - startedAt) / MILLISECONDS_IN_SECOND
      if (timeSeconds >= playToSeconds) {
        setPlaying(false)
        return
      }
      paint(timeSeconds)
      request = requestAnimationFrame(step)
    }
    request = requestAnimationFrame(step)
    return () => cancelAnimationFrame(request)
  }, [draw, playing, restSeconds, playFromSeconds, playToSeconds])

  return (
    <div className="preview">
      {/* The picture is the description's to say, in words everyone sees (UVT-13): the canvas, a picture of the user's
          own card in the project's colours, is hidden from assistive technology, which reads the line under it. */}
      <div className="preview-frame">
        <canvas ref={canvas} className="preview-canvas" width={PREVIEW.widthPx} height={PREVIEW.heightPx} aria-hidden="true" />
      </div>
      <p className="preview-description">{description}</p>
      <Button kind="tertiary" size="md" disabled={draw === null} onClick={() => setPlaying((now) => !now)}>
        {playing ? 'Stop' : playLabel}
      </Button>
    </div>
  )
}
