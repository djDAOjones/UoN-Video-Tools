/**
 * The brand packs' colour tokens as a page draws them (UVT-28): a pack's
 * `tokens.css` and `typeface.css` read after `../styles/tokens.carbon.css`,
 * the roles resolved through their `var()` references to the hex drawn, in
 * light, in dark and on the header band. Name Graphics' `test/pack-tokens.ts`
 * (VNG-2), moved here so every pack's tests read a pack alike, with one rule
 * wider, a pack's band may answer to a second class name of its own, and one
 * tighter, no rule at all may hold another inside it.
 */

import { readFileSync } from 'node:fs'

/** What a stylesheet is read by, from its start: a string, a comment, or what a browser could read otherwise than the patterns here. */
const PARTS = /"(?:\\[\s\S]|[^"\\\n\r\f])*"|'(?:\\[\s\S]|[^'\\\n\r\f])*'|\/\*[\s\S]*?\*\/|["'\\]|\/\*|url\((?!\s*["'])/gi

/**
 * A stylesheet with its comments out, so a hex value mentioned in prose is
 * never parsed as one: each a space, as it parts a name in two for CSS.
 * Refused at the first thing a browser could read otherwise: an escape outside
 * quotes spells a name in other characters, or `!important`; an address
 * without quotes ends by rules of its own, and holds a comment's marks as its
 * own characters; and a quote or a comment left open.
 */
export function withoutComments(css: string): string {
  return css.replace(PARTS, (part) => {
    if (part === '\\') throw new Error('the stylesheet holds an escape, which can spell a name this reader cannot read')
    if (part === '"' || part === "'") throw new Error('the stylesheet holds quotes or brackets that do not close')
    if (part === '/*') throw new Error('the stylesheet holds a comment that does not close')
    if (/^url/i.test(part)) throw new Error('the stylesheet holds an address without quotes, which a browser may end elsewhere: put it in quotes')
    return part.startsWith('/*') ? ' ' : part
  })
}

/** A file of `shared/`'s, by its path from this folder, its comments out. */
const read = (path: string, folder = new URL('./', import.meta.url)) =>
  // A byte-order mark at a file's start is the encoding's, which a browser drops; anywhere else it is a character.
  withoutComments(readFileSync(new URL(path, folder), 'utf8').replace(/^\uFEFF/, ''))

/**
 * A rule's declarations as CSS bounds them: each ends at a semicolon outside
 * quotes and brackets, or with the rule. Refused, never dropped, where a name
 * is not in plain letters, digits and hyphens: a browser may honour it, and
 * draw what no pair here measures.
 */
function declarationsIn(body: string): Array<{ name: string; value: string }> {
  const ends: number[] = []
  // What closes each quote or bracket still open, the innermost last.
  const open: string[] = []
  const unclosed = () => new Error('a rule holds quotes or brackets that do not close')
  for (let index = 0; index < body.length; index++) {
    const char = body.charAt(index)
    const closer = open.at(-1)
    if (char === '\\') index++
    else if (char === closer) open.pop()
    else if (closer === '"' || closer === "'") continue
    else if (char === '"' || char === "'") open.push(char)
    else if (char === '(') open.push(')')
    else if (char === '[') open.push(']')
    else if (char === ')' || char === ']') throw unclosed()
    else if (char === ';' && open.length === 0) ends.push(index)
  }
  if (open.length > 0) throw unclosed()
  return [...ends, body.length]
    .map((end, which) => body.slice(which === 0 ? 0 : ends[which - 1]! + 1, end).trim())
    .filter((declaration) => declaration !== '')
    .map((declaration) => {
      const [, name, value] = /^(--[a-z0-9-]+|-?[a-z][a-z0-9-]*)\s*:([\s\S]*)$/i.exec(declaration) ?? []
      if (name === undefined || value === undefined) throw new Error(`"${declaration}" has a name this reader cannot read`)
      return { name, value: value.trim() }
    })
}

/** The custom properties one rule declares, the last of a name's as it wins. */
const parseBlock = (body: string): Record<string, string> =>
  Object.fromEntries(declarationsIn(body).flatMap(({ name, value }) => (name.startsWith('--') ? [[name, value]] : [])))

/** A pack's tokens resolved in its three contexts, with the shared ones under them. */
export interface PackTokens {
  /** The light scheme's tokens: every top-level `:root` rule's, none from a scoped rule such as `:lang(zh)`. */
  light: Record<string, string>
  /** The dark scheme's: every `:root` rule's and the dark query's, in the stylesheet's order. */
  dark: Record<string, string>
  /** The header band's in the light scheme: the light ones as the root computes them, with `.on-brand`'s over them. */
  band: Record<string, string>
  /** The header band's in the dark scheme: the dark ones as the root computes them, with `.on-brand`'s over them. */
  bandDark: Record<string, string>
  /** The dark query's `:root` declarations and the band's, each rule parsed alone, as the pack writes them. */
  darkTokens: Record<string, string>
  bandTokens: Record<string, string>
}

