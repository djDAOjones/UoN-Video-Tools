/**
 * The form (VNG-5): the name and up to three lines beneath it, the style, and
 * what is saved and at what size, in three numbered steps. What is typed is
 * held here, in the page, and nowhere else: not stored, not logged; the
 * diagnostics take `formFacts` alone.
 *
 * What does not fit is the core's to say (`fitForm`), over ink measured in the
 * face the export draws. A row's problem shows once the row has been left,
 * then follows the typing. It is said when a row is left (`problemNews`),
 * since by then focus has moved on and the words beside the field are behind
 * the reader; the line falls silent at the next typing or change of language.
 */

import { useEffect, useMemo, useState } from 'react'

import { setDiagnosticsContext } from '../../../shared/core/diagnostics'
import { rulerOn } from '../adapters/ink'
import { OUTPUT_SIZES } from '../config/output'
import { STYLES } from '../config/styles'
import { formFacts, tidy, type GraphicForm, type RowId, type TypedLines } from '../core/name-graphic'
import { problemNews } from '../core/problem-news'
import { fitForm, type FitProblem, type TextRuler } from '../core/text-fit'
import { t } from '../i18n'
import { Choice } from './choice'
import { StatusLine } from './status-line'
import { Step } from './step'
import { TextField } from './text-field'
import { useLanguage } from './use-language'

/** The form as the page opens: nothing typed, the first style, native 4K, the video (the brief's Output line). */
const OPENING: GraphicForm = {
  name: '',
  lines: ['', '', ''],
  styleId: STYLES[0].id,
  size: 'uhd',
  output: 'video',
}

/** The lines' rows, in order. */
const LINE_ROWS = [0, 1, 2] as const

/** A row's id on the page. */
const fieldId = (row: RowId): string => (row === 'name' ? 'graphic-name' : `graphic-line-${row + 1}`)

/** The id of the help the three lines share. */
const LINES_HELP = 'graphic-lines-help'

/** Words kept in their own direction inside a sentence of another: Unicode's first-strong isolate about them. */
const isolated = (words: string): string => `\u2068${words}\u2069`

/** A frame size in words: 3840 × 2160. */
const pixels = ({ width, height }: { readonly width: number; readonly height: number }): string => `${width} × ${height}`

/** The page's ruler: one canvas, never drawn on nor put on the page. */
function pageRuler(): TextRuler {
  const surface = document.createElement('canvas').getContext('2d')
  if (surface === null) throw new Error('This browser gives no canvas to measure text on')
  return rulerOn(surface)
}

