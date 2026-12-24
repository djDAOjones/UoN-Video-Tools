/**
 * The progress bar's section of the proof page (UVT-39): each state it has, on a step; and one bar that a press moves
 * on, on the page's own ground, beside the status line that alone says so. `&lang=` with a language's tag shows it as a
 * page in that language does.
 */

import { Button, Heading } from '@carbon/react'
import { useLayoutEffect, useState } from 'react'

import { DEFAULT_LANGUAGE, type LanguageTag } from '../../core/language/languages'
import { ProgressBar } from '../../ui/progress-bar'
import { StatusLine } from '../../ui/status-line'
import { Step } from '../../ui/step'
import type { PartProps } from '../part'

/** What a bar here is given. */
interface Bar {
  readonly label: string
  readonly help: string
}

/** The section's words in one language: fixed stand-ins, the Chinese and Malay ones a machine's, as `words.ts` has them. */
interface Words {
  /** The headings over the bars at rest and the one that moves. */
  readonly headings: readonly [string, string]
  readonly step: string
  readonly unknown: Bar
  readonly notStarted: Bar
  /** Its label as long as any, to be held whole on a phone. */
  readonly partDone: Bar
  readonly done: Bar
  /** The bar that moves on: its label, its button, and at each point its help and what the status line says. */
  readonly moving: string
  readonly press: string
  readonly points: readonly [Point, Point, Point]
}

/** One point of the job that moves on. */
interface Point {
  readonly help: string
  readonly says: string
}

const WORDS: Readonly<Record<LanguageTag, Words>> = {
  'en-GB': {
    headings: ['Each state', 'A job that moves on'],
    step: 'Make the example',
    unknown: { label: 'Getting the example ready', help: 'This may take a minute.' },
    notStarted: { label: 'Waiting to make the example', help: 'Not started yet.' },
    partDone: { label: 'Making the example at the size you chose, with its title, the lines beneath it and its ending', help: '40% done. Keep this page open.' },
    done: { label: 'The example is made', help: 'All done.' },
    moving: 'Saving the example',
    press: 'Move it on',
    points: [
      { help: 'Finding room for it.', says: '' },
      { help: '50% saved.', says: 'Half of the example is saved.' },
      { help: '100% saved.', says: 'The example is saved.' },
    ],
  },
  'zh-Hans': {
    headings: ['各种状态', '逐步进行的任务'],
    step: '制作示例',
    unknown: { label: '正在准备示例', help: '这可能需要一分钟。' },
    notStarted: { label: '等待制作示例', help: '尚未开始。' },
    partDone: { label: '正在按照您选择的大小制作示例，其中包括标题、标题下方的几行文字以及结尾的最后一行文字', help: '已完成 40%。请保持此页面打开。' },
    done: { label: '示例已制作', help: '全部完成。' },
    moving: '正在保存示例',
    press: '继续',
    points: [
      { help: '正在查找空间。', says: '' },
      { help: '已保存 50%。', says: '示例已保存一半。' },
      { help: '已保存 100%。', says: '示例已保存。' },
    ],
  },
  'ms-MY': {
    headings: ['Setiap keadaan', 'Kerja yang bergerak maju'],
    step: 'Buat contoh',
    unknown: { label: 'Menyediakan contoh', help: 'Ini mungkin mengambil masa seminit.' },
    notStarted: { label: 'Menunggu untuk membuat contoh', help: 'Belum bermula.' },
    partDone: { label: 'Membuat contoh dalam saiz yang anda pilih, dengan tajuknya, baris di bawahnya dan penamatnya', help: '40% siap. Biarkan halaman ini terbuka.' },
    done: { label: 'Contoh sudah dibuat', help: 'Semuanya siap.' },
    moving: 'Menyimpan contoh',
    press: 'Teruskan',
    points: [
      { help: 'Mencari ruang untuknya.', says: '' },
      { help: '50% disimpan.', says: 'Separuh daripada contoh telah disimpan.' },
      { help: '100% disimpan.', says: 'Contoh telah disimpan.' },
    ],
  },
}

/** All of a job, as a percentage. */
const ALL = 100

/** How far the moving bar is at each of its points: of unknown length, half done, done. */
const SHARES = [null, ALL / 2, ALL] as const

/** The bar a press moves on, back to its start from its end, on the page's ground. */
function MovingBar({ words }: { readonly words: Words }) {
  const [at, setAt] = useState<0 | 1 | 2>(0)
  const { help, says } = words.points[at]
  return (
    <>
      <ProgressBar label={words.moving} help={help} value={SHARES[at]} max={ALL} />
      <StatusLine className="visually-hidden" says={says} />
      <p style={{ marginBlockStart: 'var(--spacing-05)' }}>
        <Button onClick={() => setAt(at === 0 ? 1 : at === 1 ? 2 : 0)}>{words.press}</Button>
      </p>
    </>
  )
}

/** The section. */
export function ProgressBarProof({ query }: PartProps) {
  const asked = query.get('lang')
  const shown = Object.keys(WORDS).find((tag): tag is LanguageTag => tag === asked) ?? DEFAULT_LANGUAGE
  const words = WORDS[shown]
  // The page takes the language, as a tool's does; its title, which is in English on every part's page, keeps its own.
  useLayoutEffect(() => {
    document.documentElement.lang = shown
    document.querySelector('h1')?.setAttribute('lang', DEFAULT_LANGUAGE)
  }, [shown])
  return (
    <>
      <Heading className="gallery-heading">{words.headings[0]}</Heading>
      <Step number={1} id="bars" title={words.step}>
        <ProgressBar {...words.unknown} value={null} max={ALL} />
        <ProgressBar {...words.notStarted} value={0} max={ALL} />
        <ProgressBar {...words.partDone} value={40} max={ALL} />
        <ProgressBar {...words.done} value={ALL} max={ALL} />
      </Step>
      <Heading className="gallery-heading">{words.headings[1]}</Heading>
      <MovingBar words={words} />
    </>
  )
}
