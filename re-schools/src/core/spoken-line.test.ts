import { describe, expect, it } from 'vitest'

import { nextSpokenLine, SILENT } from './spoken-line'

const REFUSED = 'This recording cannot be used.'
const READY = 'The video is ready.'
const OUTDATED = 'This video was made before your latest changes.'

/** What the line says after each step: a refused recording's words, the job's, and the warning's. */
const said = (...steps: readonly (readonly [string, string, string])[]): string[] => {
  let line = SILENT
  return steps.map((step) => (line = nextSpokenLine(line, step)).says)
}

describe('the spoken line', () => {
  it('says a finished video, then the warning alone once something is changed', () => {
    expect(said(['', READY, ''], ['', READY, OUTDATED])).toEqual([READY, OUTDATED])
  })

  it('says both when the video finishes already older than a change', () => {
    expect(said(['', '90 percent.', ''], ['', READY, OUTDATED])).toEqual([
      '90 percent.',
      `${READY} ${OUTDATED}`,
    ])
  })

  it('says nothing again when a change is undone, and warns again at the next', () => {
    expect(
      said(['', READY, ''], ['', READY, OUTDATED], ['', READY, ''], ['', READY, OUTDATED]),
    ).toEqual([READY, OUTDATED, '', OUTDATED])
  })

  it('does not join a refused recording to words already said, or repeat it with the progress', () => {
    expect(said(['', READY, ''], [REFUSED, READY, ''])).toEqual([READY, REFUSED])
    expect(
      said(['', '10 percent.', ''], [REFUSED, '10 percent.', ''], [REFUSED, '20 percent.', '']),
    ).toEqual(['10 percent.', REFUSED, '20 percent.'])
  })

  it('keeps its words when a source it does not speak for falls silent', () => {
    expect(said([REFUSED, '', ''], [REFUSED, '10 percent.', ''], ['', '10 percent.', ''])).toEqual([
      REFUSED,
      '10 percent.',
      '10 percent.',
    ])
  })

  it('says a problem met while typing once, with a warning that comes with it, and nothing once it is put right', () => {
    const PROBLEM = 'The subtitle needs 5 lines and the card has room for 4 lines.'
    let line = nextSpokenLine(SILENT, ['', READY, '', ''])
    const heard = [
      ['', READY, OUTDATED, PROBLEM],
      ['', READY, OUTDATED, PROBLEM],
      ['', READY, OUTDATED, ''],
    ].map((step) => (line = nextSpokenLine(line, step)).says)
    expect(heard).toEqual([`${OUTDATED} ${PROBLEM}`, `${OUTDATED} ${PROBLEM}`, ''])
  })

  it('is the same line where nothing has changed', () => {
    const line = nextSpokenLine(SILENT, ['', READY, ''])
    expect(nextSpokenLine(line, ['', READY, ''])).toBe(line)
    expect(nextSpokenLine(SILENT, ['', '', ''])).toBe(SILENT)
  })
})
