/**
 * Name Graphics' words as the translation register takes them (VNG-12): one
 * row per message of the English table, in its order, each with where it
 * shows, what a translator needs to know, and whether it is drawn into the
 * graphic. The root's `scripts/translations.mjs` reads `sheetRows()` through
 * Vite's module runner (the parent's UVT-17), as it reads the Finisher's
 * `src/i18n/sheet.ts`, and builds the shared register from both; the page
 * never imports this file.
 *
 * The rows' shape is the Finisher's (`key`, `where`, `english`, `notes`,
 * `drawn`), so one register takes every tool's words alike. A key added to
 * `en-GB.ts` needs a place here: `sheet.test.ts` fails on a message without
 * one, and on a place or note for a key the table does not have.
 */

import { messagesOf, placeholdersOf } from '../../../shared/i18n/messages'
import { enGB } from './en-GB'

/** One message as the register takes it. */
export interface SheetRow {
  /** The message's dotted key in `en-GB.ts`. */
  readonly key: string
  /** Where it shows, in a translator's words. */
  readonly where: string
  readonly english: string
  /** What a translator needs to know, or empty. */
  readonly notes: string
  /** Whether the words are drawn into the graphic itself, so a change there changes the saved video or picture. */
  readonly drawn: boolean
}

/** The note on a page a computer translated, where its three messages show. */
const MACHINE_NOTE =
  'At the top of the page’s content, only when the page is in Chinese or Malay: the note that a computer translated it'

/** Where each message shows, by its key in `en-GB.ts`. */
export const WHERE: Readonly<Record<string, string>> = {
  'app.title': 'The page heading, and the title in the browser tab',
  'app.description': 'Not shown on the page: its description for search engines and link previews',
  'app.skipLink': 'A link at the very top, seen when moving through the page with the Tab key',
  'language.label': 'The label over the three language buttons at the top of the page',
  'language.switched': 'Under the language buttons, shown and read out by screen readers when the language changes',
  'language.machine.title': MACHINE_NOTE,
  'language.machine.text': MACHINE_NOTE,
  'language.machine.link': MACHINE_NOTE,
  'lede.promise': 'The first paragraph of the page: what the tool makes',
  'lede.privacy': 'The second paragraph of the page: what happens to what you type',
  'form.steps.words': 'The heading of step 1, after its number: where the name and the lines are typed',
  'form.steps.style': 'The heading of step 2, after its number: how the graphic looks',
  'form.steps.output': 'The heading of step 3, after its number: the kind of file and its size',
  'form.name.label': 'Step 1, the label of the first field',
  'form.name.help': 'Step 1, under the name’s field',
  'form.lines.legend': 'Step 1, over the three fields for the lines beneath the name',
  'form.lines.help': 'Step 1, under the words over the three fields',
  'form.lines.label': 'Step 1, the label of each of the three fields',
  'form.styles.blueBar': 'Step 2, a button, the name of a style: a white square with a logo, then a blue bar with white words on it',
  'form.styles.darkBar': 'Step 2, the name of a style: a dark bar with white words on it',
  'form.style.label': 'Step 2, the label over the buttons for the styles, where there are two or more',
  'form.style.only': 'Step 2, while there is one style and nothing to choose',
  'form.output.label': 'Step 3, the label over two buttons: the kind of file',
  'form.output.video': 'Step 3, a button: save a video with a see-through background',
  'form.output.still': 'Step 3, a button: save a picture, not a video',
  'form.output.help': 'Step 3, under the two buttons for the kind of file',
  'form.size.label': 'Step 3, the label over two buttons: how large the picture is',
  'form.size.uhd': 'Step 3, a button: the larger size',
  'form.size.hd': 'Step 3, a button: the smaller size',
  'form.size.help': 'Step 3, under the two buttons for the size',
  'form.problems.noName': 'Step 1, under the name’s field, when the name was taken out again',
  'form.problems.tooLong': 'Step 1, under a field whose words are too long, when all three lines are in use',
  'form.problems.tooLongMove': 'Step 1, under a field whose words are too long, when a line is still empty',
  'form.problems.tooTall': 'Step 1, under a field, in the rare case that its letters, with their accents, are too tall',
  'form.problems.tooTallLine': 'Step 1, under a line’s field, in the rare case that its letters and the other lines’, with their accents, are too tall together',
  'form.problems.noLetters': 'Step 1, under a field, when the device has no typeface for a character typed in it',
  'form.problems.said': 'Not seen: read out by screen readers when a field with a problem is left',
  'graphic.preview.empty': 'Step 2, in place of the picture of the graphic, before a name is typed',
  'graphic.preview.blocked': 'Step 2, in place of the picture of the graphic, while what is typed does not fit',
  'graphic.preview.noLogo':
    'Step 2, in place of the picture of the graphic, and step 3 when the main button is pressed, in the rare case that the style’s logo does not load',
  'graphic.preview.alt': 'Not seen: the text read out by screen readers for the picture of the graphic',
  'graphic.preview.ground': 'Step 2, under the picture of the graphic, which stands on a pattern of light and dark squares',
  'graphic.preview.motion': 'Step 2, under the picture of the graphic, when a video is chosen',
  'graphic.make.start': 'Step 3, the main button of the page',
  'graphic.make.cancel': 'Step 3, a button beside the progress bar while the graphic is being made',
  'graphic.make.working': 'Step 3, over the progress bar, and read out by screen readers when the work starts',
  'graphic.make.share': 'Step 3, beside the progress bar, and read out by screen readers now and then',
  'graphic.make.tellMe': 'Step 3, a box to tick, under the button, on when the page opens',
  'graphic.make.ready': 'Step 3, when the graphic has been made, shown and read out by screen readers',
  'graphic.make.saveVideo': 'Step 3, the main button once a video has been made',
  'graphic.make.saveStill': 'Step 3, the main button once a still picture has been made',
  'graphic.make.again': 'Step 3, after the form is changed once a graphic has been made',
  'graphic.make.stopped': 'Step 3, after the form is changed while a graphic is being made, shown and read out by screen readers',
  'graphic.make.cancelled': 'Step 3, after the person stops the work, shown and read out by screen readers',
  'graphic.make.failed': 'Step 3, when the work fails, shown and read out by screen readers',
  'graphic.make.failedLarge': 'Step 3, when the work fails at the larger size, shown and read out by screen readers',
  'graphic.make.noEncoder': 'Step 3, when the browser cannot make a transparent video, shown and read out by screen readers',
  'graphic.make.noEncoderLarge': 'Step 3, when the browser cannot make a transparent video at the larger size, shown and read out by screen readers',
  'graphic.make.problems': 'Step 3, the heading over a list of links to the fields with a problem, after the main button is pressed',
}

