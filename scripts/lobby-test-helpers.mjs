// What the lobby's tests share (UVT-11): their own loader for the lobby's
// modules, the config and words it reads, and the search for the staff side.
// They are named here, not taken from the builder or the packager, so a
// mistake in either is not shared by the tests that check them.
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'
import { ASSETS } from './build-lobby.mjs'

/** The lobby's folder, named here. */
export const LOBBY = fileURLToPath(new URL('../lobby/', import.meta.url))

/**
 * The tests' own loader: a lobby module compiled for React's automatic
 * runtime and run as CommonJS, at the language level the builder compiles to,
 * so a function's source reads the same; a relative import is a TypeScript
 * module beside the one importing it, in lobby/ or shared/.
 *
 * @param {string} file the module
 * @param {string} [from] the path its imports resolve from
 * @param {Map<string, any>} [seen] the modules run so far
 * @returns {any} its exports
 */
export const load = (file, from = file, seen = new Map()) => {
  if (seen.has(file)) return seen.get(file)
  const { outputText } = ts.transpileModule(readFileSync(file, 'utf8'), {
    fileName: file,
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
  })
  const module = { exports: {} }
  seen.set(file, module.exports)
  const node = createRequire(from)
  /** @param {string} id */
  const require = (id) => (id.startsWith('.') ? load(resolve(dirname(file), `${id}.ts`), undefined, seen) : node(id))
  new Function('require', 'module', 'exports', outputText)(require, module, module.exports)
  return module.exports
}

export const CONFIG = load(join(LOBBY, 'tools.ts'))
export const { WORDS } = load(join(LOBBY, 'words.ts'))

/**
 * Text as React writes it into a page.
 *
 * @param {string} text the text
 * @returns {string} the text escaped
 */
export const escaped = (text) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#x27;')

/**
 * Every string in a value, however deep.
 *
 * @param {unknown} value the value
 * @returns {string[]} its strings
 */
export const strings = (value) =>
  typeof value === 'string' ? [value] : value && typeof value === 'object' ? Object.values(value).flatMap(strings) : []

/** The words only the staff lobby shows, in every language: its own, less any the student lobby or every lobby also shows. */
export const STAFF_ONLY = (() => {
  const languages = Object.values(WORDS)
  const elsewhere = new Set(languages.flatMap((words) => [...strings(words.student), ...strings(words.common)]))
  return [...new Set(languages.flatMap((words) => strings(words.staff)))].filter((s) => !elsewhere.has(s))
})()

/** The staff side's addresses: the staff Finisher's on each home, the staff lobby's own and its help link. */
export const STAFF_ADDRESSES = [CONFIG.TOOLS.finisherStaff.href.preview, CONFIG.TOOLS.finisherStaff.href.xerte, CONFIG.LOBBY_ADDRESSES.staff, CONFIG.HELP_LINKS.staff]

/** The inlined font, the one part of a page that is not text: base64, where any word may turn up by chance. */
export const FONT = `data:font/woff2;base64,${readFileSync(ASSETS.font).toString('base64')}`

/**
 * Whatever of the staff side a page names, anywhere in its text, quoted or not:
 * in a comment, a style, a word or an attribute. Only the font is left out.
 *
 * @param {string} page the page
 * @returns {string[]} what it names
 */
export const staffNamed = (page) => {
  const text = page.replace(FONT, '')
  return [
    ...STAFF_ONLY.filter((s) => text.includes(s) || text.includes(escaped(s))),
    ...STAFF_ADDRESSES.filter((a) => text.includes(a) || text.includes(escaped(a))),
    ...(text.match(/staff|kakitangan|教职员工|play_56624|play_57302|teams\.microsoft\.com/gi) ?? []),
  ]
}
