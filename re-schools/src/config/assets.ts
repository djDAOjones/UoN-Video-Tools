/**
 * The media the tool ships with (UVT-12): the project's illustrations and
 * logo, the partners' logos, the card's two faces and the music. Each path is
 * relative to the page's own address; the flat Xerte build (UVT-18) serves
 * each under a flat name of its own instead, `mediaFile` says which.
 */

/** One of the project's illustrations, drawn for "Introducing Religion and Worldviews". */
export interface Illustration {
  /** The identifier kept in a saved choice. */
  readonly id: string
  /** What the picture shows: its name in the picker and its text alternative. */
  readonly label: string
  /** The full-size picture, transparent around the drawing. */
  readonly path: string
  /** A small copy for the picker. */
  readonly thumbPath: string
}

/** An illustration's entry from its number and its label. */
const illustration = (number: string, label: string): Illustration => ({
  id: `ill-${number}`,
  label,
  path: `media/illustrations/ill-${number}.png`,
  thumbPath: `media/thumbs/ill-${number}.png`,
})

/** The fourteen illustrations, in the order of the project's files. */
export const ILLUSTRATIONS: readonly Illustration[] = [
  illustration('05', 'A student in a natural environment'),
  illustration('03', 'A student in a church, at the font'),
  illustration('04', 'A student welcomed at a mosque'),
  illustration('06', 'A student in a humanist setting'),
  illustration('07', 'Students listening to a teacher (secondary age)'),
  illustration('10', 'Students working together (primary age)'),
  illustration('11', 'Students working together (secondary age)'),
  illustration('08', 'Students speaking to members of the public (primary age)'),
  illustration('09', 'Students speaking to members of the public (secondary age)'),
  illustration('02', 'Students conducting a survey (secondary age)'),
  illustration('01', 'Nobody stands nowhere'),
  illustration('14', 'Worldviews can be unique'),
  illustration('13', 'Worldviews can be religious or non-religious'),
  illustration('12', 'This is a new approach: philosophy, theology and social science'),
]

/** The illustration chosen until the user picks another: the example video's. */
export const DEFAULT_ILLUSTRATION_ID = 'ill-05'

/** A project partner whose logo can close the video. */
export interface Partner {
  readonly id: PartnerId
  /** The partner's name, as the choice's label. */
  readonly name: string
  /** The logo, for a white ground. */
  readonly path: string
}

/** The partners' identifiers. */
export type PartnerId = 'aston' | 'birmingham' | 'culham-st-gabriels'

/** The partners, in the order their logos are drawn. */
export const PARTNERS: readonly Partner[] = [
  { id: 'aston', name: 'Aston University', path: 'media/logos/aston.png' },
  { id: 'birmingham', name: 'University of Birmingham', path: 'media/logos/birmingham.svg' },
  { id: 'culham-st-gabriels', name: 'Culham St Gabriel’s Trust', path: 'media/logos/culham-st-gabriels.png' },
]

/** The project's own logo, "Introducing Religion & Worldviews". */
export const PROJECT_LOGO_PATH = 'media/logos/project.png'

/** The card's two faces, Source Sans 3 Light and Regular (OFL; the licence travels beside them). */
export const FONT_PATHS = {
  light: 'media/fonts/source-sans-3-light.woff2',
  regular: 'media/fonts/source-sans-3-regular.woff2',
} as const

/** The music: a sting under the title card and one under the ending. */
export const MUSIC_PATHS = {
  opening: 'media/music/sting-opening.wav',
  closing: 'media/music/sting-closing.wav',
} as const

/** The width a logo is drawn to memory at, in pixels: enough for a 2160p frame. */
export const LOGO_RASTER_WIDTH_PX = 1600

/**
 * The file a media path is served as: the path itself, or, in the flat Xerte
 * build (UVT-18), the flat name the build gives it. A path the flat build
 * names no file for is an error that names it, never a guess.
 * @param path the media path, from the page's folder
 * @param flatNames the flat build's names, or null where the media keep their folders
 */
export function mediaFile(path: string, flatNames: Readonly<Record<string, string>> | null): string {
  if (flatNames === null) return path
  const name = Object.hasOwn(flatNames, path) ? flatNames[path] : undefined
  if (name === undefined) throw new Error(`this build has no file for ${path}`)
  return name
}

/** Every media path the page asks for, each once. */
export function mediaPaths(): string[] {
  return [
    ...ILLUSTRATIONS.flatMap((illustration) => [illustration.path, illustration.thumbPath]),
    ...PARTNERS.map((partner) => partner.path),
    PROJECT_LOGO_PATH,
    ...Object.values(FONT_PATHS),
    ...Object.values(MUSIC_PATHS),
  ]
}
