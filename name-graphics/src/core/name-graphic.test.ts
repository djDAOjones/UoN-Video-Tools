/**
 * VNG-5: the form's data and rules. A name may stand alone, empty rows close
 * up, white space is tidied and the spelling kept, and what the diagnostics
 * hold of a form carries nothing typed (wish VNG-1.1).
 */

import { describe, expect, it } from 'vitest'

import { buildDiagnosticsBundle, setDiagnosticsContext } from '../../../shared/core/diagnostics'
import { drawnRows, formFacts, tidy, type GraphicForm } from './name-graphic'

const FORM: GraphicForm = {
  name: 'Zebedee Quux',
  lines: ['', 'Xylophonist', ''],
  styleId: 'darkBar',
  size: 'uhd',
  output: 'video',
}

describe('tidied text', () => {
  it('counts every run of white space as one space and trims the ends', () => {
    expect(tidy('  Jo \t  Bell ')).toBe('Jo Bell')
  })

  it('counts a pasted line break as a space, of each kind', () => {
    for (const lineBreak of ['\n', '\r\n', '\r', '\u0085', '\u2028', '\u2029', '\v', '\f'])
      expect(tidy(`Jo Bell${lineBreak}Lecturer`)).toBe('Jo Bell Lecturer')
  })

  it('keeps the spelling: case, accents as typed, joiners and punctuation', () => {
    for (const text of ['Iș McÅ', 'e\u0301', 'क्\u200dष', '👩\u200d🔬', '李明', 'نورة', 'O’Neill-Smith', '\u06dd'])
      expect(tidy(text)).toBe(text)
  })

  it('is empty where there is nothing to see', () => {
    for (const text of ['', '   ', '\n', '\u00a0', '\u200b', '\u200f\u2060', '\u3000', '\ufe0f', '\u034f', '\u3164', '\ufeff', '\ufff9'])
      expect(tidy(text)).toBe('')
  })
})

describe('the rows drawn', () => {
  it('are the name alone where no line is typed', () => {
    expect(drawnRows({ name: 'Jo Bell', lines: ['', ' ', ''] })).toEqual([{ row: 'name', text: 'Jo Bell' }])
  })

  it('close up over empty rows, in order, each knowing its row of the form', () => {
    expect(drawnRows({ name: ' Jo  Bell', lines: ['', 'Lecturer', 'School of Art'] })).toEqual([
      { row: 'name', text: 'Jo Bell' },
      { row: 1, text: 'Lecturer' },
      { row: 2, text: 'School of Art' },
    ])
  })

  it('hold no name where none is typed, and nothing at all for an empty form', () => {
    expect(drawnRows({ name: ' ', lines: ['Lecturer', '', ''] })).toEqual([{ row: 0, text: 'Lecturer' }])
    expect(drawnRows({ name: '', lines: ['', '', ''] })).toEqual([])
  })
})

describe('what the diagnostics hold of a form', () => {
  it('is whether it is named, how many lines, and the choices', () => {
    expect(formFacts(FORM)).toEqual({ named: true, lineCount: 1, styleId: 'darkBar', size: 'uhd', output: 'video' })
    expect(formFacts({ ...FORM, name: '' })).toMatchObject({ named: false, lineCount: 1 })
  })

  it('carries nothing typed into the bundle', () => {
    setDiagnosticsContext({ job: formFacts(FORM) })
    const bundle = JSON.stringify(buildDiagnosticsBundle())
    expect(bundle).toContain('"lineCount":1')
    for (const word of ['Zebedee', 'Quux', 'Xylophonist']) expect(bundle).not.toContain(word)
  })
})