/** The band's class in every pack. */
const BAND = '.on-brand'

/**
 * Whether a rule's selector is the band's: `.on-brand`, alone or in a list
 * with other names for the same band, each `.on-brand-<name>` and written
 * once. A rule for such a name without `.on-brand` beside it is not the
 * band's: it could colour a band no pair here measures.
 */
function isBand(prelude: string): boolean {
  const names = prelude.split(',').map((name) => name.trim())
  return names.includes(BAND) && new Set(names).size === names.length && names.every((name) => name === BAND || /^\.on-brand-[a-z0-9-]+$/.test(name))
}

/**
 * The rules at the top of a stylesheet, or inside one block: each one's
 * prelude and body, braces balanced and those in quotes no braces. Anything
 * there that is no rule, such as `@import`, is refused, with its semicolon or,
 * at the end, without: it is not measured here, and could bring in a rule.
 */
function rulesIn(source: string): Array<{ prelude: string; body: string }> {
  const rules: Array<{ prelude: string; body: string }> = []
  let depth = 0
  let start = 0
  let prelude = ''
  let quote = ''
  const outside = (end: number) => new Error(`"${source.slice(start, end).trim()}" is a statement outside every rule, which this reader does not measure`)
  for (let index = 0; index < source.length; index++) {
    const char = source.charAt(index)
    if (quote !== '') {
      if (char === '\\') index++
      else if (char === quote) quote = ''
    } else if (char === '"' || char === "'") quote = char
    else if (char === ';' && depth === 0) throw outside(index + 1)
    else if (char === '{') {
      if (depth === 0) {
        prelude = source.slice(start, index).trim()
        start = index + 1
      }
      depth++
    } else if (char === '}') {
      depth--
      if (depth < 0) throw new Error('unbalanced braces')
      if (depth === 0) {
        rules.push({ prelude, body: source.slice(start, index) })
        start = index + 1
      }
    }
  }
  if (depth !== 0) throw new Error('unbalanced braces')
  if (source.slice(start).trim() !== '') throw outside(source.length)
  return rules
}

/**
 * Tokens resolved in light, dark and on the band from a stylesheet's text:
 * the light scheme from its top-level `:root` rules alone, so a declaration
 * scoped to a language, a face or anything else never stands in for the
 * page's own, and a rule nested in one is refused; the dark scheme from those
 * and the `:root` rules inside its one `prefers-color-scheme: dark` query, in
 * the stylesheet's order; the band from its one `.on-brand` rule, whatever
 * other names that rule gives it.
 */
