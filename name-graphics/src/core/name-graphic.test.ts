/**
 * VNG-5: the form's data and rules. A name may stand alone, empty rows close
 * up, white space is tidied and the spelling kept, and what the diagnostics
 * hold of a form carries nothing typed (wish VNG-1.1).
 */

import { describe, expect, it } from 'vitest'

import { buildDiagnosticsBundle, setDiagnosticsContext } from '../../../shared/core/diagnostics'
import { drawnRows, formFacts, isSameGraphic, tidy, type GraphicForm } from './name-graphic'

const FORM: GraphicForm = {
  name: 'Zebedee Quux',
  lines: ['', 'Xylophonist', ''],
  styleId: 'darkBar',
  size: 'uhd',
  output: 'video',
}

describe('the same graphic', () => {
  it('is one drawn alike: white space not drawn, and an empty line moved, change nothing', () => {
    expect(isSameGraphic(FORM, { ...FORM, name: ' Zebedee  Quux ' })).toBe(true)
    expect(isSameGraphic(FORM, { ...FORM, lines: ['Xylophonist', '', ' '] })).toBe(true)
  })

  it('is another at any change that would show in the file', () => {
    const others: Partial<GraphicForm>[] = [{ name: 'Zebedee quux' }, { lines: ['', 'Xylophonist', 'Leeds'] }, { styleId: 'other' }, { size: 'hd' }, { output: 'still' }]
    for (const change of others) expect(isSameGraphic(FORM, { ...FORM, ...change }), JSON.stringify(change)).toBe(false)
  })

  it('never takes words moved between rows for the same', () => {
    expect(isSameGraphic({ ...FORM, name: 'Jo', lines: ['Bell', '', ''] }, { ...FORM, name: 'Jo Bell', lines: ['', '', ''] })).toBe(false)
  })
})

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
    for (const text of ['', '   ', '\n', '\u00a0', '\u200b', '\u200f\u2060', '\u3000', '\ufe0f', '\u034f', '\u3164', '\ufeff', '\ufff9', '\u2800'])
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
