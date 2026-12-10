/**
 * Every word the page shows, in English (VNG-4): the title, the skip link,
 * the language switcher's label, what it says and the machine-translation
 * note, the content's three paragraphs, and the description the page gives
 * of itself. It is the shape of every language: Chinese and Malay are read
 * from the translation register's tables on it (`register-tables.ts`,
 * VNG-12), each message English's own until the register has one to give.
 *
 * Data only, after the Finisher's `src/i18n/en-GB.ts` (VH-105): every leaf a
 * whole message under a stable dotted key, a parameter a `{name}`
 * placeholder that the shared compiler (`shared/core/language/compile.ts`)
 * fills. The translation register reads it through `sheet.ts`, keyed by
 * these keys, so a key renamed here orphans its translations in the
 * register: the page shows English for it. Where the English is the
 * Finisher's, the key is the Finisher's too, so the register shows both
 * tools one row.
 *
 * Copy rules (the Finisher's, VH-114): sentence case; a complete sentence ends
 * with a full stop, a label or heading does not; plain words. The version
 * line is not here: it is the build's id, and its development word is
 * diagnostic English, as the Finisher keeps its own (`src/core/version-line.ts`).
 */

export const enGB = {
  /** How this language writes what is not a word: never translated, set per table. */
  meta: {
    /** The locale `Intl` formats this table's numbers, lists and plurals in. */
    locale: 'en-GB',
  },

  app: {
    /** The product's name: the page's heading and its title in the browser. */
    title: 'Video Name Graphics',
    /** What the page says of itself to a search engine or a link preview: its `<meta name="description">`. */
    description:
      'Make a name graphic for your video, saved as a transparent video for Clipchamp or as a still picture, without uploading anything.',
    /** A link at the very top, seen when moving through the page with the Tab key. */
    skipLink: 'Skip to main content',
  },

  language: {
    /** The switcher's visible label, which is also its accessible name. */
    label: 'Page language',
    /** Said and shown, in the new language, when a language is chosen. */
    switched: 'Page language: {name}.',
    /**
     * The note on a page a computer translated (the Finisher's decision of
     * 2026-10-18: live, marked as machine translation). Never shown in
     * English; here so every table has it, and so the register has the source.
     */
    machine: {
      title: 'Machine translation',
      text: 'A computer translated this page from English, so some words may be wrong.',
      /** A link that opens an email to the address it names. */
      link: 'Email better wording to {address}',
    },
  },

  /** The content: the promise, the privacy line, and the empty state said rather than left blank. */
  lede: {
    /** What the tool makes: a name alone or with up to three lines beneath it (PLAN-18, 2026-12-08). */
    promise:
      'Make a name graphic for your video: your name, and up to three lines beneath it if you want them, such as your role. Save it as a transparent video to lay over your footage in Clipchamp, or as a still picture.',
    privacy: 'The graphic is made on your device, and nothing you type is uploaded.',
    empty: 'This preview cannot make a graphic yet.',
  },
} as const
