// The lobbies' pages, rendered at build time (UVT-8, UVT-11). lobby/Lobby.tsx
// is the markup's one source, with its config and words beside it in lobby/:
// TypeScript compiles each module for React's automatic runtime, in memory, and
// react-dom/server renders the component to static HTML. The page's one script,
// inline, is lobby/page-script.ts's own source with this lobby's words in every
// language; without it the page stays in English. The page is one file: Carbon's tokens, the brand's tokens, Lora Bold
// with its licence, the page kit's styles and the lobby's own are inlined in one style
// element, the white logo drawn inline as one path. One edition for one home is built at
// a time (lobby/tools.ts). Nothing is written in the checkout: the deploy
// workflow gathers the staff lobby for the preview with
// `node scripts/build-lobby.mjs _site --edition staff --home preview`, and the
// accessibility gate serves a fresh build from the system's temporary folder
// (scripts/serve-lobby.mjs). The type check is tsc's, in check:root.
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import vm from 'node:vm'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { compile } from 'sass'
import ts from 'typescript'

/** The lobby's one source. */
export const LOBBY_SOURCE = fileURLToPath(new URL('../lobby/Lobby.tsx', import.meta.url))

/** The lobby's config: its tools, addresses and homes. */
export const LOBBY_CONFIG = fileURLToPath(new URL('../lobby/tools.ts', import.meta.url))

/** What the page starts with: React renders from `<html>` down. */
export const DOCTYPE = '<!doctype html>\n'

/** The files the page inlines, each from where it lives in the repository. */
export const ASSETS = {
  carbon: fileURLToPath(new URL('../shared/styles/tokens.carbon.css', import.meta.url)),
  brand: fileURLToPath(new URL('../shared/brand/uon/tokens.css', import.meta.url)),
  font: fileURLToPath(new URL('../shared/brand/uon/assets/lora-bold.woff2', import.meta.url)),
  licence: fileURLToPath(new URL('../shared/brand/uon/assets/OFL.txt', import.meta.url)),
  logo: fileURLToPath(new URL('../shared/brand/uon/assets/logo.svg', import.meta.url)),
  kit: fileURLToPath(new URL('../lobby/kit.scss', import.meta.url)),
  lobby: fileURLToPath(new URL('../lobby/lobby.css', import.meta.url)),
}

/** The relative module paths a lobby module may import, tried in order. */
const EXTENSIONS = ['.ts', '.tsx']

/**
 * A TSX or TS module's exports: TypeScript compiles it to CommonJS in memory
 * (types stripped, JSX for the `react-jsx` runtime, as the root's app layer
 * sets it). A relative import is another lobby module, compiled the same way
 * and resolved from the folder of `resolveFrom`; any other import resolves
 * from `resolveFrom` as Node's require does. `resolveFrom` is the module's own
 * path unless a test's copy lies outside the checkout. A syntax error is
 * refused, and a module that fails to compile or throws as it runs leaves no
 * entry in `loaded`, so a later load runs it again rather than taking what it
 * exported before it failed.
 *
 * @param {string} file the module
 * @param {string} [resolveFrom] the path its imports resolve from
 * @param {Map<string, Record<string, unknown>>} [loaded] the modules compiled so far, each once
 * @returns {Record<string, unknown>} its exports
 */
export function loadTsx(file, resolveFrom = file, loaded = new Map()) {
  const done = loaded.get(file)
  if (done) return done
  const { outputText, diagnostics = [] } = ts.transpileModule(readFileSync(file, 'utf8'), {
    fileName: file,
    reportDiagnostics: true,
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      jsx: ts.JsxEmit.ReactJSX,
    },
  })
  if (diagnostics.length) {
    const text = diagnostics.map((d) => ts.flattenDiagnosticMessageText(d.messageText, '\n'))
    throw new Error(`${file}: ${text.join('; ')}`)
  }
  /** @type {{ exports: Record<string, unknown> }} */
  const module = { exports: {} }
  const nodeRequire = createRequire(resolveFrom)
  /** @param {string} specifier */
  const require = (specifier) => {
    if (!specifier.startsWith('.')) return nodeRequire(specifier)
    const base = resolve(dirname(resolveFrom), specifier)
    for (const extension of EXTENSIONS) {
      const candidate = `${base}${extension}`
      try {
        readFileSync(candidate)
      } catch {
        continue
      }
      return loadTsx(candidate, candidate, loaded)
    }
    throw new Error(`${file}: cannot find the lobby module ${specifier}`)
  }
  try {
    const body = vm.compileFunction(outputText, ['require', 'module', 'exports'], { filename: file })
    // Entered before it runs, so a module that imports this one, in a cycle, takes its exports so far.
    loaded.set(file, module.exports)
    body(require, module, module.exports)
  } catch (error) {
    loaded.delete(file)
    throw error
  }
  return module.exports
}

