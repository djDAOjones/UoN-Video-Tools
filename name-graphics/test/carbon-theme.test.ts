/**
 * The Carbon theme on the neutral pack's tokens (VNG-15). The brand pack owns
 * colour and typeface (the rules' Always): Carbon takes them from the pack,
 * never the reverse. The invariant, read from `src/ui/theme.scss` compiled by
 * the Sass the build uses: the tokens the page's components draw with are
 * emitted as the pack's roles this file pins, independently of the theme; each
 * other token the theme's map gives, as Sass evaluates the map, is emitted as
 * one of the pack's colour roles (a colour token the pack assigns again for
 * the dark scheme); each in every rule and context but an at-rule that applies
 * only with forced colours active, and declared on `:root` and on the header
 * band outside any query, so in both schemes; the page's own stylesheets hold
 * no colour of their own, named colours included, and set no token the pack
 * owns (its faces among them); the pack's tokens name no Carbon token; every
 * face Carbon sets is the pack's, and no IBM Plex face is declared or named.
 * The pack's pairs are measured by `test/contrast.test.ts`; the rendered page
 * in light and dark is to be measured by `npm run a11y`, VNG-15's next step.
 */

import { readdirSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { compile, compileString } from 'sass'
import { describe, expect, it } from 'vitest'

import { contrast, packTokens, resolve, tokensOf, withoutComments, type PackTokens } from '../../shared/brand/pack-tokens'
import { NEUTRAL, packIds } from '../../shared/brand/packs.mjs'

const folder = join(dirname(fileURLToPath(import.meta.url)), '..')
const read = (path: string) => readFileSync(join(folder, path), 'utf8')
const uncommented = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')

// Carbon's Sass, found as Vite finds it, from the root's one install.
const modules = join(dirname(createRequire(import.meta.url).resolve('@carbon/react/package.json')), '..', '..')
const sassOptions = { loadPaths: [modules], quietDeps: true }
const themeSource = read('src/ui/theme.scss')
const compiled = compile(join(folder, 'src/ui/theme.scss'), sassOptions).css

/** A colour written as a literal: a hex colour or a colour function. */
const COLOUR = /#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color|color-mix|light-dark)\(/i

/** One value given to a custom property: the rule's selectors and the at-rules around it. */
interface Declaration {
  token: string
  value: string
  selectors: string[]
  context: string[]
}

/**
 * The media queries known to apply only when forced colours are active: the
 * one Carbon emits (its legacy `-ms-high-contrast` branch is the same mode in
 * the browser that knew it) and the plain one. Any other form is not exempt.
 */
const FORCED_ONLY = new Set(['@media screen and (-ms-high-contrast: active), (forced-colors: active)', '@media (forced-colors: active)'])
const forcedOnly = (prelude: string) => FORCED_ONLY.has(prelude.replace(/\s+/g, ' ').trim())

/** One style rule of compiled CSS, in source order: its selectors, the at-rules around it, and its declarations' text. */
interface Rule {
  selectors: string[]
  context: string[]
  body: string
}

/**
 * Every style rule in `css`, in source order, at the top level or inside any
 * at-rule (a `prefers-color-scheme` block included). The one context left out
 * is an at-rule that applies only with forced colours active: it assigns
 * system colours, as it should, and is not the theme.
 */
function rules(css: string): Rule[] {
  const text = css.replace(/\/\*[\s\S]*?\*\//g, '')
  const found: Rule[] = []
  const preludes: string[] = []
  let start = 0
  for (let index = 0; index < text.length; index++) {
    const char = text[index]
    if (char === '{') {
      const before = text.slice(start, index)
      preludes.push(before.slice(before.lastIndexOf(';') + 1).trim())
      start = index + 1
    } else if (char === '}') {
      const prelude = preludes.pop()
      if (prelude === undefined) throw new Error(`unbalanced CSS at ${index}`)
      const context = [...preludes]
      if (![...context, prelude].some(forcedOnly) && !prelude.startsWith('@')) {
        found.push({ selectors: prelude.split(',').map((s) => s.trim()), context, body: text.slice(start, index) })
      }
      start = index + 1
    }
  }
  if (preludes.length > 0) throw new Error('unbalanced CSS at the end')
  return found
}

/** Every value given to each custom property in `css`, as `rules` reads it, by name without its leading `--`. */
function customProperties(css: string): Declaration[] {
  return rules(css).flatMap(({ selectors, context, body }) =>
    [...body.matchAll(/--([a-z0-9-]+)\s*:\s*([^;]+)(?:;|$)/g)].map(([, token = '', value = '']) => ({ token, value: value.trim(), selectors, context })),
  )
}

/** The `color-scheme` the root ends with: the last one given by a rule whose selectors hold `:root`, outside any at-rule. */
function rootScheme(css: string): string | undefined {
  const given = rules(css)
    .filter((r) => r.selectors.includes(':root') && r.context.length === 0)
    .flatMap((r) => [...r.body.matchAll(/(?:^|[;\s])color-scheme\s*:\s*([^;]+)/g)].map(([, scheme = '']) => scheme.trim()))
  return given.at(-1)
}

/** Every value given to each `--cds-*` token, as `customProperties`, by Carbon's token name. */
function declarations(css: string): Declaration[] {
  return customProperties(css)
    .filter((d) => d.token.startsWith('cds-'))
    .map((d) => ({ ...d, token: d.token.slice('cds-'.length) }))
}

/**
 * The Carbon tokens the page takes from the pack, and the pack's role each
 * must be, pinned here apart from the theme, so that one taken for another,
 * though a colour role too, is found (VNG-24): the whole of the theme's map.
 * The pairs they make are measured by `../shared/brand/contrast.test.ts`, and
 * by `PAIRS` below.
 */
const DRAWN: Record<string, string> = {
  background: '--layer-00',
  'layer-01': '--layer-01',
  'layer-02': '--layer-02',
  'layer-03': '--layer-01',
  'field-01': '--layer-01',
  'field-02': '--layer-02',
  'field-03': '--layer-01',
  'layer-active-01': '--layer-active',
  'layer-active-02': '--layer-active',
  'layer-active-03': '--layer-active',
  'text-primary': '--text-primary',
  'text-secondary': '--text-secondary',
  'text-helper': '--text-secondary',
  'text-placeholder': '--text-secondary',
  'text-on-color': '--text-on-interactive',
  'text-inverse': '--text-on-interactive',
  'text-error': '--support-error',
  'icon-primary': '--text-primary',
  'icon-secondary': '--text-secondary',
  'icon-on-color': '--text-on-interactive',
  'icon-inverse': '--text-on-interactive',
  'link-primary': '--interactive',
  'link-primary-hover': '--interactive-hover',
  'link-secondary': '--interactive',
  'link-visited': '--interactive',
  'link-inverse': '--text-on-interactive',
  interactive: '--interactive',
  'background-inverse': '--interactive',
  'background-inverse-hover': '--interactive-hover',
  'border-interactive': '--interactive',
  'border-subtle-00': '--border-subtle',
  'border-subtle-01': '--border-subtle',
  'border-subtle-02': '--border-subtle',
  'border-subtle-03': '--border-subtle',
  'border-strong-01': '--border-strong',
  'border-strong-02': '--border-strong',
  'border-strong-03': '--border-strong',
  'border-tile-01': '--border-subtle',
  'border-tile-02': '--border-subtle',
  'border-tile-03': '--border-subtle',
  'border-inverse': '--border-strong',
  'border-disabled': '--border-divider',
  focus: '--focus',
  'focus-inset': '--layer-01',
  'support-error': '--support-error',
  'support-success': '--support-success',
  'support-warning': '--support-warning',
}

/** Carbon's buttons, whose tokens the theme gives beside its map, over Carbon's own blue (VNG-6): the pack's role each must end as. */
const BUTTONS: Record<string, string> = {
  'button-primary': '--interactive',
  'button-primary-hover': '--interactive-hover',
  'button-primary-active': '--interactive-active',
  'button-tertiary': '--interactive',
  'button-tertiary-hover': '--interactive-hover',
  'button-tertiary-active': '--interactive-active',
}

/**
 * Every value `css` gives the colours of a progress bar still running: its
 * fill, its track, and the token Carbon hands the track for the layer it
 * stands on. A finished or failed bar, which the page never shows, is left out.
 */
function progressBar(css: string): { fill: string[]; track: string[]; layered: string[] } {
  const running = rules(css).filter((r) => !r.selectors.every((s) => /--(?:finished|error)\b/.test(s)))
  const given = (part: string, property: RegExp) => {
    const own = running.filter((r) => r.selectors.some((s) => s.endsWith(`.cds--progress-bar__${part}`)))
    return [...new Set(own.flatMap((r) => [...r.body.matchAll(property)].map(([, value = '']) => value.trim())))]
  }
  return {
    fill: given('bar', /(?:^|[;\s])(?:background(?:-color)?|color)\s*:\s*([^;]+)/g),
    track: given('track', /(?:^|[;\s])background(?:-color)?\s*:\s*([^;]+)/g),
    layered: [...new Set(customProperties(css).filter((d) => d.token === 'cds-border-subtle').map((d) => d.value))].sort(),
  }
}

/** The entries of a Sass map's body, split at its own commas, never at one inside a value's brackets. */
function entries(body: string): Array<{ token: string; value: string }> {
  const parts: string[] = []
  let depth = 0
  let start = 0
  for (let index = 0; index < body.length; index++) {
    const char = body[index]
    if (char === '(') depth++
    else if (char === ')') depth--
    else if (char === ',' && depth === 0) {
      parts.push(body.slice(start, index))
      start = index + 1
    }
  }
  parts.push(body.slice(start))
  return parts
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => ({ token: part.slice(0, part.indexOf(':')).trim(), value: part.slice(part.indexOf(':') + 1).trim() }))
}

/**
 * The theme's map, `$pack-roles`, as Sass evaluates it, comments and all: each
 * Carbon token and its value, with the one custom property the value names
 * when it is exactly `var(--role)`, else ''.
 */
function packRoles(scss: string): Array<{ token: string; value: string; role: string }> {
  let inspected = ''
  compileString(`${scss}\n@debug $pack-roles;`, { ...sassOptions, logger: { debug: (message: string) => (inspected = message) } })
  const body = inspected.trim().replace(/^\(/, '').replace(/\)$/, '')
  return entries(body).map(({ token, value }) => ({
    token: token.replace(/^(['"])(.*)\1$/, '$2'),
    value,
    role: /^var\((--[a-z0-9-]+)\)$/.exec(value)?.[1] ?? '',
  }))
}

const mapped = packRoles(themeSource)

/**
 * The pack's tokens and the shared ones (the Carbon tokens' status colours among them), every value of each: the
 * neutral pack's for the regressions below, every pack's for what the theme must hold in each (VNG-2).
 */
const packCss = read(`../shared/brand/${NEUTRAL}/tokens.css`)
const sharedCss = read('../shared/styles/tokens.carbon.css')
const packs = packIds().map((id) => ({ id, css: read(`../shared/brand/${id}/tokens.css`) }))
const packDeclarations = packs.flatMap(({ css }) => customProperties(css))
const tokenDeclarations = [...customProperties(sharedCss), ...packDeclarations]

/** The tokens every one of whose values is a colour: a colour literal, or exactly var() of another such token. */
function colourTokensIn(declared: Declaration[]): Set<string> {
  const colours = new Set<string>()
  for (let grew = true; grew; ) {
    grew = false
    for (const token of new Set(declared.map((d) => d.token))) {
      if (colours.has(token)) continue
      const values = declared.filter((d) => d.token === token).map((d) => d.value)
      const colour = (value: string) => COLOUR.test(value) || colours.has(/^var\(--([a-z0-9-]+)\)$/.exec(value)?.[1] ?? '')
      if (values.every(colour)) {
        colours.add(token)
        grew = true
      }
    }
  }
  return colours
}

/**
 * A pack's colour roles: the colour tokens declared on the unconditional
 * `:root` (by the pack or the shared tokens), so defined in the light scheme,
 * and assigned again by the pack for the dark scheme, so each follows it. A
 * palette grey, the same in both, a length, and a role defined in one scheme
 * alone are not.
 */
function colourRolesIn(shared: Declaration[], pack: Declaration[]): Set<string> {
  const declared = [...shared, ...pack]
  const colours = colourTokensIn(declared)
  const onRoot = new Set(declared.filter((d) => d.selectors.includes(':root') && d.context.length === 0).map((d) => d.token))
  const dark = pack.filter((d) => d.context.some((c) => /prefers-color-scheme:\s*dark/.test(c)))
  return new Set(dark.filter((d) => colours.has(d.token) && onRoot.has(d.token)).map((d) => `--${d.token}`))
}

/** Every token the packs' own reader finds, in any context, by name without its leading `--`. */
function namesRead({ light, dark, darkTokens, bandTokens }: PackTokens): string[] {
  return [light, dark, darkTokens, bandTokens].flatMap(Object.keys).map((name) => name.slice(2))
}

/**
 * The tokens, a face's own aside, that name a face's token in any context a browser computes, read by the packs' own
 * reader: `:lang(zh)` may set a `--font-` token where that reader's contrast tests do not look, so a colour drawn
 * from one could turn a Chinese page's text the colour of its ground unseen.
 */
function drawnFromFaces({ light, dark, darkTokens, bandTokens }: PackTokens): string[] {
  const values = [light, dark, darkTokens, bandTokens].flatMap((tokens) => Object.entries(tokens))
  return [...new Set(values.filter(([name, value]) => !name.startsWith('--font-') && value.includes('--font-')).map(([name]) => name))]
}

const colourTokens = colourTokensIn(tokenDeclarations)
const colourRoles = colourRolesIn(customProperties(sharedCss), customProperties(packCss))

/**
 * The tokens any pack owns, its faces among them, and the shared colour tokens: the page's own styles set none of
 * them, whichever pack the build takes. With them, every token the packs' own reader finds in a pack or the shared
 * ones, colour or not, so none goes unseen for how it is written (Codex's read of VNG-24: a space before its colon).
 */
const packOwned = new Set([
  ...packDeclarations.map((d) => d.token),
  ...[...colourTokens].filter((t) => sharedCss.includes(`--${t}:`)),
  ...packs.flatMap(({ id }) => namesRead(packTokens(id))),
])

/**
 * How the declarations depart from giving `--cds-<token>` the pack role
 * `role`: the token not declared on `:root` or on the header band
 * (`.on-brand`) outside every at-rule, so in both colour schemes, or given
 * any other value in any rule or context.
 */
function departures(found: Declaration[], token: string, role: string): string[] {
  const own = found.filter((d) => d.token === token)
  const problems = [':root', '.on-brand']
    .filter((where) => !own.some((d) => d.selectors.includes(where) && d.context.length === 0))
    .map((where) => `missing on ${where}`)
  for (const d of own) {
    if (d.value === `var(${role})`) continue
    problems.push(`${d.value} on ${d.selectors.join(', ')}${d.context.length > 0 ? ` in ${d.context.join(' ')}` : ''}`)
  }
  return problems
}

/** CSS's named colours (CSS Color 4), the words that are a colour of their own. */
const NAMED_COLOURS = new Set(
  (
    'aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue blueviolet brown burlywood ' +
    'cadetblue chartreuse chocolate coral cornflowerblue cornsilk crimson cyan darkblue darkcyan darkgoldenrod darkgray ' +
    'darkgreen darkgrey darkkhaki darkmagenta darkolivegreen darkorange darkorchid darkred darksalmon darkseagreen ' +
    'darkslateblue darkslategray darkslategrey darkturquoise darkviolet deeppink deepskyblue dimgray dimgrey dodgerblue ' +
    'firebrick floralwhite forestgreen fuchsia gainsboro ghostwhite gold goldenrod gray green greenyellow grey honeydew ' +
    'hotpink indianred indigo ivory khaki lavender lavenderblush lawngreen lemonchiffon lightblue lightcoral lightcyan ' +
    'lightgoldenrodyellow lightgray lightgreen lightgrey lightpink lightsalmon lightseagreen lightskyblue lightslategray ' +
    'lightslategrey lightsteelblue lightyellow lime limegreen linen magenta maroon mediumaquamarine mediumblue ' +
    'mediumorchid mediumpurple mediumseagreen mediumslateblue mediumspringgreen mediumturquoise mediumvioletred ' +
    'midnightblue mintcream mistyrose moccasin navajowhite navy oldlace olive olivedrab orange orangered orchid ' +
    'palegoldenrod palegreen paleturquoise palevioletred papayawhip peachpuff peru pink plum powderblue purple ' +
    'rebeccapurple red rosybrown royalblue saddlebrown salmon sandybrown seagreen seashell sienna silver skyblue ' +
    'slateblue slategray slategrey snow springgreen steelblue tan teal thistle tomato turquoise violet wheat white ' +
    'whitesmoke yellow yellowgreen'
  ).split(' '),
)

/** CSS's keywords every property takes. */
const WIDE = ['inherit', 'initial', 'unset', 'revert', 'revert-layer']

/** The pack's faces: its `--font-*` tokens. */
const packFaces = new Set([...packOwned].filter((token) => token.startsWith('font-')))

/**
 * What a stylesheet of the page's own holds that is the pack's to decide: a
 * colour literal; a named colour in any value, a var()'s fallback included; a
 * face other than one of the pack's `--font-*` tokens; a token the pack owns
 * set again. The theme's map is read by `packRoles`, and Carbon's
 * configuration by its own tests.
 */
function ownStyleProblems(name: string, text: string): string[] {
  const body = uncommented(text)
    .replace(/(^|[^:])\/\/[^\n]*/g, '$1')
    .replace(/@(?:use|import|forward)\b[^;]*;/g, '')
    .replace(/\$pack-roles:\s*\([\s\S]*?\);/, '')
  const problems: string[] = []
  if (COLOUR.test(body)) problems.push(`${name} writes a colour: ${COLOUR.exec(body)?.[0] ?? ''}`)
  for (const [, property = '', value = ''] of body.matchAll(/(?:^|[;{\s])(-{0,2}[a-z][a-z0-9-]*)\s*:\s*([^;{}]+)(?=[;}])/g)) {
    if (property.startsWith('--') && packOwned.has(property.slice(2))) problems.push(`${name} sets ${property}, the pack's`)
    // A var()'s own name is a reference; its fallback is what the stylesheet writes, so it is read like the rest.
    const written = value.replace(/var\(\s*--[a-z0-9-]+/gi, ' ')
    for (const [word = ''] of written.matchAll(/(?<![\w-])[a-z][a-z-]*(?![\w(-])/gi)) {
      if (NAMED_COLOURS.has(word.toLowerCase())) problems.push(`${name}: ${property} holds ${word}`)
    }
    if (property === 'font-family' || property === 'font') {
      const faces = [...value.matchAll(/var\(\s*--([a-z0-9-]+)/gi)].map(([, token]) => token ?? '')
      const words = [...written.matchAll(/(?<![\w-])[a-z][a-z-]*(?![\w(-])/gi)].map(([word]) => word.toLowerCase())
      const kept = faces.length > 0 && faces.every((face) => packFaces.has(face)) && words.every((word) => WIDE.includes(word))
      if (!kept && !(faces.length === 0 && words.length === 1 && WIDE.includes(words[0] ?? ''))) {
        problems.push(`${name}: ${property} is not one of the pack's faces: ${value.trim()}`)
      }
    }
  }
  return problems
}

/**
 * The tokens the pack owns that a text names anywhere but as a `var()` reference, so that it may set: not one shape of
 * declaration looked for, since a browser takes more shapes than a pattern does (Codex's reads of VNG-24: a name that
 * opens with a digit). A stylesheet with an escape, which can spell any name, is refused by `withoutComments`.
 */
function ownedNamedIn(text: string, owned = packOwned): string[] {
  const named = [...text.matchAll(/(var\(\s*)?--([^\s:;,(){}[\]'"`/*!]+)/gi)]
  return [...new Set(named.filter(([, reference, token = '']) => reference === undefined && owned.has(token)).map(([, , token]) => `--${token}`))]
}

/** The page's own stylesheets: every CSS and Sass file under `src/`. */
const ownSheets = readdirSync(join(folder, 'src'), { recursive: true, encoding: 'utf8' })
  .filter((name) => /\.s?css$/.test(name))
  .sort()
  .map((name) => ({ name: `src/${name}`, text: read(`src/${name}`) }))

/** Every text of the page's own that could set a token: its stylesheets, comments out, the theme as Sass compiles it, and its code. */
const ownTexts = [
  ...ownSheets.map(({ name, text }) => ({ name, text: name.endsWith('.css') ? withoutComments(text) : uncommented(text) })),
  { name: 'the compiled theme', text: compiled },
  ...readdirSync(join(folder, 'src'), { recursive: true, encoding: 'utf8' })
    .filter((name) => /\.[cm]?[jt]sx?$/.test(name))
    .map((name) => ({ name: `src/${name}`, text: read(`src/${name}`) })),
  { name: 'index.html', text: read('index.html') },
]

/** Every `--cds-*` value the page's styles give: the compiled theme's and the plain stylesheets' alike. */
const found = [...declarations(compiled), ...ownSheets.filter((s) => s.name.endsWith('.css')).flatMap((s) => declarations(s.text))]

/**
 * The least contrast between the preview's two squares for them to be seen as squares: no standard's number, since
 * they are a backing and the words beneath say what they show. It is a little under the faintest shipped, the neutral
 * pack's grey 10 and grey 20 at 1.20:1, so one step of a palette passes and two all but equal colours do not.
 */
const SQUARES_LEAST = 1.15

/** The squares' two tokens as `css`, the page's own stylesheet, gives them: in each scheme, `--clear-square` and `--clear-ground`. */
function squaresIn(css: string): Record<'light' | 'dark', Record<string, string>> {
  const given = customProperties(css).filter((d) => d.token.startsWith('clear-') && d.selectors.join() === ':root')
  const inScheme = (context: string) => Object.fromEntries(given.filter((d) => d.context.join() === context).map((d) => [`--${d.token}`, tidy(d.value)]))
  const light = inScheme('')
  return { light, dark: { ...light, ...inScheme('@media (prefers-color-scheme: dark)') } }
}

/** Each scheme in which the preview's two squares, drawn in the pack's `tokens`, are too near one colour to tell apart. */
function squaresLost(tokens: PackTokens, css: string): string[] {
  const squares = squaresIn(css)
  return (['light', 'dark'] as const).flatMap((scheme) => {
    const all = { ...tokens[scheme], ...squares[scheme] }
    const [square, ground] = [resolve(all, '--clear-square'), resolve(all, '--clear-ground')]
    // Asked this way round, a colour that cannot be read is no contrast, so lost.
    return contrast(square, ground) >= SQUARES_LEAST ? [] : [`${scheme}: ${square} on ${ground}`]
  })
}

const pageCss = read('src/styles/app.css')

/**
 * The pairs this page draws that the packs' shared contrast test does not measure, and the least contrast of each: a
 * button's three fills told apart (UI-STANDARDS.md, Operable; the least is no standard's, a little under the faintest
 * shipped, 1.13:1), and the preview's frame and a field's edge on the grounds they stand on (WCAG 1.4.11).
 */
const PAIRS: ReadonlyArray<readonly [string, string, number]> = [
  ['--interactive-hover', '--interactive', 1.1],
  ['--interactive-hover', '--interactive-active', 1.1],
  ['--interactive-active', '--interactive', 1.1],
  ['--border-strong', '--layer-00', 3],
  ['--border-strong', '--layer-02', 3],
]

/** Each of `PAIRS` a pack's tokens hold too near one colour, in each scheme. */
function pairsLost(tokens: PackTokens): string[] {
  return (['light', 'dark'] as const).flatMap((scheme) =>
    PAIRS.flatMap(([a, b, least]) => {
      const ratio = contrast(resolve(tokens[scheme], a), resolve(tokens[scheme], b))
      return ratio >= least ? [] : [`${scheme}: ${a} on ${b}, ${ratio.toFixed(2)}:1`]
    }),
  )
}

/** The neutral pack's stylesheet with the value it gives `token` in one place, counted from none, replaced, however it is written now. */
function given(token: string, place: number, value: string): string {
  let seen = 0
  const css = packCss.replace(new RegExp(`(\\s${token}\\s*:)[^;]*;`, 'g'), (whole, name: string) => (seen++ === place ? `${name} ${value};` : whole))
  if (seen <= place) throw new Error(`the pack gives ${token} ${seen} values`)
  return css
}

/** Whether a text refers to a colour: one of the pack's, one of the preview's squares, or any token of Carbon's, which may stand for one. */
const namesColour = (text: string) => [...text.matchAll(/var\(\s*--([a-z0-9-]+)/gi)].some(([, token = '']) => colourTokens.has(token) || /^(?:clear|cds)-/.test(token))

/** A value with its white space as it is usually written, so that `var( --x )` and `var(--x)` compare alike. */
const tidy = (value: string) => value.trim().replace(/[ \t\n\r\f]+/g, ' ').replace(/\( | \)/g, (space) => space.trim())

/** Every declaration in a plain stylesheet that draws with a colour, with its rule's selectors. */
function coloursUsed(css: string): string[] {
  return rules(css).flatMap(({ selectors, body }) =>
    [...body.matchAll(/([^\s:;{}]+)\s*:\s*([^;]+)/g)].filter(([, , value = '']) => namesColour(value)).map(([, property, value = '']) => `${selectors.join(', ')} { ${property}: ${tidy(value)} }`),
  )
}

/** What the page's own stylesheet draws with the pack's colours, and the theme beside its map, pinned apart from both. */
const USED: string[] = [
  'body { background: var(--layer-00) }',
  'body { color: var(--text-primary) }',
  '.band { background: var(--layer-00) }',
  '.band { color: var(--text-primary) }',
  '.band--header { border-bottom: var(--border-width) solid var(--border-subtle) }',
  '.band--footer { border-top: var(--border-width) solid var(--border-subtle) }',
  ':root { --clear-square: var(--layer-active) }',
  ':root { --clear-ground: var(--layer-00) }',
  ':root { --clear-square: var(--text-secondary) }',
  ':root { --clear-ground: var(--text-primary) }',
  '.segment { border: var(--border-width) solid var(--interactive) }',
  '.segment { color: var(--interactive) }',
  ".segment[aria-current='true'] { background: var(--interactive) }",
  ".segment[aria-current='true'] { color: var(--text-on-interactive) }",
  '.segment:focus-visible { box-shadow: 0 0 0 calc(var(--focus-offset) + var(--focus-outline-width)) var(--layer-00) }',
  '.segment:active { background: var(--interactive) }',
  '.segment:active { color: var(--text-on-interactive) }',
  ".segment[aria-current='true']:active { color: var(--interactive) }",
  '.notification { border: var(--border-width) solid var(--border-subtle) }',
  '.notification { border-left: var(--rail-width) solid var(--interactive) }',
  '.notification { background: var(--layer-01) }',
  '.notification--problem { border-inline-start-color: var(--support-error) }',
  '.version { color: var(--text-secondary) }',
  '.panel { border: var(--border-width) solid var(--border-subtle) }',
  '.panel { background: var(--layer-01) }',
  '.step-number { color: var(--text-secondary) }',
  '.help { color: var(--text-secondary) }',
  '.step .cds--text-input { background: var(--layer-02) }',
  '.preview-frame { border: var(--border-width) solid var(--border-strong) }',
  '.preview-frame--clear { background: repeating-conic-gradient(var(--clear-square) 0% 25%, var(--clear-ground) 0% 50%) 0 0 / var(--spacing-06) var(--spacing-06) }',
  '.make .cds--checkbox { accent-color: var(--interactive) }',
  '.step .segment:focus-visible { box-shadow: 0 0 0 calc(var(--focus-offset) + var(--focus-outline-width)) var(--layer-01) }',
]
const THEME_USED: string[] = ['outline: var(--focus-outline-width) solid var(--focus) !important']

describe('the Carbon theme on the neutral pack', () => {
  it('maps the tokens the page draws with, and finds the pack’s colour roles', () => {
    // Guards against a reading that finds nothing and passes on nothing.
    expect(mapped.length).toBeGreaterThanOrEqual(10)
    expect(Object.keys(DRAWN)).toEqual(mapped.map((m) => m.token))
    for (const token of ['background', 'text-primary', 'text-secondary', 'focus', 'link-primary']) {
      expect(mapped.map((m) => m.token), token).toContain(token)
    }
    for (const role of [...Object.values(DRAWN), '--support-error']) expect(colourRoles, role).toContain(role)
    expect(ownSheets.map((s) => s.name)).toEqual(['src/styles/app.css', 'src/ui/theme.scss'])
    expect(NAMED_COLOURS.size, 'CSS Color 4 names 148 colours').toBe(148)
    expect([...packFaces].sort()).toEqual(['font-body', 'font-cjk', 'font-heading', 'font-mono'])
  })

  it('follows the reader’s colour scheme on the root, over Carbon’s light-only rule (Codex, step 2)', () => {
    expect(rootScheme(compiled)).toBe('light dark')
    // Carbon's rule after the page's, grouped with the band as its theme block is: the root would be light alone.
    expect(rootScheme(`${compiled}\n:root, .on-brand { color-scheme: var(--cds-color-scheme, light); }`)).toBe('var(--cds-color-scheme, light)')
  })

  it.each(Object.entries(DRAWN))('emits --cds-%s, which the page draws with, as the pack role %s, in every rule and context', (token, role) => {
    expect(departures(found, token, role)).toEqual([])
  })

  it.each(Object.entries(BUTTONS))('ends --cds-%s as the pack role %s, after Carbon’s own blue and nowhere else (VNG-24)', (token, role) => {
    const own = found.filter((d) => d.token === token)
    expect(own.map((d) => [d.selectors.join(), d.context.length])).toEqual([[':root,.on-brand', 0], [':root,.on-brand', 0]])
    expect(own.at(-1)?.value).toBe(`var(${role})`)
  })

  it.each(mapped)('emits --cds-$token as $value, one of the pack’s colour roles, in every rule and context', ({ token, value, role }) => {
    expect(role, `${token}: ${value} is not exactly one var(--role)`).not.toBe('')
    expect(colourRoles.has(role), `${role} is not a colour role the pack assigns in both schemes`).toBe(true)
    expect(departures(found, token, role)).toEqual([])
  })

  it('draws Carbon’s progress bar as the packs’ contrast test measures it: --interactive on --border-subtle (VNG-24)', () => {
    // The numbers are in `../shared/brand/contrast.test.ts`; `DRAWN` holds each token below to its role.
    const plain = ownSheets.filter((s) => s.name.endsWith('.css')).map((s) => s.text)
    const drawn = progressBar([compiled, ...plain].join('\n'))
    expect(drawn).toEqual({
      fill: ['currentColor', 'var(--cds-interactive, var(--interactive))'],
      track: ['var(--cds-border-subtle)'],
      layered: ['00', '01', '02'].map((layer) => `var(--cds-border-subtle-${layer}, var(--border-subtle))`),
    })
    // A colour of the page's own for either part is found.
    const own = progressBar(`${compiled}\n.make .cds--progress-bar__track { background: var(--interactive); }`)
    expect(own.track).toEqual(['var(--cds-border-subtle)', 'var(--interactive)'])
  })

  it.each([
    ['interactive', '--interactive', '--border-subtle'],
    ['border-subtle-00', '--border-subtle', '--interactive'],
  ])('finds --cds-%s mapped to a role other than %s, though a colour role too (VNG-24)', (token, role, other) => {
    const swapped = themeSource.replace(`\n  ${token}: var(${role}),`, `\n  ${token}: var(${other}),`)
    expect(swapped).not.toBe(themeSource)
    const altered = declarations(compileString(swapped, sassOptions).css)
    expect(DRAWN[token]).toBe(role)
    expect(departures(altered, token, DRAWN[token] ?? '')).toEqual([`var(${other}) on :root, .on-brand`])
  })

  it('draws the preview’s clear ground from the two tokens measured, each set once a scheme (VNG-24)', () => {
    expect(squaresIn(pageCss)).toEqual({
      light: { '--clear-square': 'var(--layer-active)', '--clear-ground': 'var(--layer-00)' },
      dark: { '--clear-square': 'var(--text-secondary)', '--clear-ground': 'var(--text-primary)' },
    })
    expect(uncommented(pageCss).match(/(?<!var\(\s*)--clear-/g), 'set nowhere else').toHaveLength(4)
    const clear = rules(uncommented(pageCss)).filter((r) => r.selectors.some((s) => s.includes('.preview-frame--clear')))
    expect(clear.map((r) => tidy(r.body))).toEqual([
      'background: repeating-conic-gradient(var(--clear-square) 0% 25%, var(--clear-ground) 0% 50%) 0 0 / var(--spacing-06) var(--spacing-06);',
    ])
  })

  it.each([
    ['light', 0, '--layer-active', '--layer-00'],
    ['dark', 1, '--text-secondary', '--text-primary'],
  ])('finds a pack whose squares are one colour in the %s scheme, though each is a colour role (Codex’s read of VNG-24)', (scheme, place, token, other) => {
    const css = given(token, place, `var(${other})`)
    expect(colourRolesIn(customProperties(sharedCss), customProperties(css)).has(token)).toBe(true)
    const lost = squaresLost(tokensOf(`${sharedCss}\n${css}`), pageCss)
    expect(lost).toHaveLength(1)
    expect(lost[0]).toMatch(new RegExp(`^${scheme}: (#[0-9a-f]{6}) on \\1$`))
  })

  it.each([
    ['--interactive-hover', '--interactive-active'],
    ['--border-strong', '--layer-00'],
  ])('finds a pack whose %s is its %s, though each is a colour role (Codex’s read of VNG-24)', (token, other) => {
    const css = given(token, 0, `var(${other})`)
    expect(colourRolesIn(customProperties(sharedCss), customProperties(css)).has(token)).toBe(true)
    expect(pairsLost(tokensOf(`${sharedCss}\n${css}`))).toContain(`light: ${token} on ${other}, 1.00:1`)
  })

  it('draws with the pack’s colours only as listed here, so a new use is a choice made with its pair measured (Codex’s read of VNG-24)', () => {
    expect(coloursUsed(pageCss)).toEqual(USED)
    // Codex's cases: the track recoloured through a selector `progressBar` does not look for, by the pack's token or Carbon's.
    for (const token of ['--border-strong', '--cds-border-strong-01']) {
      const restyled = coloursUsed(`${pageCss}\n@media (forced-colors: none) { .make [role="progressbar"] { background: var(${token}); } }`)
      expect(restyled.filter((use) => !USED.includes(use))).toEqual([`.make [role="progressbar"] { background: var(${token}) }`])
    }
    // Nor by a name of the page's own that holds a digit: the declaration that gives it the colour is found.
    const renamed = coloursUsed(`${pageCss}\n.make [role="progressbar"] { --track-01: var(--cds-interactive); background: var(--track-01); }`)
    expect(renamed.filter((use) => !USED.includes(use))).toEqual(['.make [role="progressbar"] { --track-01: var(--cds-interactive) }'])
    // The theme's own few, beside its map and the buttons' tokens, which `BUTTONS` holds.
    const beside = uncommented(themeSource).replace(/\$pack-roles:\s*\([\s\S]*?\n\);/, '')
    expect([...beside.matchAll(/([^\s:;{}]+)\s*:\s*([^;{}]*var\([^;{}]*);/g)].filter(([, property = '', value = '']) => !property.startsWith('--cds-button-') && namesColour(value)).map(([, property, value = '']) => `${property}: ${tidy(value)}`)).toEqual(THEME_USED)
    // And the page's code draws with none.
    for (const { name, text } of ownTexts.filter((t) => /\.[cm]?[jt]sx?$|\.html$/.test(t.name))) expect(namesColour(text), name).toBe(false)
  })

  it('declares the tokens again where the pack re-assigns its roles: the header band, in both schemes', () => {
    // Without this, a var() resolved at :root would keep the page's colours on the band.
    for (const { token } of mapped) {
      expect(found.some((d) => d.token === token && d.selectors.includes('.on-brand') && d.context.length === 0), token).toBe(true)
    }
  })

  it('finds a token given another value in a colour-scheme query or another rule', () => {
    // The dark-mode override Codex's review compiled (codex-2b.md, finding 4): the focused skip link's text at 1:1.
    const extra = '@media (prefers-color-scheme: dark) { .on-brand { --cds-text-secondary: var(--layer-00); } }\nbody { --cds-background: var(--layer-02); }'
    const altered = declarations(compileString(`${themeSource}\n${extra}`, sassOptions).css)
    expect(departures(altered, 'text-secondary', '--text-secondary')).toEqual(['var(--layer-00) on .on-brand in @media (prefers-color-scheme: dark)'])
    expect(departures(altered, 'background', '--layer-00')).toEqual(['var(--layer-02) on body'])
  })

  it('exempts only a query that needs forced colours active in every branch, and needs each binding outside any query (a regression: Codex, step 2)', () => {
    expect(forcedOnly('@media screen and (-ms-high-contrast: active), (forced-colors: active)'), 'Carbon’s').toBe(true)
    expect(forcedOnly('@media (forced-colors: none)')).toBe(false)
    expect(forcedOnly('@media (prefers-contrast: more), (forced-colors: active)')).toBe(false)
    expect(forcedOnly('@media (prefers-contrast: more) or (forced-colors: active)')).toBe(false)
    const either = '@media (prefers-contrast: more), (forced-colors: active) { .on-brand { --cds-text-secondary: var(--layer-00); } }'
    const altered = declarations(compileString(`${themeSource}\n${either}`, sassOptions).css)
    expect(departures(altered, 'text-secondary', '--text-secondary')).toEqual([
      'var(--layer-00) on .on-brand in @media (prefers-contrast: more), (forced-colors: active)',
    ])
    // The band bound only in the dark scheme: in the light one it would keep the page's colours.
    const darkOnly = [{ token: 'focus', value: 'var(--focus)', selectors: ['.on-brand'], context: ['@media (prefers-color-scheme: dark)'] }]
    expect(departures(darkOnly, 'focus', '--focus')).toEqual(['missing on :root', 'missing on .on-brand'])
  })

  it('reads the map as Sass does: comments and quoted keys change nothing, and a value that is not one colour role fails (a regression: Codex, step 2)', () => {
    const plain = packRoles('$pack-roles: (focus-inset: var(--layer-01), support-error: var(--support-error));')
    const written = "$pack-roles: (\n  'focus-inset': var(--layer-01), // a comment\n  support-error: // a comment\n    /* another */ var(--support-error),\n);"
    expect(packRoles(written)).toEqual(plain)
    expect(packRoles('$pack-roles: (support-error: var(--support-eror, currentColor));')[0]?.role).toBe('')
    // A length and a palette grey are custom properties the pack declares, but no colour role.
    expect(colourRoles.has('--focus-offset')).toBe(false)
    expect(colourRoles.has('--neutral-grey-10')).toBe(false)
    // A role the pack defines for the dark scheme and the band alone, so undefined on the light root, is none.
    const darkOnly = `${packCss}\n@media (prefers-color-scheme: dark) { :root { --field-surface: var(--neutral-grey-90); } }\n.on-brand { --field-surface: var(--neutral-grey-90); }`
    const roles = colourRolesIn(customProperties(sharedCss), customProperties(darkOnly))
    expect(roles.has('--layer-01')).toBe(true)
    expect(roles.has('--field-surface')).toBe(false)
  })

  it('finds a token drawn from a face’s, which Chinese may set unmeasured, however it is written (Codex’s reads of VNG-24)', () => {
    const drawn = (root: string) =>
      drawnFromFaces(tokensOf(`:root { --font-mono: #393939; ${root} }\n:lang(zh) { --font-mono: #ffffff; }\n@media (prefers-color-scheme: dark) { :root { } }\n.on-brand { }`))
    expect(drawn('--ink: #393939; --interactive-hover: var( --ink ); --font-body: var(--font-mono);')).toEqual([])
    for (const reference of ['var(--font-mono)', 'var( --font-mono )']) expect(drawn(`--interactive-hover: ${reference};`)).toEqual(['--interactive-hover'])
    // The winning value stands between two strings that hold a comment's marks.
    const hidden = '--over: #393939; --a: "/*"; --over: var(--font-mono); --b: "*/"; --interactive-hover: var( --over );'
    expect(drawn(hidden)).toEqual(['--over'])
  })

  it('owns a token however it is written, and one that is no colour (Codex’s read of VNG-24)', () => {
    const names = namesRead(tokensOf(':root { --ground : #161616; --a: "/*"; --ink: #161616; --b: "*/"; }\n@media (prefers-color-scheme: dark) { :root { --ink: #ffffff; } }\n.on-brand { }'))
    for (const token of ['ground', 'ink']) expect(names).toContain(token)
    expect(ownStyleProblems('a.css', '.a { --spacing-05: 1rem; }')).toEqual(["a.css sets --spacing-05, the pack's"])
  })

  it.each(ownTexts)('names a token of the pack’s only to draw with it in $name', ({ text }) => {
    expect(ownedNamedIn(text)).toEqual([])
  })

  it('finds a token of the pack’s set in any shape a browser takes (Codex’s reads of VNG-24)', () => {
    const owned = new Set(['3d-press'])
    for (const set of ['--3d-press: #fff', '--3d-press : #fff', "style.setProperty('--3d-press', '#fff')", '@property --3d-press']) expect(ownedNamedIn(set, owned), set).toEqual(['--3d-press'])
    expect(ownedNamedIn('color: var( --3d-press ); --3d-press-own: var(--3d-press)', owned)).toEqual([])
  })

  it.each(ownSheets)('holds no colour or token of the pack’s in $name, the page’s own', ({ name, text }) => {
    expect(ownStyleProblems(name, text)).toEqual([])
  })

  it('finds a colour or face of its own in the page’s styles, and passes plain keywords (a regression: Codex, step 2)', () => {
    const own = [
      '.a { --font-heading: Brisk, Georgia, serif; }',
      '.b { color: whitesmoke; border: 1px solid var(--focus); }',
      '.c { font-family: Brisk, Georgia, serif; }',
      '.d { color: var(--title-ink, whitesmoke); }',
      '.e { text-decoration: underline; font-family: var(--font-heading); }',
      '.f { font-family: revert-layer; }',
    ].join('\n')
    expect(ownStyleProblems('a.css', own)).toEqual([
      'a.css sets --font-heading, the pack\'s',
      'a.css: color holds whitesmoke',
      "a.css: font-family is not one of the pack's faces: Brisk, Georgia, serif",
      'a.css: color holds whitesmoke',
    ])
    // A Carbon token given another value in the page's own CSS is found like one in the theme.
    const override = declarations('.cds--skip-to-content.on-brand { --cds-text-secondary: var(--layer-00); }')
    expect(departures([...found, ...override], 'text-secondary', '--text-secondary')).toEqual(['var(--layer-00) on .cds--skip-to-content.on-brand'])
  })

  it('sets no token the pack owns in the compiled theme', () => {
    expect(customProperties(compiled).filter((d) => packOwned.has(d.token)).map((d) => d.token)).toEqual([])
  })

  it('leaves the pack free of Carbon: the pack names no Carbon token', () => {
    expect(packCss).not.toMatch(/--cds-/)
  })

  it('sets only the pack’s faces, and declares and names no IBM Plex face: the typeface is the pack’s', () => {
    const faces = new Set([...compiled.matchAll(/font-family:\s*([^;]+);/g)].map(([, face]) => face?.trim()))
    expect(faces.has('var(--font-body)'), 'the body face').toBe(true)
    const allowed = [...[...packFaces].map((face) => `var(--${face})`), ...WIDE]
    for (const face of faces) expect(allowed, String(face)).toContain(face)
    expect(compiled).not.toMatch(/@font-face/)
    expect(compiled).not.toMatch(/IBM Plex/i)
  })
})

// Every pack, as the build may take any (VNG-2): the theme maps each Carbon token to a role, so each pack must assign
// every such role as a colour in both schemes, offer the same four faces, and leave Carbon's tokens alone.
describe.each(packs)('the Carbon theme on the $id pack', ({ id, css }) => {
  const own = customProperties(css)
  const roles = colourRolesIn(customProperties(sharedCss), own)

  it.each(mapped)('assigns $value, for --cds-$token, as a colour role in both schemes', ({ role }) => {
    expect(roles.has(role), `${role} is not a colour role the ${id} pack assigns in both schemes`).toBe(true)
  })

  it('offers the faces the theme and the page name, and no other', () => {
    expect([...new Set(own.map((d) => d.token).filter((t) => t.startsWith('font-')))].sort()).toEqual([...packFaces].sort())
  })

  it('draws no other token from a face’s, whose value for Chinese no contrast test measures', () => {
    expect(drawnFromFaces(packTokens(id))).toEqual([])
  })

  it('holds each pair this page draws, and the shared test does not measure, to its contrast in both schemes', () => {
    expect(pairsLost(packTokens(id))).toEqual([])
  })

  it('draws the preview’s squares in two colours that can be told apart, in both schemes', () => {
    expect(squaresLost(packTokens(id), pageCss)).toEqual([])
  })

  it('names no Carbon token', () => {
    expect(css).not.toMatch(/--cds-/)
  })
})
