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
  'lede.empty': 'The third paragraph of the page, until the page can make a graphic',
  'form.steps.words': 'The heading of step 1, after its number: where the name and the lines are typed',
  'form.steps.style': 'The heading of step 2, after its number: how the graphic looks',
  'form.steps.output': 'The heading of step 3, after its number: the kind of file and its size',
  'form.name.label': 'Step 1, the label of the first field',
  'form.name.help': 'Step 1, under the name’s field',
  'form.lines.legend': 'Step 1, over the three fields for the lines beneath the name',
  'form.lines.help': 'Step 1, under the words over the three fields',
  'form.lines.label': 'Step 1, the label of each of the three fields',
  'form.styles.darkBar': 'Step 2, the name of a style: a dark bar with white words on it',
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
  'lede.empty': 'Said until the page can save a graphic.',
  'form.lines.legend': 'The lines are optional: a name alone is enough.',
  'form.lines.label': 'The number is 1, 2 or 3.',
  'form.styles.darkBar': 'A name for a design, so short.',
  'form.output.video': 'Transparent: the video behind it shows through everywhere but the bar.',
  'form.output.help': 'Clipchamp is the name of a video editor and PNG of a kind of picture file: keep both as they are.',
  'form.size.uhd': 'The usual name of a size of video, 3840 by 2160 pixels.',
  'form.size.hd': 'The usual name of a size of video, 1920 by 1080 pixels.',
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
