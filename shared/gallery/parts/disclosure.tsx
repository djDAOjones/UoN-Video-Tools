/**
 * The opening panel's section of the proof page (UVT-41): a panel the page's
 * address opens and a link leads to, and one on a step that no address does,
 * under a language switcher, since a change of language must leave each as the
 * reader set it. `&lang=` with a language's tag opens the page in it.
 */

import { Heading, Section } from '@carbon/react'
import { useLayoutEffect, useState } from 'react'

import { DEFAULT_LANGUAGE, type LanguageTag } from '../../core/language/languages'
import { messageParts } from '../../core/message-parts'
import { Disclosure } from '../../ui/disclosure'
import { LanguageSwitcher } from '../../ui/language-switcher'
import { Step } from '../../ui/step'
import type { PartProps } from '../part'
import { WORDS as PAGE_WORDS } from '../words'

/** A sentence with one place in it for a link. */
type Linked = (slots: { readonly link: string }) => string

/** The section's words in one language: fixed stand-ins, the Chinese and Malay ones a machine's, as `words.ts` has them. */
interface Words {
  /** The sentence over the panel, and its link, which leads to it. */
  readonly leads: { readonly text: Linked; readonly link: string }
  readonly about: {
    readonly title: string
    readonly first: string
    readonly second: { readonly text: Linked; readonly link: string }
    readonly heading: string
    readonly points: readonly [string, string]
  }
  readonly step: string
  /** Its title as long as any, to be held whole on a phone. */
  readonly made: { readonly title: string; readonly text: string }
}

const WORDS: Readonly<Record<LanguageTag, Words>> = {
  'en-GB': {
    leads: { text: ({ link }) => `Before you start, read ${link}.`, link: 'what the example keeps' },
    about: {
      title: 'About this example',
      first: 'The example is made on this computer. Nothing you type is sent anywhere.',
      second: { text: ({ link }) => `If something is wrong, see ${link}, which has the answers people ask for most.`, link: 'the page about getting help with the example' },
      heading: 'What it keeps',
      points: ['The language you chose.', 'Nothing else.'],
    },
    step: 'Make the example',
    made: { title: 'What is written down about the example while it is being made', text: 'These lines are kept as they were written:' },
  },
  'zh-Hans': {
    leads: { text: ({ link }) => `开始之前，请阅读${link}。`, link: '示例会保留什么' },
    about: {
      title: '关于此示例',
      first: '示例在这台计算机上制作。您输入的内容不会发送到任何地方。',
      second: { text: ({ link }) => `如果出现问题，请参阅${link}，其中有最常见问题的答案。`, link: '有关获取示例帮助的页面' },
      heading: '保留的内容',
      points: ['您选择的语言。', '没有其他内容。'],
    },
    step: '制作示例',
    made: { title: '制作示例时记录的有关该示例的内容', text: '这些行按原样保留：' },
  },
  'ms-MY': {
    leads: { text: ({ link }) => `Sebelum anda bermula, baca ${link}.`, link: 'apa yang disimpan oleh contoh' },
    about: {
      title: 'Tentang contoh ini',
      first: 'Contoh ini dibuat pada komputer ini. Apa yang anda taip tidak dihantar ke mana-mana.',
      second: { text: ({ link }) => `Jika ada yang tidak kena, lihat ${link}, yang mempunyai jawapan yang paling kerap ditanya.`, link: 'halaman tentang mendapatkan bantuan untuk contoh' },
      heading: 'Apa yang disimpan',
      points: ['Bahasa yang anda pilih.', 'Tiada yang lain.'],
    },
    step: 'Buat contoh',
    made: { title: 'Apa yang dicatat tentang contoh semasa ia sedang dibuat', text: 'Baris ini disimpan seperti yang ditulis:' },
  },
}

/** The languages the page offers, in the switcher's order. */
const OFFERED: readonly LanguageTag[] = ['en-GB', 'zh-Hans', 'ms-MY']

/** The first panel's id, the end of the address that opens it. */
const ABOUT = 'example-about'

/** Lines as a computer writes them, one with no space to break at. */
const LINES = `kind: example
address: https://example.org/${'a-long-folder-name/'.repeat(6)}example`

/** A sentence with its link where the language puts it; with nowhere to lead, the link's words alone. */
function Sentence({ text, link, to }: { readonly text: Linked; readonly link: string; readonly to: string | undefined }) {
  return (
    <p>
      {messageParts(text, ['link']).map((part) =>
        'text' in part ? (
          part.text
        ) : to === undefined ? (
          link
        ) : (
          <a key="link" href={to}>
            {link}
          </a>
        ),
      )}
    </p>
  )
}

/** The section. */
export function DisclosureProof({ query }: PartProps) {
  const asked = query.get('lang')
  // Without its link for the pack's checks of a closed panel, which count a link they could measure though no key or
  // screen reader comes to it; the page kit's own journey walks past a closed panel that holds one.
  const help = query.get('link') === 'none' ? undefined : 'https://example.org/help'
  const [shown, setShown] = useState(OFFERED.find((tag) => tag === asked) ?? DEFAULT_LANGUAGE)
  const { leads, about, step, made } = WORDS[shown]
  // The page takes the language, as a tool's does; its title, which is in English on every part's page, keeps its own.
  useLayoutEffect(() => {
    document.documentElement.lang = shown
    document.querySelector('h1')?.setAttribute('lang', DEFAULT_LANGUAGE)
  }, [shown])
  return (
    <>
      <LanguageSwitcher label={PAGE_WORDS[shown].languageLabel} offered={OFFERED} shown={shown} switched={PAGE_WORDS[shown].switched} onSwitch={setShown} />
      <Sentence {...leads} to={`#${ABOUT}`} />
      <Disclosure id={ABOUT} title={about.title}>
        <p>{about.first}</p>
        <Sentence {...about.second} to={help} />
        <Heading>{about.heading}</Heading>
        <ul>
          {about.points.map((point) => (
            <li key={point}>{point}</li>
          ))}
        </ul>
      </Disclosure>
      <Step number={1} id="example-step" title={step}>
        <Section as="div">
          <Disclosure title={made.title}>
            <p>{made.text}</p>
            <pre lang={DEFAULT_LANGUAGE}>{LINES}</pre>
          </Disclosure>
        </Section>
      </Step>
    </>
  )
}