/** What a translator needs to know of a message, by its key; a key not here needs nothing beyond its placeholders. */
export const NOTES: Readonly<Record<string, string>> = {
  'app.title':
    'The product’s name. A name graphic is a lower third: a bar with a person’s name, alone or with up to three lines beneath it, laid over a video.',
  'app.description': 'Clipchamp is the name of a video editor: keep it as it is.',
  'language.label': 'The label over the language buttons, also read out by screen readers.',
  'language.machine.title': 'The heading of the note, so no full stop.',
  'language.machine.link': 'The words of a link that opens an email to the address it names.',
  'lede.promise':
    'A name graphic is a lower third: a bar with a person’s name, alone or with up to three lines beneath it, laid over a video. Clipchamp is the name of a video editor: keep it as it is.',
  'form.lines.legend': 'The lines are optional: a name alone is enough.',
  'form.lines.label': 'The number is 1, 2 or 3.',
  'form.styles.blueBar': 'A name for a design, so short. It names no organisation.',
  'form.styles.darkBar': 'A name for a design, so short.',
  'form.output.video': 'Transparent: the video behind it shows through everywhere but the bar.',
  'form.output.help': 'Clipchamp is the name of a video editor and PNG of a kind of picture file: keep both as they are.',
  'form.size.uhd': 'The usual name of a size of video, 3840 by 2160 pixels.',
  'form.size.hd': 'The usual name of a size of video, 1920 by 1080 pixels.',
  'graphic.preview.ground': 'The usual way picture editors show that a part of a picture is transparent.',
  'graphic.make.start': 'A button, so short.',
  'graphic.make.cancel': 'A button, so short.',
  'graphic.make.working': 'No full stop: it is also the bar’s label.',
  'graphic.make.tellMe': 'Turning it off stops only the news of how far the work has got; the end is always read out.',
  'graphic.make.ready': 'MB is megabytes, the size of the file.',
  'graphic.make.saveVideo': 'A button, so short.',
  'graphic.make.saveStill': 'A button, so short.',
  'graphic.make.again': 'A file already saved is not touched.',
  'graphic.make.failedLarge': 'HD is the name of the button for the smaller size: keep it as it is.',
  'graphic.make.noEncoder': 'Chrome is the name of a web browser: keep it as it is.',
  'graphic.make.noEncoderLarge': '4K and HD are the names of the two buttons for the size, and Chrome of a web browser: keep them as they are.',
  'graphic.make.problems': 'A heading, so no full stop. The list may hold one problem or several.',
}

/** What each placeholder holds, for the note that says to keep it as written. */
const PLACEHOLDERS: Readonly<Record<string, string>> = {
  name: 'a language’s own name, such as 中文 or Bahasa Malaysia',
  address: 'an email address',
  number: 'a number',
  style: 'the style’s name',
  uhd: 'a size in pixels, such as 3840 × 2160',
  hd: 'a size in pixels, such as 1920 × 1080',
  over: 'the end of what the person typed, the part that does not fit',
  field: 'the field’s label, such as Name or Line 1',
  problem: 'the whole message about the problem',
  letters: 'the characters that cannot be drawn, usually one',
  words: 'what the person typed, the name first',
  length: 'a number of seconds',
  held: 'a number of seconds',
  percent: 'a whole number, 0 to 100',
  file: 'the file’s name, such as name-graphic-4k.webm',
  megabytes: 'a number, such as 1.8',
}

/**
 * The keys, or the prefixes of keys, whose words are drawn into the graphic
 * itself. None today: the graphic draws only what the person types (VNG-5,
 * VNG-6). A style that draws a word of the table adds its key here.
 */
export const DRAWN_KEYS: readonly string[] = []

/** Whether a key is one of {@link DRAWN_KEYS} or under one. */
const isDrawn = (key: string): boolean => DRAWN_KEYS.some((prefix) => key === prefix || key.startsWith(`${prefix}.`))

/** The register's rows, one per English message, in the table's order. */
export function sheetRows(): SheetRow[] {
  return messagesOf(enGB).map(({ key, english }) => {
    const notes = NOTES[key] ? [NOTES[key]] : []
    const names = placeholdersOf(english)
    if (names.length > 0) {
      notes.push(
        `Keep ${names.map((name) => `{${name}}`).join(', ')} as written: ` +
          names.map((name) => `{${name}} is ${PLACEHOLDERS[name] ?? 'filled in by the page'}`).join('; ') +
          '.',
      )
    }
    return { key, where: WHERE[key] ?? '', english, notes: notes.join(' '), drawn: isDrawn(key) }
  })
}
