/**
 * VH-129: the student edition's refusal of an official closing in
 * `runPipeline` itself, for a caller that is not the worker (the acceptance
 * harness calls it directly). The real pipeline, built as the student
 * edition: refused before the source is read, and its working store disposed
 * through the pipeline's own failure path. Only the edition is stood in.
 */

import { afterEach, describe, expect, it, vi } from 'vitest'

import type { BrandingChoice } from '../config/branding'
import type { PipelineOptions } from './pipeline'

const edition = vi.hoisted((): { value: 'staff' | 'student' } => ({ value: 'student' }))
vi.mock('../config/edition', () => ({
  get EDITION() {
    return edition.value
  },
}))

const official: BrandingChoice = {
  opening: false,
  closing: true,
  mode: 'hard-cut',
  style: 'fade',
  colour: 'blue',
}

/** A source with no tracks, a working store, and the closing given; nothing else is reached. */
function options(branding: BrandingChoice) {
  const input = {
    getPrimaryVideoTrack: vi.fn(() => Promise.resolve(null)),
    getPrimaryAudioTrack: vi.fn(() => Promise.resolve(null)),
  }
  const workspace = { dispose: vi.fn(() => Promise.resolve()) }
  return {
    input,
    workspace,
    pipeline: {
      input,
      workspace,
      branding,
      brandingBaseUrl: 'http://localhost/branding/',
    } as unknown as PipelineOptions,
  }
}

describe('runPipeline in the student edition (VH-129)', () => {
  afterEach(() => {
    edition.value = 'student'
  })

  it('refuses an official closing before the source is read, its working store disposed', async () => {
    const { runPipeline } = await import('./pipeline')
    const { input, workspace, pipeline } = options(official)
    await expect(runPipeline(pipeline)).rejects.toThrow(
      'The student edition makes no official closing',
    )
    expect(input.getPrimaryVideoTrack).not.toHaveBeenCalled()
    expect(workspace.dispose).toHaveBeenCalledTimes(1)
  })

  it.each([null, ''])(
    'refuses a closing whose words are malformed (%j) with its own code, before the source is read',
    async (words) => {
      const { runPipeline } = await import('./pipeline')
      const malformed = { ...official, internal: words } as unknown as BrandingChoice
      const { input, workspace, pipeline } = options(malformed)
      await expect(runPipeline(pipeline)).rejects.toMatchObject({
        code: 'official-closing-refused',
      })
      expect(input.getPrimaryVideoTrack).not.toHaveBeenCalled()
      expect(workspace.dispose).toHaveBeenCalledTimes(1)
    },
  )

  it.each([
    ['no closing', 'student', { opening: false, closing: false }],
    ['Internal use only', 'student', { ...official, internal: 'en-GB' }],
    ['the official closing in the staff edition', 'staff', official],
  ] as const)('reads the source for %s', async (_name, built, branding) => {
    edition.value = built
    const { runPipeline } = await import('./pipeline')
    const { input, workspace, pipeline } = options(branding)
    // Past the refusal, to the source, which here has no video track.
    await expect(runPipeline(pipeline)).rejects.toThrow('The source has no video track')
    expect(input.getPrimaryVideoTrack).toHaveBeenCalledTimes(1)
    expect(workspace.dispose).toHaveBeenCalledTimes(1)
  })
})
