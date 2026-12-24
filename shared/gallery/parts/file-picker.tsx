/**
 * The file picker's section of the proof page (UVT-43): one that works as a
 * tool's does, with buttons that make the page busy, let go of its file and
 * change its language; then one with a file chosen and one locked. `&lang=`
 * with a language's tag shows it as a page in that language does.
 *
 * The page takes any text file but one, `NOT_TAKEN_UP`, as a tool does whose
 * person answers that the file they have is to stay.
 */

import { Button, Heading } from '@carbon/react'
import { useLayoutEffect, useState } from 'react'

import { DEFAULT_LANGUAGE, type LanguageTag } from '../../core/language/languages'
import { FilePicker, type RefusalWords } from '../../ui/file-picker'
import { StatusLine } from '../../ui/status-line'
import { Step } from '../../ui/step'
import type { PartProps } from '../part'

/** The section's words in one language: fixed stand-ins, the Chinese and Malay ones a machine's, as `words.ts` has them. */
interface Words {
  /** The headings over the picker that works and the two at rest. */
  readonly headings: readonly [string, string]
  /** The steps' titles, the first of which names its picker. */
  readonly steps: readonly [string, string]
  readonly help: string
  readonly hint: string
  readonly held: string
  readonly refusals: RefusalWords<'saving'>
  /** Why the picker that works is locked while the page is busy, and why the last one always is. */
  readonly locked: readonly [string, string]
  /** The labels of the two at rest, the first as long as any, to be held whole on a phone. */
  readonly labels: readonly [string, string]
  /** What the page has, shown and said. */
  readonly none: string
  readonly has: (name: string) => string
  readonly save: string
  readonly finish: string
  readonly letGo: string
  readonly nextLanguage: string
}

const WORDS: Readonly<Record<LanguageTag, Words>> = {
  'en-GB': {
    headings: ['Choose or drop a file', 'Chosen, and locked'],
    steps: ['Choose your notes', 'Add to the example'],
    help: 'One plain text file, its name ending .txt.',
    hint: 'Or drop it here.',
    held: 'Let go to read this file.',
    refusals: {
      several: (count) => `That was ${count} files. Drop one file at a time.`,
      wrongKind: 'That is not a text file. Drop a file whose name ends .txt, or choose one above.',
      nothing: 'Nothing was dropped that could be read. Drop a text file.',
      busy: { saving: 'The example is being saved. Wait for it to finish, then drop the file again.' },
    },
    locked: ['Locked while the example is saved.', 'Locked until the first file has been read.'],
    labels: ['The words to show at the end of the example, beneath its title and the lines you typed', 'More notes'],
    none: 'No file is in use.',
    has: (name) => `In use: ${name}`,
    save: 'Save the example',
    finish: 'Finish saving',
    letGo: 'Let go of the file',
    nextLanguage: 'Show this in Chinese',
  },
  'zh-Hans': {
    headings: ['选择或拖放文件', '已选择和已锁定'],
    steps: ['选择您的笔记', '添加到示例'],
    help: '一个纯文本文件，文件名以 .txt 结尾。',
    hint: '或将其拖放到此处。',
    held: '松开即可读取此文件。',
    refusals: {
      several: (count) => `那是 ${count} 个文件。请一次拖放一个文件。`,
      wrongKind: '那不是文本文件。请拖放文件名以 .txt 结尾的文件，或在上方选择一个。',
      nothing: '没有拖放任何可读取的内容。请拖放一个文本文件。',
      busy: { saving: '示例正在保存。请等待保存完成，然后再次拖放文件。' },
    },
    locked: ['保存示例时已锁定。', '读取第一个文件之前保持锁定。'],
    labels: ['在示例结尾处、标题和您输入的几行文字下方显示的文字', '更多笔记'],
    none: '没有正在使用的文件。',
    has: (name) => `正在使用：${name}`,
    save: '保存示例',
    finish: '完成保存',
    letGo: '移除文件',
    nextLanguage: '以马来语显示',
  },
  'ms-MY': {
    headings: ['Pilih atau lepaskan fail', 'Dipilih, dan dikunci'],
    steps: ['Pilih nota anda', 'Tambah pada contoh'],
    help: 'Satu fail teks biasa, namanya berakhir dengan .txt.',
    hint: 'Atau lepaskannya di sini.',
    held: 'Lepaskan untuk membaca fail ini.',
    refusals: {
      several: (count) => `Itu ${count} fail. Lepaskan satu fail pada satu masa.`,
      wrongKind: 'Itu bukan fail teks. Lepaskan fail yang namanya berakhir dengan .txt, atau pilih satu di atas.',
      nothing: 'Tiada apa-apa yang dilepaskan boleh dibaca. Lepaskan fail teks.',
      busy: { saving: 'Contoh sedang disimpan. Tunggu sehingga selesai, kemudian lepaskan fail itu sekali lagi.' },
    },
    locked: ['Dikunci semasa contoh disimpan.', 'Dikunci sehingga fail pertama dibaca.'],
    labels: ['Perkataan untuk ditunjukkan pada akhir contoh, di bawah tajuknya dan baris yang anda taip', 'Nota lagi'],
    none: 'Tiada fail sedang digunakan.',
    has: (name) => `Sedang digunakan: ${name}`,
    save: 'Simpan contoh',
    finish: 'Selesai menyimpan',
    letGo: 'Lepaskan fail yang digunakan',
    nextLanguage: 'Tunjukkan dalam bahasa Inggeris',
  },
}

