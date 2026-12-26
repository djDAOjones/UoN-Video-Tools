// The types of check-files.mjs (VNG-6), for the test that imports it; its JSDoc
// is the documentation.
import type { Page } from '@playwright/test'

import type { FrameRect, GraphicStyle } from '../../shared/brand/graphic-style'

type Rgba = readonly [number, number, number, number]
export interface LogoReading extends FrameRect {
  readonly white: Rgba
  readonly behind: Rgba
  readonly whiteApart: number
  readonly behindApart: number
  readonly besideApart: number
  readonly mixApart: number
  readonly least: number
}
export interface FrameReading {
  readonly about: number
  readonly most: number
  readonly faint: number
  readonly stray: number
  readonly bar: Rgba
  readonly barApart: number
  readonly barColours: readonly (readonly [Rgba, number])[]
  readonly barLeast: number
  readonly word: Rgba
  readonly rowWords: readonly Rgba[]
  readonly rowColours: readonly (readonly (readonly [Rgba, number])[])[]
  readonly words: number
  readonly apart: number
  readonly mixApart: number
  readonly ink: readonly [number, number] | null
  readonly logo?: LogoReading
}
export interface FileReading {
  readonly width: number
  readonly height: number
  readonly container?: string
  readonly codec?: string | null
  readonly packets?: number
  readonly seconds?: number
  readonly baselinesPx?: readonly number[]
  readonly frames: Readonly<Record<string, FrameReading>>
}
export interface ReadingPlaces {
  readonly bar: FrameRect
  readonly scale: number
  readonly about: number
  readonly endTolerance: number
  readonly middleTolerance: number
  readonly mixTolerance: number
  readonly mixedPx: number
  readonly light?: { readonly shares: readonly [number, number, number]; readonly reachPx: number; readonly tintTolerance: number }
  readonly logo?: { readonly box: FrameRect; readonly cover: ArrayLike<number>; readonly below: number }
}
export function readFrame(pixels: ArrayLike<number>, width: number, rows: readonly ArrayLike<number>[], places: ReadingPlaces): FrameReading
export function toleranceOf(isVideo: boolean): { readonly endTolerance: number; readonly middleTolerance: number; readonly mixTolerance: number; readonly mixedPx: number }
export function leastContrast(bar: Rgba, word: Rgba): number
export function fileFaults(file: FileReading, want: { readonly width: number; readonly height: number; readonly isVideo: boolean }, style: Pick<GraphicStyle, 'id' | 'colours' | 'timing' | 'logo' | 'inkLeftPx' | 'inkRightPx'>): string[]
export function placeRows(inks: readonly { readonly abovePx: number; readonly belowPx: number }[], style: { readonly baselinesPx: readonly (readonly number[])[]; readonly clearInkPx: number; readonly barHeightPx: number }): number[]
export function withoutLatin(fontFamily: string): string
export function graphicProblems(fresh: () => Promise<{ page: Page; done: () => Promise<void> }>, pack: string, brands?: URL): Promise<string[]>
