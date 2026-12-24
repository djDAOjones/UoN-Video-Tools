/**
 * The graphic as it will be saved (VNG-6), held whole: the drawing the files
 * are made from, on a pattern of squares where they are clear. Before there
 * is a graphic to show, the same space says what will show it, so nothing on
 * the page moves when it comes.
 */

import { useEffect, useRef } from 'react'

import { drawGraphic } from '../adapters/draw-graphic'
import type { GraphicDrawing } from '../core/graphic-drawing'

/** What the preview shows: the graphic, its size in pixels and its words for who cannot see it, or the words in its place. */
export interface GraphicPreviewProps {
  readonly width: number
  readonly height: number
  /** The width of the frame the drawing's lengths are in. */
  readonly nativeWidth: number
  readonly drawing: GraphicDrawing | null
  /** The pack's logo file, loaded or on its way, for a drawing that has its square. */
  readonly logoPicture?: Promise<HTMLImageElement>
  readonly alternative: string
  readonly instead: string
}

/** The preview. */
export function GraphicPreview({ width, height, nativeWidth, drawing, logoPicture, alternative, instead }: GraphicPreviewProps) {
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const surface = canvas.current?.getContext('2d')
    if (surface === null || surface === undefined || drawing === null) return
    // Cleared at once, so a graphic that waits for its logo never leaves the one before it on show under its own words.
    surface.clearRect(0, 0, width, height)
    const draw = (picture?: HTMLImageElement): void => {
      drawGraphic(surface, drawing, width / nativeWidth, picture)
    }
    if (drawing.logo === undefined) {
      draw()
      return
    }
    // Drawn once the logo is there, and only if the graphic is still this one. A logo that does not load is the form's
    // to say, in this one's place.
    let isShown = true
    logoPicture?.then(
      (picture) => {
        if (isShown) draw(picture)
      },
      () => undefined,
    )
    return () => {
      isShown = false
    }
  }, [drawing, logoPicture, width, height, nativeWidth])
  if (drawing === null)
    return (
      <div className="preview-frame">
        <p>{instead}</p>
      </div>
    )
  return (
    <>
      <div className="preview-frame preview-frame--clear">
        <canvas ref={canvas} width={width} height={height} aria-hidden="true" />
      </div>
      {/* The picture in words, read in its place: a canvas has none of its own (as RE in Schools, UVT-13). */}
      <p className="visually-hidden">{alternative}</p>
    </>
  )
}