/** The language each one's button shows next. */
const NEXT: Readonly<Record<LanguageTag, LanguageTag>> = { 'en-GB': 'zh-Hans', 'zh-Hans': 'ms-MY', 'ms-MY': 'en-GB' }

const ACCEPT = 'text/plain,.txt'

/** The one file the page is offered and does not take up. */
const NOT_TAKEN_UP = 'not-taken-up.txt'

/** The file of the picker that has one from the start. */
const CHOSEN = new File(['Example'], 'week-1-notes.txt', { type: 'text/plain' })

const NOT_BUSY = () => null

/** The section. */
export function FilePickerProof({ query }: PartProps) {
  const asked = query.get('lang')
  const [shown, setShown] = useState(Object.keys(WORDS).find((tag): tag is LanguageTag => tag === asked) ?? DEFAULT_LANGUAGE)
  const [file, setFile] = useState<File | null>(null)
  const [ending, setEnding] = useState<File | null>(CHOSEN)
  const [isSaving, setIsSaving] = useState(false)
  // The page takes the language, as a tool's does; its title, which is in English on every part's page, keeps its own.
  useLayoutEffect(() => {
    document.documentElement.lang = shown
    document.querySelector('h1')?.setAttribute('lang', DEFAULT_LANGUAGE)
  }, [shown])
  const words = WORDS[shown]
  const { hint, held, refusals } = words
  return (
    <>
      <Heading className="gallery-heading">{words.headings[0]}</Heading>
      <Step number={1} id="step-file" title={words.steps[0]}>
        <FilePicker
          id="example-file"
          labelledBy="step-file"
          accept={ACCEPT}
          chosen={file}
          onChoose={(offered) => {
            if (offered.name !== NOT_TAKEN_UP) setFile(offered)
          }}
          help={words.help}
          {...{ hint, held, refusals }}
          busy={() => (isSaving ? 'saving' : null)}
          {...(isSaving && { locked: words.locked[0] })}
        />
        <StatusLine className="gallery-status" says={file === null ? words.none : words.has(file.name)} />
        <Button onClick={() => setIsSaving(!isSaving)}>{isSaving ? words.finish : words.save}</Button>
        <Button kind="tertiary" onClick={() => setFile(null)}>
          {words.letGo}
        </Button>
        <Button kind="tertiary" onClick={() => setShown(NEXT[shown])}>
          {words.nextLanguage}
        </Button>
      </Step>
      <Heading className="gallery-heading">{words.headings[1]}</Heading>
      <Step number={2} id="step-more" title={words.steps[1]}>
        <FilePicker id="example-ending" label={words.labels[0]} accept={ACCEPT} chosen={ending} onChoose={setEnding} {...{ hint, held, refusals }} busy={NOT_BUSY} />
        <FilePicker
          id="example-more"
          label={words.labels[1]}
          accept={ACCEPT}
          chosen={null}
          onChoose={setFile}
          help={words.help}
          locked={words.locked[1]}
          {...{ hint, held, refusals }}
          busy={NOT_BUSY}
        />
      </Step>
    </>
  )
}