/**
 * The lobby's editions and the homes each is built for, read from its config.
 *
 * @param {string} [config] the config module
 * @returns {Record<string, readonly string[]>} each edition's homes
 */
export function editionHomes(config = LOBBY_CONFIG) {
  const homes = loadTsx(config).EDITION_HOMES
  if (!homes || typeof homes !== 'object') throw new Error(`${config} exports no EDITION_HOMES`)
  return /** @type {Record<string, readonly string[]>} */ (homes)
}

/**
 * Refuses text that would end the style element it is inlined in, or, inside
 * a comment, the comment.
 *
 * @param {string} name what the text is, for the message
 * @param {string} text the text
 * @param {boolean} [comment] whether it is to sit inside a CSS comment
 * @returns {string} the text, unchanged
 */
const inlined = (name, text, comment = false) => {
  if (/<\//.test(text)) throw new Error(`${name} holds "</", which would end the page's style element`)
  if (comment && text.includes('*/')) throw new Error(`${name} holds "*/", which would end its comment`)
  return text
}

/**
 * The page's whole style sheet: Carbon's tokens, then the brand's, then Lora
 * Bold as a `data:` URL under its licence, then the page kit's styles, compiled
 * from Sass (UVT-26), then the lobby's own, which win at equal weight.
 * The licence travels with the font, as the SIL Open Font License asks.
 *
 * @param {typeof ASSETS} [assets] where each file lives
 * @returns {string} the style sheet
 */
export function lobbyStyles(assets = ASSETS) {
  const font = readFileSync(assets.font).toString('base64')
  const licence = readFileSync(assets.licence, 'utf8').trim()
  return [
    inlined('the Carbon tokens', readFileSync(assets.carbon, 'utf8').trim()),
    inlined('the brand tokens', readFileSync(assets.brand, 'utf8').trim()),
    `/*\n * Lora Bold, the brand's heading face, embedded below under its licence:\n *\n${inlined('the font licence', licence, true)}\n */\n@font-face {\n  font-family: 'Lora';\n  font-weight: 700;\n  font-display: swap;\n  src: url('data:font/woff2;base64,${font}') format('woff2');\n}`,
    inlined('the page kit styles', compile(assets.kit, { charset: false }).css.trim()),
    inlined('the lobby styles', readFileSync(assets.lobby, 'utf8').trim()),
  ].join('\n\n')
}

/**
 * The SHA-256 of the one logo file whose one-path drawing was checked against
 * the file's own render, at five times the size, and found apart by
 * antialiasing alone (UVT-11's Notes). A file with other bytes is refused
 * until its drawing is checked the same way and this digest replaced.
 */
export const LOGO_SHA256 = '956f2d19136400bcd8b391a921c4256a117dd7c16179cb97c7f0025afb763549'

/** The `<svg>` attributes the drawing keeps or may drop: its size, its view box, no fill of its own, its namespace. */
const LOGO_ROOT = /^<svg width="[\d.]+" height="[\d.]+" viewBox="([\d. ]+)" fill="none" xmlns="http:\/\/www\.w3\.org\/2000\/svg">/

/**
 * The white logo as one path, to draw inline: the file's shapes, every one
 * white and none transformed, joined in their order under the even-odd rule,
 * which keeps the crest's cut-outs and fills the castle within them. The page
 * draws it in the band's text colour, white on the blue, so the accessibility
 * gate can measure it (1.4.11), as it cannot an image. Joining shapes under
 * one rule can change what they draw, so only the checked file is drawn
 * (`LOGO_SHA256`); and for a new file, before its check, anything this
 * drawing would drop or change is refused: a root attribute but its size, view
 * box, `fill="none"` and namespace, another fill, a fill or clip rule but
 * even-odd, a transform, a group, a style or a painted shape that is not a path.
 *
 * @param {typeof ASSETS} [assets] where each file lives
 * @param {string} [audited] the SHA-256 of the file whose drawing was checked
 * @returns {{ viewBox: string, path: string }} the logo's view box and its one path
 */
export function lobbyLogo(assets = ASSETS, audited = LOGO_SHA256) {
  const bytes = readFileSync(assets.logo)
  const digest = createHash('sha256').update(bytes).digest('hex')
  if (digest !== audited) {
    throw new Error(`${assets.logo}: not the logo whose one-path drawing was checked (SHA-256 ${digest}); check its drawing against the file, then replace LOGO_SHA256`)
  }
  const svg = bytes.toString('utf8')
  const viewBox = svg.match(LOGO_ROOT)?.[1]
  if (!viewBox) throw new Error(`${assets.logo}: its <svg> holds more than its size, viewBox, fill="none" and namespace, or lacks one`)
  const elements = [...svg.matchAll(/<([a-zA-Z]+)\b([^>]*)>/g)].slice(1)
  /** @type {string[]} */
  const paths = []
  for (const [whole, name, attributes] of elements) {
    // The file's one rectangle is its frame, unpainted: its empty fill falls back to the svg's "none".
    if (name === 'rect' && /\sfill=""/.test(attributes) && !/\s(stroke|style|class|transform)=/.test(attributes)) continue
    const d = attributes.match(/\sd="([^"]+)"/)?.[1]
    const others = attributes.replace(/\s(d|fill|fill-rule|clip-rule)="[^"]*"/g, '').replace(/\/$/, '').trim()
    const rules = [...attributes.matchAll(/\s(?:fill-rule|clip-rule)="([^"]*)"/g)].map((m) => m[1])
    if (name !== 'path' || !d || !/\sfill="white"/.test(attributes) || others || rules.some((r) => r !== 'evenodd')) {
      throw new Error(`${assets.logo}: cannot draw ${whole.slice(0, 60)} as part of one white path`)
    }
    paths.push(d)
  }
  if (!paths.length) throw new Error(`${assets.logo}: no path to draw`)
  return { viewBox, path: paths.join(' ') }
}

