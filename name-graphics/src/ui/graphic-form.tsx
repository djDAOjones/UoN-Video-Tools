/**
 * The form (VNG-5): the name and up to three lines beneath it, the style, and
 * what is saved and at what size, in three numbered steps; the graphic shown
 * in the second, made and saved in the third (VNG-6). What is typed is held
 * here, in the page, and nowhere else: not stored, not logged; the
 * diagnostics take `formFacts` alone.
 *
 * What does not fit is the core's to say (`fitForm`), over ink measured in the
 * face the export draws. A row's problem shows once the row has been left,
 * then follows the typing. It is said when a row is left (`problemNews`),
 * since by then focus has moved on and the words beside the field are behind
 * the reader; the line falls silent at the next typing or change of language.
 *
 * The words are fitted to the style chosen (VNG-7), so another style can bring
 * a problem or put one right; the press that chose it says what is new. A
 * style that draws its pack's logo makes nothing until that has loaded, and
 * nothing at all where it does not.
 */

import { useEffect, useMemo, useRef, useState } from 'react'

import { setDiagnosticsContext } from '../../../shared/core/diagnostics'
import { rulerOn } from '../adapters/ink'
import { FRAME_RATE, OUTPUT_SIZES } from '../config/output'
import { STYLES } from '../config/styles'
import { fileNameOf } from '../core/encode-job'
import { drawingOf, frameCount } from '../core/graphic-drawing'
import { drawnRows, formFacts, isSameGraphic, tidy, type GraphicForm, type RowId, type TypedLines } from '../core/name-graphic'
import type { GraphicStyle } from '../../../shared/brand/graphic-style'
import { problemNews } from '../core/problem-news'
import { fitForm, type FitProblem, type TextRuler } from '../core/text-fit'
import { t } from '../i18n'
import { brandLogoAddress } from './brand'
import { Choice } from './choice'
import { GraphicPreview } from './graphic-preview'
import { MakeGraphic } from './make-graphic'
import { ProblemSummary } from './problem-summary'
import { StatusLine } from './status-line'
import { Step } from './step'
import { TextField } from './text-field'
import { useGraphicJob } from './use-graphic-job'
import { useLanguage } from './use-language'
import { useLogoPicture } from './use-logo-picture'

/** The form as the page opens: nothing typed, the first style, native 4K, the video (the brief's Output line). */
const OPENING: GraphicForm = {
  name: '',
  lines: ['', '', ''],
  styleId: STYLES[0].id,
  size: 'uhd',
  output: 'video',
}

/** A style by its id, the first where none has it. */
const styleOf = (styleId: string): GraphicStyle => STYLES.find(({ id }) => id === styleId) ?? STYLES[0]

/** The logo's file, where a style offered draws a part of it. */
const LOGO_ADDRESS = STYLES.some(({ logo }) => logo !== undefined) ? brandLogoAddress : null

/** The rows typed into, the lines' and all, in order. */
const LINE_ROWS = [0, 1, 2] as const
const ROWS = ['name', ...LINE_ROWS] as const
const NO_ROWS: ReadonlySet<RowId> = new Set()

/** A row's id on the page. */
const fieldId = (row: RowId): string => (row === 'name' ? 'graphic-name' : `graphic-line-${row + 1}`)

/** The id of the help the three lines share. */
const LINES_HELP = 'graphic-lines-help'

/** The marks that set or end a direction by hand, any of which, pasted in a row, would turn the words quoted around it. */
const DIRECTION_MARKS = /[\u202a-\u202e\u2066-\u2069]/gu

/** Words kept in their own direction inside a sentence of another: Unicode's first-strong isolate about them, and none of their own marks. */
const isolated = (words: string): string => `\u2068${words.replace(DIRECTION_MARKS, '')}\u2069`

/** A frame size in words, 3840 × 2160, never split across two lines. */
const pixels = ({ width, height }: { readonly width: number; readonly height: number }): string => `${width}\u00a0×\u00a0${height}`

