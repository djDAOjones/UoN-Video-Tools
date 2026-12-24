// The types of check-files.mjs (VNG-6), for the test that imports it; its JSDoc
// is the documentation.
import type { Page } from '@playwright/test'

import type { GraphicStyle } from '../src/core/graphic-style'

type Rgba = readonly [number, number, number, number]
export interface FrameReading {
  readonly ground: Rgba
  readonly aboveBar: number
  readonly bar: Rgba
  readonly words: number
}
export interface FileReading {
  readonly width: number
  readonly height: number
  readonly codec?: string | null
  readonly packets?: number
  readonly seconds?: number
  readonly frames: Readonly<Record<string, FrameReading>>
}
export function leastContrast(bar: Rgba): number
export function framesOf(timing: GraphicStyle['timing']): Record<string, number>
export function fileFaults(file: FileReading, want: { readonly width: number; readonly height: number; readonly isVideo: boolean }, style: Pick<GraphicStyle, 'colours' | 'timing'>): string[]
export function graphicProblems(fresh: () => Promise<{ page: Page; done: () => Promise<void> }>): Promise<string[]>
