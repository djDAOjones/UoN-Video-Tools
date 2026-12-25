/**
 * Every word the page shows, in English (VNG-4): the title, the skip link,
 * the language switcher's label, what it says and the machine-translation
 * note, the content's three paragraphs, the form (VNG-5), and the description
 * the page gives of itself. It is the shape of every language: Chinese and
 * Malay are read from the translation register's tables on it
 * (`register-tables.ts`, VNG-12), each message English's own until the
 * register has one to give.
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
  },

  /** The form (VNG-5): three numbered steps, the number the page's own. */
  form: {
    steps: {
      words: 'Name and lines',
      style: 'Style',
      output: 'What to save',
    },
    name: {
      label: 'Name',
      help: 'The largest words on the graphic.',
    },
    lines: {
      legend: 'Lines beneath the name, if you want them',
      help: 'Such as a role, a department and an organisation. Leave any line empty and the others close up.',
      /** A line's own label: Line 1, Line 2, Line 3. */
      label: 'Line {number}',
    },
    /** The styles' names, by their ids in the brand pack (`../shared/brand/<id>/styles.ts`), naming no organisation: every build carries them all. */
    styles: {
      blueBar: 'Blue bar with logo',
      darkBar: 'Dark bar',
    },
    style: {
      /** Over the styles to choose from, where the build offers more than one. */
      label: 'Graphic style',
      only: 'The style is {style}, the only one so far.',
    },
    output: {
      label: 'Save as',
      video: 'Transparent video',
      still: 'Still picture',
      help: 'You can lay the video over your footage in Clipchamp. The still picture is a PNG file.',
    },
    size: {
      label: 'Size',
      uhd: '4K',
      hd: 'HD',
      help: '4K is {uhd} pixels. HD is {hd}, a smaller file that is quicker to make.',
    },
    /** What is wrong with a line, beside its field, and what to do about it. */
    problems: {
      noName: 'A graphic needs a name. Type one here.',
      tooLong: 'This is too long for the graphic: “{over}” does not fit. Shorten it.',
      /** The same, where a line beneath the name is still empty. */
      tooLongMove: 'This is too long for the graphic: “{over}” does not fit. Shorten it, or split it across two lines.',
      tooTall: 'These letters are too tall for the graphic. Check for extra marks above or below them.',
      /** The same, at a line whose words, taken out, let the rest fit. */
      tooTallLine: 'These letters are too tall to fit with the other lines. Check for extra marks above or below them, or leave this line empty.',
      /** Letters no typeface on this device can draw. */
      noLetters: 'This device cannot draw “{letters}”. Try another spelling.',
      /** Read out by a screen reader when a field with a problem is left. */
      said: '{field}: {problem}',
    },
  },
  /** The graphic shown, made and saved (VNG-6). */
  graphic: {
    preview: {
      empty: 'Type a name to see your graphic here.',
      blocked: 'Your graphic shows here once every problem in step 1 is put right.',
      /** In place of the graphic, and again when making one is tried: its style draws a logo, which this device could not load. */
      noLogo: 'The logo in this style did not load, so a graphic in this style cannot be made. Choose another style, or reload the page and type your words again.',
      alt: 'Your graphic in the style {style}. It reads: {words}.',
      ground: 'The squares show what will be see-through.',
      motion: 'The video lasts {length} seconds. Your graphic fades in, stays for {held} seconds and fades out.',
    },
    make: {
      start: 'Make my graphic',
      cancel: 'Cancel',
      working: 'Making your graphic',
      share: '{percent}% done',
      tellMe: 'Read progress updates aloud in a screen reader',
      ready: 'Your graphic is ready: {file}, {megabytes} MB.',
      saveVideo: 'Save the video',
      saveStill: 'Save the picture',
      again: 'You changed the form, so the graphic made before can no longer be saved from here. Make it again when you are ready.',
      stopped: 'You changed the form, so the graphic being made was stopped. Make it again when you are ready.',
      cancelled: 'Cancelled. Nothing was made, and what you typed is still here.',
      failed: 'The graphic could not be made. Close other tabs and try again, or use another browser or computer.',
      failedLarge: 'The graphic could not be made. Choose HD or close other tabs and try again, or use another browser or computer.',
      noEncoder: 'This browser cannot make the video. Choose a still picture, or open this page in Chrome.',
      noEncoderLarge: 'This browser cannot make the video at 4K. Choose HD or a still picture, or open this page in Chrome.',
      problems: 'Put this right before making your graphic',
    },
  },
} as const