/** The page's ruler: one canvas, never drawn on nor put on the page. */
function pageRuler(): TextRuler {
  const surface = document.createElement('canvas').getContext('2d')
  if (surface === null) throw new Error('This browser gives no canvas to measure text on')
  return rulerOn(surface)
}

/** The form, in the language shown. */
export function GraphicForm() {
  const shown = useLanguage()
  const { form: words, graphic: graphicWords } = t()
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
  /** How many presses to make the graphic were refused; and whether what stopped the last is still being put right. */
  const [refusals, setRefusals] = useState(0)
  const [isRefused, setIsRefused] = useState(false)
  /** Whether the logo's failure to load has been taken note of, so it is said once. */
  const [isLogoLossKnown, setIsLogoLossKnown] = useState(false)
  const summary = useRef<HTMLElement>(null)
  const job = useGraphicJob()
  const logo = useLogoPicture(LOGO_ADDRESS)
  if (saidIn !== shown) {
    setSaidIn(shown)
    setSaid('')
  }

  useEffect(() => setDiagnosticsContext({ job: formFacts(form) }), [form])

  const style = styleOf(form.styleId)
  const { name, lines } = form
  const fit = useMemo(() => fitForm({ name, lines }, style, ruler), [name, lines, style, ruler])
  const drawing = useMemo(() => (fit.fits ? drawingOf(fit.rows, style) : null), [fit, style])
  const problems = fit.fits ? [] : fit.problems
  /** Whether a style can never be made here: it draws a logo, and none came. */
  const isWithoutLogo = (one: GraphicStyle): boolean => one.logo !== undefined && logo?.hasFailed !== false
  if (logo?.hasFailed === true && !isLogoLossKnown) {
    setIsLogoLossKnown(true)
    if (isWithoutLogo(style)) setSaid(graphicWords.preview.noLogo)
  }
  const shownDrawing = isWithoutLogo(style) ? null : drawing
  if (isRefused && fit.fits) setIsRefused(false)
  useEffect(() => {
    if (refusals > 0) summary.current?.focus()
  }, [refusals])

  /** The problems to show once `rows` have been left: the first at each, a missing name only once `named` says one was typed. */
  const shownAfter = (rows: ReadonlySet<RowId>, named = nameTyped, found: readonly FitProblem[] = problems): FitProblem[] =>
    ROWS.flatMap((row) => {
      const first = found.find((problem) => problem.row === row && (problem.kind !== 'no-name' || named))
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

  /** The styles' names, by their ids; every style a pack holds has one (`src/config/styles.test.ts`). */
  const styleNames: Readonly<Record<string, string>> = words.styles
  const nameOf = ({ id }: GraphicStyle): string => styleNames[id] ?? id
  const labelOf = (row: RowId): string => (row === 'name' ? words.name.label : words.lines.label({ number: row + 1 }))

  /** A problem as said away from its field: the field's name, then the problem. */
  const inFull = (problem: FitProblem): string => words.problems.said({ field: labelOf(problem.row), problem: inWords(problem) })

  /** Takes a change to the form; a file made, or being made, of another graphic goes. */
  const change = (changes: Partial<GraphicForm>): void => {
    const next = { ...form, ...changes }
    if (!isSameGraphic(form, next)) job.changed()
    setForm(next)
  }

  /** Chooses a style, and says what it brings out: a row that no longer fits, or a logo that did not load. */
  const chooseStyle = (styleId: string): void => {
    const next = styleOf(styleId)
    const refitted = fitForm({ name, lines }, next, ruler)
    // Every row is left by a press here, the one typed in last among them: where the press itself takes the focus from
    // it, its own leaving is told in the same moment and not yet seen in `left`, nor in what was `told`.
    const rows = new Set([...left, ...retyped])
    setLeft(rows)
    const news = problemNews(shownAfter(rows, nameTyped, refitted.fits ? [] : refitted.problems), told, retyped)
    setTold(news.told)
    setRetyped(NO_ROWS)
    setSaid([...news.fresh.map(inFull), ...(isWithoutLogo(next) ? [graphicWords.preview.noLogo] : [])].join(' '))
    change({ styleId })
  }

  /** Makes the file; or, while anything stops it, shows every problem at its field and in a summary, which takes focus. */
  const make = (): void => {
    if (drawing === null) {
      const every = new Set<RowId>(ROWS)
      setLeft(every)
      setNameTyped(true)
      setTold(problemNews(shownAfter(every, true), told, NO_ROWS).told)
      setSaid('')
      setIsRefused(true)
      setRefusals((count) => count + 1)
      return
    }
    const { output, size } = form
    job.start(
      { drawing, ...(style.logo !== undefined && logo !== null && { logoPicture: logo.arriving }), output, ...OUTPUT_SIZES[size], nativeWidth: OUTPUT_SIZES.uhd.width, timing: style.timing, frameRate: FRAME_RATE },
      fileNameOf(form),
    )
  }

  const type = (row: RowId, typed: string): void => {
    setSaid('')
    setRetyped((rows) => new Set(rows).add(row))
    if (row === 'name') {
      setNameTyped(true)
      change({ name: typed })
      return
    }
    const [first, second, third] = lines.map((line, index) => (index === row ? typed : line))
    const typedLines: TypedLines = [first ?? '', second ?? '', third ?? '']
    change({ lines: typedLines })
  }

  const leave = (row: RowId): void => {
    const rows = new Set(left).add(row)
    setLeft(rows)
    const news = problemNews(shownAfter(rows), told, retyped.has(row) ? new Set([row]) : NO_ROWS)
    setTold(news.told)
    setRetyped((others) => new Set([...others].filter((other) => other !== row)))
    setSaid(news.fresh.map(inFull).join(' '))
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
        {/* One style is said, not offered: a choice of one is no choice. */}
        {STYLES.length === 1 ? (
          <p>{words.style.only({ style: nameOf(style) })}</p>
        ) : (
          <Choice
            className="choice-style"
            label={words.style.label}
            options={STYLES.map((one) => ({ id: one.id, name: nameOf(one) }))}
            chosen={style.id}
            onChoose={chooseStyle}
          />
        )}
        <GraphicPreview
          {...OUTPUT_SIZES.hd}
          nativeWidth={OUTPUT_SIZES.uhd.width}
          drawing={shownDrawing}
          {...(logo !== null && { logoPicture: logo.arriving })}
          alternative={graphicWords.preview.alt({ style: nameOf(style), words: drawnRows(form).map(({ text }) => isolated(text)).join(', ') })}
          instead={
            isWithoutLogo(style)
              ? graphicWords.preview.noLogo
              : problems.every(({ kind }) => kind === 'no-name')
                ? graphicWords.preview.empty
                : graphicWords.preview.blocked
          }
        />
        <div className="notes">
          {form.output === 'video' && (
            <p className="help">
              {graphicWords.preview.motion({
                length: Math.round(frameCount(style.timing, FRAME_RATE) / FRAME_RATE),
                held: style.timing.heldSeconds,
              })}
            </p>
          )}
          <p className={shownDrawing === null ? 'help waiting' : 'help'}>{graphicWords.preview.ground}</p>
        </div>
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
          onChoose={(output) => change({ output })}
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
          onChoose={(size) => change({ size })}
        />
        {isRefused && !fit.fits && (
          <ProblemSummary
            ref={summary}
            title={graphicWords.make.problems}
            problems={ROWS.flatMap((row) => problems.filter((problem) => problem.row === row)).map((problem) => ({ fieldId: fieldId(problem.row), words: inFull(problem) }))}
          />
        )}
        <MakeGraphic state={job.state} size={form.size} output={form.output} onMake={make} onCancel={job.cancel} />
      </Step>
    </>
  )
}