/** The form, in the language shown. */
export function GraphicForm() {
  const shown = useLanguage()
  const words = t().form
  const [form, setForm] = useState(OPENING)
  const [ruler] = useState(pageRuler)
  /** The rows left since the page opened, whose problems show; the name's only once something was typed in it. */
  const [left, setLeft] = useState<ReadonlySet<RowId>>(new Set())
  const [nameTyped, setNameTyped] = useState(false)
  /** What the status line says, the language it says it in, the problems said and still standing, and the rows typed in since they were left. */
  const [said, setSaid] = useState('')
  const [saidIn, setSaidIn] = useState(shown)
  const [told, setTold] = useState<ReadonlySet<string>>(new Set())
  const [retyped, setRetyped] = useState<ReadonlySet<RowId>>(new Set())
  if (saidIn !== shown) {
    setSaidIn(shown)
    setSaid('')
  }

  useEffect(() => setDiagnosticsContext({ job: formFacts(form) }), [form])

  const style = STYLES.find(({ id }) => id === form.styleId) ?? STYLES[0]
  const { name, lines } = form
  const problems = useMemo(() => {
    const fit = fitForm({ name, lines }, style, ruler)
    return fit.fits ? [] : fit.problems
  }, [name, lines, style, ruler])

  /** The problems to show once `rows` have been left: the first at each. */
  const shownAfter = (rows: ReadonlySet<RowId>): FitProblem[] =>
    (['name', ...LINE_ROWS] as const).flatMap((row) => {
      const first = problems.find((problem) => problem.row === row && (problem.kind !== 'no-name' || nameTyped))
      return first !== undefined && rows.has(row) ? [first] : []
    })

  /** A problem in words, with what to do about it. */
  const inWords = (problem: FitProblem): string => {
    switch (problem.kind) {
      case 'no-name':
        return words.problems.noName
      case 'too-tall':
        return problem.canGo ? words.problems.tooTallLine : words.problems.tooTall
      case 'no-letters':
        return words.problems.noLetters({ letters: isolated(problem.letters) })
      case 'too-long': {
        const over = isolated(problem.over)
        return lines.some((line) => tidy(line) === '') ? words.problems.tooLongMove({ over }) : words.problems.tooLong({ over })
      }
    }
  }

  const labelOf = (row: RowId): string => (row === 'name' ? words.name.label : words.lines.label({ number: row + 1 }))

  const type = (row: RowId, typed: string): void => {
    setSaid('')
    setRetyped((rows) => new Set(rows).add(row))
    if (row === 'name') {
      setNameTyped(true)
      setForm((now) => ({ ...now, name: typed }))
      return
    }
    const [first, second, third] = lines.map((line, index) => (index === row ? typed : line))
    const changed: TypedLines = [first ?? '', second ?? '', third ?? '']
    setForm((now) => ({ ...now, lines: changed }))
  }

  const leave = (row: RowId): void => {
    const rows = new Set(left).add(row)
    setLeft(rows)
    const news = problemNews(shownAfter(rows), told, row, retyped.has(row))
    setTold(news.told)
    setRetyped((others) => new Set([...others].filter((other) => other !== row)))
    setSaid(news.fresh.map((problem) => words.problems.said({ field: labelOf(problem.row), problem: inWords(problem) })).join(' '))
  }

  /** A row's field: the name by itself, the lines described by their group's help. */
  const field = (row: RowId, value: string) => {
    const problem = shownAfter(left).find((one) => one.row === row)
    const shared = {
      id: fieldId(row),
      label: labelOf(row),
      value,
      onType: (typed: string) => type(row, typed),
      onLeave: () => leave(row),
      ...(problem !== undefined && { problem: inWords(problem) }),
    }
    return row === 'name' ? (
      <TextField {...shared} help={words.name.help} autoComplete="name" />
    ) : (
      <TextField key={row} {...shared} describedBy={LINES_HELP} />
    )
  }

  return (
    <>
      <Step number={1} id="step-words" title={words.steps.words}>
        {field('name', name)}
        <fieldset className="field-group" aria-describedby={LINES_HELP}>
          <legend>{words.lines.legend}</legend>
          <p className="help" id={LINES_HELP}>
            {words.lines.help}
          </p>
          {LINE_ROWS.map((row) => field(row, lines[row]))}
        </fieldset>
        <StatusLine className="visually-hidden" says={saidIn === shown ? said : ''} />
      </Step>
      <Step number={2} id="step-style" title={words.steps.style}>
        {/* One style is said, not offered: a choice of one is no choice. VNG-7's second brings `Choice` here. */}
        <p>{words.style.only({ style: words.styles.darkBar })}</p>
      </Step>
      <Step number={3} id="step-output" title={words.steps.output}>
        <Choice
          className="choice-output"
          label={words.output.label}
          help={words.output.help}
          options={[
            { id: 'video', name: words.output.video },
            { id: 'still', name: words.output.still },
          ]}
          chosen={form.output}
          onChoose={(output) => setForm((now) => ({ ...now, output }))}
        />
        <Choice
          className="choice-size"
          label={words.size.label}
          help={words.size.help({ uhd: pixels(OUTPUT_SIZES.uhd), hd: pixels(OUTPUT_SIZES.hd) })}
          options={[
            { id: 'uhd', name: words.size.uhd },
            { id: 'hd', name: words.size.hd },
          ]}
          chosen={form.size}
          onChoose={(size) => setForm((now) => ({ ...now, size }))}
        />
      </Step>
    </>
  )
}
