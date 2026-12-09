/**
 * The brand packs and the build's choice of one (VNG-2): the rules' Always,
 * "Brands are packs under `brands/<id>/`, chosen at build time". Read by
 * `vite.config.ts`, which points the `@brand` alias at the chosen pack and
 * injects its data, and by `scripts/check-build.mjs`, which builds every pack
 * and holds the neutral build to carry nothing of any other.
 *
 * Every folder under `brands/` is a pack and holds a `pack.json` and a
 * `tokens.css`; one missing either stops the build and the check, so a pack
 * cannot drop out of the check by losing its manifest. Vite's mode picks the
 * pack, as the Finisher's VH-129 picks its edition: Vite's own modes take the
 * neutral pack, so a plain build, the dev server, the tests and the deploy
 * workflow stay neutral; any other mode must be a pack's folder name, or the
 * build stops. Nothing here names a brand but the neutral default.
 */

import { readFileSync, readdirSync, statSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

/** This tool's packs' folder. */
export const BRANDS = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'brands')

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
 * `pack.json` or `tokens.css`.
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
    if (RESERVED.includes(id)) throw new Error(`brands/${id}/ is named as a Vite mode, which no pack can be: ${RESERVED.join(', ')}`)
    for (const file of ['pack.json', 'tokens.css']) {
      if (!statSync(join(folder, id, file), { throwIfNoEntry: false })?.isFile()) {
        throw new Error(`brands/${id}/ has no ${file}: every folder under brands/ is a pack`)
      }
    }
  }
  if (!ids.includes(NEUTRAL)) throw new Error(`brands/ has no ${NEUTRAL} pack`)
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
  const where = `brands/${id}/pack.json`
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