export function tokensOf(source: string): PackTokens {
  const css = withoutComments(source)
  // CSS counts five characters as white space, JavaScript's `\s` many more: a non-breaking space before a colon makes
  // another property to a browser and none to the patterns here, so a stylesheet holding one is refused, not guessed at.
  if (/[^\S \t\n\r\f]/.test(css)) throw new Error('the stylesheet holds a space that CSS reads as part of a name')
  const rules = rulesIn(css)
  const darkQuery = '@media (prefers-color-scheme: dark)'
  // Every rule at the top is one this reader measures, or one that sets no colour: a rule it skipped could recolour
  // the page unmeasured (`:lang(en)` on this English page). `:lang(zh)` and `@font-face` set faces alone.
  for (const rule of rules) {
    if ([':root', darkQuery].includes(rule.prelude) || isBand(rule.prelude)) continue
    // A rule nested in one of them would hide what it sets from the names read below.
    if (rule.body.includes('{')) throw new Error(`${rule.prelude} holds a nested rule, which this reader does not scope`)
    // `:lang(zh)` may set faces alone; `@font-face` its descriptors alone.
    const allowed = rule.prelude === ':lang(zh)' ? (name: string) => name.startsWith('--font-') : rule.prelude === '@font-face' ? (name: string) => FACE_DESCRIPTORS.includes(name) : () => false
    const set = declarationNames(rule.body).filter((name) => !allowed(name))
    if (![':lang(zh)', '@font-face'].includes(rule.prelude) || set.length > 0 || /!\s*important/i.test(rule.body)) {
      throw new Error(`${rule.prelude} is a rule this reader does not measure${set.length > 0 ? `, and sets ${set.join(', ')}` : ''}`)
    }
  }
  const only = (named: string, matches = (prelude: string) => prelude === named) => {
    const found = rules.filter((rule) => matches(rule.prelude))
    if (found.length !== 1) throw new Error(`${found.length} rules for ${named}, not 1`)
    return found[0]!.body
  }
  // A rule's own declarations, each a custom property set plainly: a nested block (`&:lang(zh) { … }`) is scoped, an
  // `!important` outranks order, and any other property draws unmeasured, so each is refused, never read.
  const flat = (rule: { prelude: string; body: string }) => {
    if (rule.body.includes('{')) throw new Error(`${rule.prelude} holds a nested rule, which this reader does not scope`)
    if (/!\s*important/i.test(rule.body)) throw new Error(`${rule.prelude} sets a token !important, which this reader does not rank`)
    const other = declarationNames(rule.body).filter((name) => !name.startsWith('--'))
    if (other.length > 0) throw new Error(`${rule.prelude} sets ${other.join(', ')}, which this reader does not measure`)
    return rule.body
  }
  const inDark = rulesIn(only(darkQuery))
  const stray = inDark.find((rule) => rule.prelude !== ':root')
  if (stray) throw new Error(`${stray.prelude} in ${darkQuery} is a rule this reader does not measure`)
  // Each scheme's `:root` declarations in the stylesheet's order, as the cascade takes rules of one specificity: a
  // later top-level `:root` wins over the dark query's, in the dark scheme too. Each rule is read alone.
  const inOrder = (dark: boolean) =>
    rules.flatMap((rule) => (rule.prelude === ':root' ? [flat(rule)] : dark && rule.prelude === darkQuery ? inDark.map(flat) : []))
  const merged = (bodies: string[]) => Object.assign({}, ...bodies.map(parseBlock)) as Record<string, string>
  const light = merged(inOrder(false))
  const dark = merged(inOrder(true))
  const darkTokens = merged(inDark.map(flat))
  const bandTokens = parseBlock(flat({ prelude: BAND, body: only(BAND, isBand) }))
  // The band is an element inside the page: what it does not declare it inherits as the root computed it in each
  // scheme, every var() already resolved there, a reference the root cannot follow invalid, never revived inside.
  const computed = (tokens: Record<string, string>) =>
    Object.fromEntries(Object.keys(tokens).map((name) => [name, computedValue(tokens, name)]))
  const band = { ...computed(light), ...bandTokens }
  const bandDark = { ...computed(dark), ...bandTokens }
  return { light, dark, band, bandDark, darkTokens, bandTokens }
}

/** What a computed custom property holds where its reference cannot be followed: no colour, so no pair passes. */
const INVALID = 'invalid-at-computed-value-time'

/** A token as the element declaring it computes it: resolved to its literal, or invalid. */
function computedValue(tokens: Record<string, string>, name: string): string {
  try {
    return resolve(tokens, name)
  } catch {
    return INVALID
  }
}

/** `@font-face`'s descriptors a pack may set. */
const FACE_DESCRIPTORS = ['font-family', 'font-style', 'font-weight', 'font-display', 'src', 'unicode-range']

/** The property names a rule's body declares, custom or not. */
const declarationNames = (body: string) => declarationsIn(body).map(({ name }) => name)

/** The pack `id`'s tokens, read from its two stylesheets after the shared Carbon tokens; `brands` is the packs' folder, a test's own at times. */
export function packTokens(id: string, brands?: URL): PackTokens {
  // In the order a page loads them (Name Graphics' `src/styles/app.css`), the faces before the tokens: a later declaration
  // of the same property wins.
  return tokensOf([read('../styles/tokens.carbon.css'), ...[`./${id}/typeface.css`, `./${id}/tokens.css`].map((path) => read(path, brands))].join('\n'))
}

/** Follows `var(--x)` until it reaches a literal. */
export function resolve(
  tokens: Record<string, string>,
  name: string,
  seen = new Set<string>(),
): string {
  const value = tokens[name]
  if (value === undefined) throw new Error(`missing token ${name}`)
  const reference = /^var\(\s*(--[a-z0-9-]+)\s*\)$/.exec(value)?.[1]
  if (!reference) return value
  if (seen.has(reference)) throw new Error(`circular token ${name}`)
  return resolve(tokens, reference, seen.add(name))
}

function channel(hex: string): [number, number, number] {
  const clean = hex.replace('#', '')
  const int = Number.parseInt(clean, 16)
  return [(int >> 16) & 255, (int >> 8) & 255, int & 255]
}

/** WCAG 2.x relative luminance. */
export function luminance(hex: string): number {
  const [r, g, b] = channel(hex)
  const linear = [r, g, b].map((v) => {
    const s = v / 255
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * linear[0]! + 0.7152 * linear[1]! + 0.0722 * linear[2]!
}

/** WCAG 2.x contrast ratio of two hex colours. */
export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi! + 0.05) / (lo! + 0.05)
}
