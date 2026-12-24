/**
 * The proof page's words for the parts a tool shows in each language (UVT-25),
 * fixed stand-ins: a copy of Name Graphics' machine drafts of 2026-12-24, never
 * read from the register, so a translator's change there cannot fail the gate
 * here. The rest of the page is in English, and marked so.
 */

import type { LanguageTag } from '../core/language/languages'

/** What the translated parts say in one language. */
interface GalleryWords {
  readonly skipLink: string
  readonly languageLabel: string
  readonly switched: string
  /** The machine-translation note's; none in English, which nobody translated. */
  readonly machine: { readonly title: string; readonly text: string; readonly link: string } | null
}

/** Where the note's link sends better wording: an address no one has. */
export const FEEDBACK_ADDRESS = 'wording@example.org'

/** The words, by language. */
export const WORDS: Readonly<Record<LanguageTag, GalleryWords>> = {
  'en-GB': {
    skipLink: 'Skip to main content',
    languageLabel: 'Page language',
    switched: 'Page language: English.',
    machine: null,
  },
  'zh-Hans': {
    skipLink: '跳至内容',
    languageLabel: '页面语言',
    switched: '页面语言：中文。',
    machine: {
      title: '机器翻译',
      text: '本页面由机器从英文翻译而来，部分措辞可能有误。',
      link: `发送电子邮件至 ${FEEDBACK_ADDRESS}，提出更好的措辞`,
    },
  },
  'ms-MY': {
    skipLink: 'Langkau ke kandungan utama',
    languageLabel: 'Bahasa halaman',
    switched: 'Bahasa halaman: Bahasa Malaysia.',
    machine: {
      title: 'Terjemahan mesin',
      text: 'Halaman ini diterjemahkan daripada bahasa Inggeris oleh komputer, jadi beberapa perkataan mungkin tidak tepat.',
      link: `Cadangkan perkataan yang lebih baik melalui e-mel ke ${FEEDBACK_ADDRESS}`,
    },
  },
}
