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
  readonly alternative: string
  readonly instead: string
}

/** The preview. */
export function GraphicPreview({ width, height, nativeWidth, drawing, alternative, instead }: GraphicPreviewProps) {
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const surface = canvas.current?.getContext('2d')
    if (surface === null || surface === undefined || drawing === null) return
    surface.clearRect(0, 0, width, height)
    drawGraphic(surface, drawing, width / nativeWidth)
  }, [drawing, width, height, nativeWidth])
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