/**
 * Refuses an edition or a home the config does not pair: the student lobby is
 * built for Xerte only.
 *
 * @param {string} edition the edition
 * @param {string} home the home
 * @returns {void}
 */
const checkTarget = (edition, home) => {
  const homes = editionHomes()
  if (!Object.hasOwn(homes, edition)) throw new Error(`no such lobby: ${edition}`)
  if (!homes[edition]?.includes(home)) throw new Error(`the ${edition} lobby is not built for ${home}`)
}

/**
 * A lobby's page: the doctype and the static render of the source's `Lobby`
 * component for one edition and one home.
 *
 * @param {{ edition: string, home: string }} target the edition and the home
 * @param {string} [file] the TSX source
 * @param {string} [resolveFrom] the path its imports resolve from
 * @returns {string} the page
 */
export function renderLobby({ edition, home }, file = LOBBY_SOURCE, resolveFrom = file) {
  checkTarget(edition, home)
  const { Lobby } = loadTsx(file, resolveFrom)
  if (typeof Lobby !== 'function') throw new Error(`${file} exports no Lobby component`)
  const component = /** @type {import('react').FunctionComponent<Record<string, unknown>>} */ (Lobby)
  const props = { edition, home, styles: lobbyStyles(), logo: lobbyLogo() }
  return `${DOCTYPE}${renderToStaticMarkup(createElement(component, props))}\n`
}

/**
 * Writes a lobby's page to `<outDir>/index.html`, making the folder; returns the file's path.
 *
 * @param {string} outDir the folder to write into
 * @param {{ edition: string, home: string }} target the edition and the home
 * @param {string} [file] the TSX source
 * @returns {string} the page's path
 */
export function buildLobby(outDir, target, file = LOBBY_SOURCE) {
  const page = renderLobby(target, file)
  mkdirSync(outDir, { recursive: true })
  const out = join(outDir, 'index.html')
  writeFileSync(out, page)
  return out
}

/**
 * The command's arguments: the folder, then `--edition` and `--home`, each
 * once; anything else is null.
 *
 * @param {string[]} args the arguments after the script
 * @returns {{ outDir: string, edition: string, home: string } | null} what was asked
 */
export function parseArgs(args) {
  const [outDir, ...rest] = args
  if (!outDir || outDir.startsWith('--') || rest.length !== 4) return null
  /** @type {Record<string, string>} */
  const flags = {}
  for (let i = 0; i < rest.length; i += 2) {
    const [flag, value] = [rest[i], rest[i + 1]]
    if ((flag !== '--edition' && flag !== '--home') || !value || value.startsWith('--')) return null
    if (Object.hasOwn(flags, flag)) return null
    flags[flag] = value
  }
  const edition = flags['--edition']
  const home = flags['--home']
  return edition && home ? { outDir, edition, home } : null
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const asked = parseArgs(process.argv.slice(2))
  if (!asked) {
    console.error('usage: node scripts/build-lobby.mjs <out-dir> --edition <staff|student> --home <preview|xerte>')
    process.exit(2)
  }
  try {
    const out = buildLobby(resolve(asked.outDir), asked)
    console.log(`build-lobby: wrote the ${asked.edition} lobby for ${asked.home}: ${out}`)
  } catch (/** @type {unknown} */ error) {
    console.error(`build-lobby: ${error instanceof Error ? error.message : String(error)}`)
    process.exit(1)
  }
}
