/**
 * The brand packs, a tool's build's choice of one, and what marks each pack
 * as its organisation's (UVT-28): Name Graphics' `scripts/brand-packs.mjs`
 * (VNG-2) and the marks its `scripts/check-build.mjs` reads, moved here so
 * every tool reads a pack alike. Plain JavaScript, since a tool's Vite
 * configuration and its Node scripts both read it.
 *
 * Every folder here is a pack and holds a `pack.json`, a `tokens.css` and a
 * `typeface.css`; one missing any of them stops the build and the check, so a
 * pack cannot drop out of the check by losing a file. Vite's mode picks the
 * pack: Vite's own modes take the neutral pack, so a plain build, the dev
 * server, the tests and the deploy workflow stay neutral; any other mode must
 * be a pack's folder name, or the build stops. A tool whose modes mean
 * something else, as the Finisher's editions do, names its pack itself.
 * Nothing here names a brand but the neutral default.
 */

import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { dirname, join, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

/** The packs' folder, this one. */
export const BRANDS = dirname(fileURLToPath(import.meta.url))

/** What every pack holds besides its README, so a page takes any pack by the same imports. */
const PACK_FILES = ['pack.json', 'tokens.css', 'typeface.css']

/** The pack every build takes unless its mode names another: no organisation's. */
export const NEUTRAL = 'neutral'

/** Vite's own modes, the dev server's, a build's and the tests', which take the neutral pack. */
const VITE_MODES = ['development', 'production', 'test']

/**
 * Names no pack may take: Vite's own modes, which build the neutral pack, and
 * `local`, a mode Vite refuses, so every pack can be built by its name.
 */
const RESERVED = [...VITE_MODES, 'local']

/**
 * A pack's data, from its `pack.json`.
 *
 * @typedef {object} BrandPack
 * @property {string | null} name the organisation's name, or null for no organisation's
 * @property {{ alt: string } | null} logo the logo's text alternative, the image `assets/logo.svg`; null where the pack has none
 * @property {string[]} words what no other pack's build may carry, besides the name
 * @property {string} languageKey where the page remembers its chosen language in the browser's local store (VNG-4)
 * @property {string | null} translationFeedback the address better wording for a machine-translated page goes to, or null where the pack has none (VNG-4)
 */

/**
 * Every pack's id, its folder's name, sorted; throws when a folder lacks its
 * `pack.json`, `tokens.css` or `typeface.css`.
 *
 * @param {string} [folder] the packs' folder
 * @returns {string[]} the ids
 */
export function packIds(folder = BRANDS) {
  const ids = readdirSync(folder, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort()
  for (const id of ids) {
    if (RESERVED.includes(id)) throw new Error(`shared/brand/${id}/ is named as a Vite mode, which no pack can be: ${RESERVED.join(', ')}`)
    for (const file of PACK_FILES) {
      if (!statSync(join(folder, id, file), { throwIfNoEntry: false })?.isFile()) {
        throw new Error(`shared/brand/${id}/ has no ${file}: every folder in shared/brand/ is a pack`)
      }
    }
  }
  if (!ids.includes(NEUTRAL)) throw new Error(`shared/brand/ has no ${NEUTRAL} pack`)
  return ids
}

/**
 * The pack a Vite mode builds: Vite's own modes take the neutral pack, any
 * other mode must be a pack's id.
 *
 * @param {string} mode Vite's mode
 * @param {string[]} [ids] the packs there are
 * @returns {string} the pack's id
 */
export function packForMode(mode, ids = packIds()) {
  if (VITE_MODES.includes(mode)) return NEUTRAL
  if (ids.includes(mode)) return mode
  throw new Error(`the mode "${mode}" names no pack (the packs: ${ids.join(', ')}; Vite's own modes build ${NEUTRAL})`)
}

/**
 * A pack's data, read from its `pack.json` and held to its shape: a logo
 * declared only where its image is there, and an image only where declared;
 * a language key with no space in it; one plain address (a `mailto:` link's
 * recipient, so no query that could add a body) or null for better wording.
 *
 * @param {string} id the pack's id
 * @param {string} [folder] the packs' folder
 * @returns {BrandPack} the pack's data
 */
export function readPack(id, folder = BRANDS) {
  const where = `shared/brand/${id}/pack.json`
  /** @type {unknown} */
  const data = JSON.parse(readFileSync(join(folder, id, 'pack.json'), 'utf8'))
  const fail = (/** @type {string} */ why) => new Error(`${where}: ${why}`)
  if (typeof data !== 'object' || data === null || Array.isArray(data)) throw fail('not an object')
  const { name, logo, words, languageKey, translationFeedback, ...rest } = /** @type {Record<string, unknown>} */ (data)
  if (Object.keys(rest).length > 0) throw fail(`unknown keys ${Object.keys(rest).join(', ')}`)
  if (name !== null && (typeof name !== 'string' || name.trim() === '')) throw fail('name is a non-empty string or null')
  if (!Array.isArray(words) || !words.every((w) => typeof w === 'string' && w.trim() !== '')) throw fail('words is a list of non-empty strings')
  if (typeof languageKey !== 'string' || !/^\S+$/.test(languageKey)) throw fail('languageKey is a non-empty string with no space')
  if (translationFeedback !== null && (typeof translationFeedback !== 'string' || !/^[A-Za-z0-9_%+-]+(\.[A-Za-z0-9_%+-]+)*@([A-Za-z0-9]([A-Za-z0-9-]*[A-Za-z0-9])?\.)+[A-Za-z]{2,}$/.test(translationFeedback))) {
    throw fail('translationFeedback is one email address, nothing after it, or null')
  }
  const image = statSync(join(folder, id, 'assets', 'logo.svg'), { throwIfNoEntry: false })?.isFile() === true
  if (logo === null) {
    if (image) throw fail('logo is null, but assets/logo.svg is there')
  } else {
    if (typeof logo !== 'object' || Array.isArray(logo) || Object.keys(logo).join() !== 'alt') throw fail('logo is { alt } or null')
    const { alt } = /** @type {{ alt: unknown }} */ (logo)
    if (typeof alt !== 'string' || alt.trim() === '') throw fail('logo.alt is a non-empty string')
    if (!image) throw fail('logo is declared, but assets/logo.svg is not there')
  }
  if (id === NEUTRAL && (name !== null || logo !== null || words.length > 0 || translationFeedback !== null)) {
    throw fail('the neutral pack names no organisation, has no logo, no words and no address')
  }
  return /** @type {BrandPack} */ ({ name, logo, words, languageKey, translationFeedback })
}

/**
 * Every file under `folder`, by its path in it, `/` between the parts.
 *
 * @param {string} folder a pack's `assets/`
 * @returns {string[]} the files' paths
 */
function assetFiles(folder) {
  return readdirSync(folder, { recursive: true, encoding: 'utf8' })
    .filter((name) => statSync(join(folder, name)).isFile())
    .map((name) => name.split(sep).join('/'))
}

/**
 * The family each `@font-face` rule in `css` declares, in order; a rule
 * whose family cannot be read gives none, so it is never taken for a pack's.
 *
 * @param {string} css a stylesheet, or text holding one
 * @returns {string[]} the families
 */
export function faceFamilies(css) {
  return [...css.matchAll(/@font-face\s*\{([^}]*)\}/gi)].flatMap(([, body = '']) => {
    const family = /(?:^|[;{\s])font-family\s*:\s*(?:"([^"]+)"|'([^']+)'|([^;"'}]+))/i.exec(body)
    const value = family ? (family[1] ?? family[2] ?? family[3] ?? '').trim() : ''
    return value === '' ? [] : [value]
  })
}

/** White and black, in every pack's palette and no one's mark. */
const NO_ONES = ['#ffffff', '#000000']

/**
 * A colour written as CSS writes hex, `#rgb`, `#rgba`, `#rrggbb` or
 * `#rrggbbaa`, as its six lowercase digits, its alpha aside: a translucent
 * colour is still the colour, as a minifier writes `rgb(… / 50%)`, with an
 * alpha byte. Undefined for any other length.
 *
 * @param {string} hex the digits, without `#`
 * @returns {string | undefined} the colour, `#rrggbb`
 */
export function colour(hex) {
  const digits = hex.toLowerCase()
  const long = digits.length === 3 || digits.length === 4 ? [...digits].map((d) => d + d).join('') : digits
  return long.length === 6 || long.length === 8 ? `#${long.slice(0, 6)}` : undefined
}

/**
 * A pack's marks, read from its folder alone, never from a build.
 *
 * @typedef {object} PackMarks
 * @property {string} id the pack's id
 * @property {string[]} words its organisation's name and its words
 * @property {string} prefix its palette's own prefix, `--<id>-`
 * @property {string[]} colours its palette's colours (its `--<id>-*` tokens' hex values, alpha aside), white and black aside
 * @property {string[]} faces the families its `@font-face` rules declare, lowercase
 * @property {{ name: string, bytes: Buffer }[]} assets its asset files, by their path in `assets/`
 */

/**
 * The marks of the pack `id`, from its folder alone: `pack.json`'s name and
 * words, the prefix `--<id>-`, the hex values of the `--<id>-*` tokens and the
 * `@font-face` families its two stylesheets declare (white and black aside),
 * and the files in its `assets/` (an empty file is no mark).
 *
 * @param {string} id the pack's id
 * @param {string} [brands] the packs' folder
 * @returns {PackMarks} its marks
 */
export function packMarks(id, brands = BRANDS) {
  const { name, words } = readPack(id, brands)
  // Comments aside: a palette's colour is a declared one.
  const css = ['tokens.css', 'typeface.css']
    .map((file) => readFileSync(join(brands, id, file), 'utf8').replace(/\/\*[\s\S]*?\*\//g, ''))
    .join('\n')
  const prefix = `--${id}-`
  /** @type {Set<string>} */
  const colours = new Set()
  const escaped = prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  for (const [, hex = ''] of css.matchAll(new RegExp(`${escaped}[\\w-]*\\s*:\\s*#([0-9a-f]{3,8})(?![0-9a-z])`, 'gi'))) {
    const c = colour(hex)
    if (c && !NO_ONES.includes(c)) colours.add(c)
  }
  const folder = join(brands, id, 'assets')
  const assets = existsSync(folder)
    ? assetFiles(folder)
        .map((file) => ({ name: file, bytes: readFileSync(join(folder, file)) }))
        .filter((asset) => asset.bytes.length > 0)
    : []
  return {
    id,
    words: [...(name === null ? [] : [name]), ...words],
    prefix,
    colours: [...colours].sort(),
    faces: [...new Set(faceFamilies(css).map((family) => family.toLowerCase()))],
    assets,
  }
}
