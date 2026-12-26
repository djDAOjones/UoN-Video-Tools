/**
 * Makes the packs' AAA contrast claim mechanical (UVT-28): Name Graphics'
 * `test/contrast.test.ts` (VNG-1, VNG-2, after the Finisher's), moved here
 * with the packs, its tokens read by `pack-tokens.ts`.
 *
 * The invariant: in every pack, every text and background pair a page draws
 * meets WCAG 2.2 AAA (7:1), and every component border meets 1.4.11 (3:1), in
 * the light theme, in the dark theme and on the pack's header band. Changing
 * a token fails this test until the new value is checked.
 *
 * The colour roles are assigned from the pack's palette in its `tokens.css`,
 * as `var()` references, while status colour stays in `tokens.carbon.css`.
 * Both files are read and the references resolved, so what is measured is the
 * colour that is drawn.
 */

import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

import { describe, expect, it } from 'vitest'

import { BRANDS, NEUTRAL, packIds } from './packs.mjs'
import { contrast, packTokens, resolve, tokensOf, withoutComments } from './pack-tokens'

/** Foreground token, background token. Mirrors what the tools' stylesheets actually pair. */
const TEXT_PAIRS: ReadonlyArray<readonly [string, string]> = [
  ['--text-primary', '--layer-00'],
  ['--text-primary', '--layer-01'],
  ['--text-primary', '--layer-02'],
  ['--text-secondary', '--layer-00'],
  ['--text-secondary', '--layer-01'],
  ['--text-secondary', '--layer-02'],
  ['--interactive', '--layer-00'],
  ['--interactive', '--layer-01'],
  ['--interactive', '--layer-02'],
  ['--support-error', '--layer-01'],
  ['--support-error', '--layer-02'],
  ['--support-success', '--layer-01'],
  ['--support-warning', '--layer-01'],
  ['--text-on-interactive', '--interactive'],
  ['--text-on-interactive', '--interactive-hover'],
  // The danger button (Finisher VH-124): white on red-80 at rest, on red-70 hovered.
  ['--text-on-danger', '--button-danger'],
  ['--text-on-danger', '--button-danger-hover'],
  // Each button kind held down (Finisher VH-169): the primary, a secondary and the danger button.
  ['--text-on-interactive', '--interactive-active'],
  ['--interactive', '--layer-active'],
  ['--text-on-danger', '--button-danger-active'],
]

const BORDER_PAIRS: ReadonlyArray<readonly [string, string]> = [
  ['--border-subtle', '--layer-00'],
  ['--border-subtle', '--layer-01'],
  // A notice's edge, and a locked button's (UVT-56).
  ['--border-subtle', '--layer-02'],
  ['--border-strong', '--layer-01'],
  // The focus ring against everything it can be drawn over (WCAG 2.4.13).
  ['--focus', '--layer-00'],
  ['--focus', '--layer-01'],
  ['--focus', '--layer-02'],
  // The progress fill and trim's kept part against the cut pattern's two colours (Finisher VH-148).
  ['--interactive', '--layer-01'],
  ['--interactive', '--border-divider'],
  // Carbon's progress bar, as Name Graphics draws it: its fill on its track (UVT-56).
  ['--interactive', '--border-subtle'],
]

describe.each(packIds())('the %s pack', (id) => {
  const { light, dark, band, bandDark, darkTokens, bandTokens } = packTokens(id)

  describe.each([
    ['light', light],
    ['dark', dark],
    ['on the header band', band],
    ['on the header band, in the dark scheme', bandDark],
  ])('%s', (_contextName, tokens) => {
    it.each(TEXT_PAIRS)('%s on %s meets AAA (7:1)', (fg, bg) => {
      expect(contrast(resolve(tokens, fg), resolve(tokens, bg))).toBeGreaterThanOrEqual(7)
    })

    it.each(BORDER_PAIRS)('%s on %s meets 1.4.11 (3:1)', (fg, bg) => {
      expect(contrast(resolve(tokens, fg), resolve(tokens, bg))).toBeGreaterThanOrEqual(3)
    })

    it('resolves every colour role to a hex value', () => {
      for (const name of new Set([...TEXT_PAIRS, ...BORDER_PAIRS].flat())) {
        expect(resolve(tokens, name), name).toMatch(/^#[0-9a-f]{6}$/)
      }
    })
  })

  // The open "?" (Finisher VH-217): its glyph on each of its fills, and each fill against
  // the two grounds a "?" stands on, the format's and the onset's.
  describe.each([
    ['light', light],
    ['dark', dark],
  ])('the open "?", %s', (_contextName, tokens) => {
    it.each(['--interactive', '--interactive-hover', '--interactive-active'])('its glyph on %s meets AAA (7:1)', (fill) => {
      expect(contrast(resolve(tokens, '--text-on-interactive'), resolve(tokens, fill))).toBeGreaterThanOrEqual(7)
    })

    it.each(['--interactive', '--interactive-hover', '--interactive-active'])('%s against its grounds meets 1.4.11 (3:1)', (fill) => {
      for (const ground of ['--layer-00', '--layer-01']) {
        expect(contrast(resolve(tokens, fill), resolve(tokens, ground)), ground).toBeGreaterThanOrEqual(3)
      }
    })
  })

  describe('its band', () => {
    it('keeps the header band and the dark theme on exactly the same roles', () => {
      // They are the same context — light things on the band's ground —
      // written twice because CSS cannot share a block between a media query
      // and a class. If they drift, a band in the light theme stops being
      // tested by the dark theme's eye.
      expect(bandTokens).toEqual(darkTokens)
    })
  })
})

describe('reading a pack’s tokens', () => {
  it('takes the light scheme from the top-level :root alone, never a scoped rule (a regression: Codex, step 2)', () => {
    // English text at 1:1 on the ground, restored only for Chinese: the page is unreadable, and is refused, not passed.
    const rest = '@media (prefers-color-scheme: dark) { :root { --text-primary: #ffffff; } }\n.on-brand { --text-primary: #ffffff; }'
    const root = ':root { --text-primary: #f2f3f4; --layer-00: #f2f3f4; --font-body: Arial; }'
    expect(() => tokensOf(`${root}\n:lang(zh) { --text-primary: #1a2b3c; }\n${rest}`)).toThrow(':lang(zh) is a rule this reader does not measure')
    expect(() => tokensOf(`${root}\n@font-face { --text-primary: #1a2b3c; }\n${rest}`)).toThrow('@font-face is a rule this reader does not measure')
    // A face scoped to Chinese is allowed, and never stands in for the page's own.
    const { light, dark, band } = tokensOf(`${root}\n:lang(zh) { --font-body: Arial, 'PingFang SC'; }\n${rest}`)
    expect(light['--font-body']).toBe('Arial')
    expect(contrast(resolve(light, '--text-primary'), resolve(light, '--layer-00'))).toBe(1)
    expect(resolve(dark, '--text-primary')).toBe('#ffffff')
    expect(resolve(band, '--text-primary')).toBe('#ffffff')
  })

  it('takes the dark scheme in the stylesheet’s order: a later :root wins over the dark query (a regression: Codex, step 2)', () => {
    const css = [
      ':root { --text-primary: #1a2b3c; --layer-00: #f2f3f4; }',
      '@media (prefers-color-scheme: dark) { :root { --text-primary: #ffffff; --layer-00: #1a2b3c; } }',
      '.on-brand { --text-primary: #ffffff; }',
      ':root { --text-primary: #1a2b3c; }',
    ].join('\n')
    const { dark } = tokensOf(css)
    expect(contrast(resolve(dark, '--text-primary'), resolve(dark, '--layer-00'))).toBe(1)
  })

  it('refuses a rule nested in :root, which it would otherwise read as the page’s own (a regression: Codex, step 2)', () => {
    const css = [
      ':root { --text-primary: #f2f3f4; &:lang(zh) { --text-primary: #1a2b3c; } }',
      '@media (prefers-color-scheme: dark) { :root { } }',
      '.on-brand { }',
    ].join('\n')
    expect(() => tokensOf(css)).toThrow(':root holds a nested rule')
  })

  it('reads a last declaration without its semicolon, as CSS does (a regression: Codex, step 2)', () => {
    const css = [
      ':root { --text-primary: #1a2b3c; --layer-00: #f2f3f4 }',
      '@media (prefers-color-scheme: dark) { :root { --text-primary: #ffffff; --layer-00: #1a2b3c } }',
      '.on-brand { --text-primary: #ffffff }',
      ':root { --text-primary: #1a2b3c }',
    ].join('\n')
    const { light, dark } = tokensOf(css)
    expect(resolve(light, '--layer-00')).toBe('#f2f3f4')
    expect(contrast(resolve(dark, '--text-primary'), resolve(dark, '--layer-00'))).toBe(1)
  })

  it('compares the band with the dark rules parsed one by one, a last semicolon missing (Codex’s nit, step 2)', () => {
    const css = [
      ':root { --t: #000; }',
      '@media (prefers-color-scheme: dark) { :root { --t: #fff } :root { --u: #eee; } }',
      '.on-brand { --t: #fff; --u: #eee; }',
    ].join('\n')
    const { darkTokens, bandTokens } = tokensOf(css)
    expect(darkTokens).toEqual({ '--t': '#fff', '--u': '#eee' })
    expect(bandTokens).toEqual(darkTokens)
  })

  it('resolves what the band inherits as the root computed it (a regression: Codex, step 2)', () => {
    const css = [
      ':root { --brand-bg: var(--focus); --focus: #1a2b3c; --layer-00: #f2f3f4; --text-primary: #1a2b3c; }',
      '@media (prefers-color-scheme: dark) { :root { --focus: #ffffff; } }',
      '.on-brand { --focus: #ffffff; --layer-00: #1a2b3c; --text-primary: var(--brand-bg); }',
    ].join('\n')
    const { band } = tokensOf(css)
    expect(contrast(resolve(band, '--text-primary'), resolve(band, '--layer-00'))).toBe(1)
  })

  it('refuses a rule it does not measure that sets anything but a face (a regression: Codex, step 2)', () => {
    const rest = '@media (prefers-color-scheme: dark) { :root { } }\n.on-brand { }'
    expect(() => tokensOf(`:root { --a: #000; }\n:lang(en) { --text-primary: var(--layer-00); }\n${rest}`)).toThrow(
      ':lang(en) is a rule this reader does not measure, and sets --text-primary',
    )
    expect(() => tokensOf(`:root { --a: #000; }\n:lang(zh) { --text-primary: #000; }\n${rest}`)).toThrow('sets --text-primary')
    expect(() => tokensOf(`:root { --a: #000; }\n:lang(zh) { --font-body: Arial; }\n${rest}`)).not.toThrow()
  })

  it('refuses what outranks or bypasses the tokens: !important, and a property other than a token (a regression: Codex, step 2)', () => {
    const rest = '@media (prefers-color-scheme: dark) { :root { } }'
    expect(() => tokensOf(`:root { --t: #000 !important; --t: #fff; }\n${rest}\n.on-brand { }`)).toThrow(':root sets a token !important')
    expect(() => tokensOf(`:root { --t: #000; }\n${rest}\n.on-brand { background-color: var(--t); }`)).toThrow(
      '.on-brand sets background-color, which this reader does not measure',
    )
    expect(() => tokensOf(`:root { --t: #000; }\n${rest}\n.on-brand { }\n@font-face { font-family: X; color: red; }`)).toThrow(
      '@font-face is a rule this reader does not measure, and sets color',
    )
  })

  it('holds a reference the root cannot follow invalid in the band, and measures the band in each scheme (a regression: Codex, step 2)', () => {
    const revived = [
      ':root { --band-ground: var(--band-blue); --layer-00: #f2f3f4; }',
      '@media (prefers-color-scheme: dark) { :root { --band-blue: #1a2b3c; --layer-00: var(--band-ground); } }',
      '.on-brand { --band-blue: #1a2b3c; --layer-00: var(--band-ground); }',
    ].join('\n')
    expect(resolve(tokensOf(revived).band, '--layer-00')).toBe('invalid-at-computed-value-time')
    const inked = [
      ':root { --layer-00: #f4f4f4; --interactive: #161616; --band-ink: var(--layer-00); --text-secondary: var(--interactive); }',
      '@media (prefers-color-scheme: dark) { :root { --layer-00: #161616; --text-secondary: var(--band-ink); } }',
      '.on-brand { --layer-00: #161616; --text-secondary: var(--band-ink); }',
      ':root { --text-secondary: var(--interactive); }',
    ].join('\n')
    const { band, bandDark } = tokensOf(inked)
    expect(contrast(resolve(band, '--text-secondary'), resolve(band, '--layer-00'))).toBeGreaterThan(7)
    expect(contrast(resolve(bandDark, '--text-secondary'), resolve(bandDark, '--layer-00'))).toBe(1)
  })

  it('reads a band under several names of its own as the one band (UVT-28)', () => {
    const rest = ':root { --t: #000; }\n@media (prefers-color-scheme: dark) { :root { --t: #fff; } }'
    for (const names of ['.on-brand', '.on-brand,\n.on-brand-blue', '.on-brand-blue, .on-brand']) {
      expect(tokensOf(`${rest}\n${names} { --t: #eee; }`).band['--t'], names).toBe('#eee')
    }
  })

  it('refuses a band it could not measure: another name alone or in a second rule, any other selector, a name twice (UVT-28)', () => {
    const rest = ':root { --t: #000; }\n@media (prefers-color-scheme: dark) { :root { --t: #fff; } }'
    for (const names of ['.on-brand-blue', '.on-brand, .band', '.on-brand, .on-brand-blue a', '.on-brand, .on-brand', '.on-brand, :root']) {
      expect(() => tokensOf(`${rest}\n${names} { --t: #eee; }`), names).toThrow(`${names} is a rule this reader does not measure, and sets --t`)
    }
    expect(() => tokensOf(`${rest}\n.on-brand { --t: #eee; }\n.on-brand-blue { --t: #111; }`)).toThrow('.on-brand-blue is a rule this reader does not measure')
    expect(() => tokensOf(`${rest}\n.on-brand { --t: #eee; }\n.on-brand, .on-brand-blue { --t: #111; }`)).toThrow('2 rules for .on-brand, not 1')
  })

  it('refuses a rule nested in the Chinese one or in a face, which could recolour the band unmeasured (Codex, UVT-28)', () => {
    const rest = ':root { --t: #000; }\n@media (prefers-color-scheme: dark) { :root { --t: #fff; } }\n.on-brand, .on-brand-blue { --t: #fff; }'
    for (const outer of [':lang(zh)', '@font-face']) {
      expect(() => tokensOf(`${rest}\n${outer} { &.on-brand-blue { --t: #000; } }`), outer).toThrow(`${outer} holds a nested rule`)
    }
  })

  it('refuses a space CSS does not count as one, in a class’s name or a token’s (Codex, UVT-28)', () => {
    const rest = ':root { --t: #000; }\n@media (prefers-color-scheme: dark) { :root { --t: #fff; } }'
    const bands = ['.on-brand\u00a0 { --t: #fff; }', '.on-brand\u00a0, .on-brand-blue { --t: #fff; }', '.on-brand { --t: inherit; --t\u00a0: #fff; }']
    for (const band of bands) expect(() => tokensOf(`${rest}\n${band}`), band).toThrow('holds a space that CSS reads as part of a name')
  })

  it('refuses a declaration whose name it cannot read, in every rule, never dropping it unseen (UVT-53, C1)', () => {
    const sheet = ({ root = '', dark = '', band = '', zh = '', face = '' }) =>
      `:root { --t: #000; ${root} }\n@media (prefers-color-scheme: dark) { :root { --t: #fff; ${dark} } }\n.on-brand { --t: #fff; ${band} }\n:lang(zh) { --font-body: Arial; ${zh} }\n@font-face { font-family: X; ${face} }`
    expect(() => tokensOf(sheet({}))).not.toThrow()
    // `\2d ` is a hyphen to CSS, so a browser reads `--text-primary`; the others are a name in other characters, one
    // part of which could be taken for a token's, and no declaration at all.
    for (const unread of ['--text\\2d primary: var(--layer-00);', '--x_--t: #111;', '--é--t: #111;', 'oops;', '--t #111']) {
      for (const rule of ['root', 'dark', 'band', 'zh', 'face']) {
        expect(() => tokensOf(sheet({ [rule]: unread })), `${unread} in ${rule}`).toThrow('a name this reader cannot read')
      }
    }
  })

  it('ends a declaration where CSS does, never inside quotes or brackets, and refuses either left open (UVT-53, C1)', () => {
    const rest = '@media (prefers-color-scheme: dark) { :root { } }\n.on-brand { }'
    const { light } = tokensOf(
      `:root { --t: #000; --a: "x;--t: #111"; --b: f(x;--t:#222); --c: 'it\\'s;--t: #333'; --d: "/*"; --u: #444; --e: "*/" }\n${rest}`,
    )
    expect(light).toEqual({ '--t': '#000', '--a': '"x;--t: #111"', '--b': 'f(x;--t:#222)', '--c': "'it\\'s;--t: #333'", '--d': '"/*"', '--u': '#444', '--e': '"*/"' })
    expect(() => tokensOf(`${rest}\n:root { --t: #000; }\n@font-face { src: url("data:font/woff2;base64,AAAA") format('woff2'); }`)).not.toThrow()
    for (const open of ['--a: "x; --t: #111;', '--a: calc(1px; --t: #111;', '--a: 1px); --t: #111;', '--a: (]; --t: #111;)', '--a: "x\n; --t: #111;"']) {
      expect(() => tokensOf(`:root { --t: #000; ${open} }\n${rest}`), open).toThrow('quotes or brackets that do not close')
    }
  })

  it('refuses what a browser reads otherwise than it is written: an escape, a comment in a name, an address it gives up on (UVT-53, C1)', () => {
    const rest = '@media (prefers-color-scheme: dark) { :root { } }\n.on-brand { }'
    // Codex: `!\\69mportant` is `!important`; an address with a bracket in it ends at the first that closes one; and one
    // without quotes may hold a comment's marks, which `éurl(`, a function of its own name, may not.
    expect(() => tokensOf(`:root { --t: #111 !\\69mportant; --t: #000; }\n${rest}`)).toThrow('holds an escape')
    for (const hidden of [
      '--a: url(a(b); --t: #111; --b: );',
      '--a: url(a/*\\78); --\\74: #111; --b: url(*/);',
      '--a: url( a/*); --t: #111; --b: URL(*/);',
      '--t: #111; --a: éurl(a/*); --t: #000; --b: url(*/);',
    ]) {
      expect(() => tokensOf(`:root { --t: #000; ${hidden} }\n${rest}`), hidden).toThrow('an address without quotes')
    }
    // To CSS a comment parts a name in two, and the declaration is none.
    expect(() => tokensOf(`:root { --t: #111; --/**/t: #000; }\n${rest}`)).toThrow('a name this reader cannot read')
    expect(() => tokensOf(`:root { --t: #000; }\n${rest}\n/* --t: #111;`)).toThrow('a comment that does not close')
    // An escape in quotes is a character of theirs and nothing more.
    expect(resolve(tokensOf(`:root { --a: '\\201C'; }\n${rest}`).light, '--a')).toBe("'\\201C'")
  })

  it('reads a pack’s two files in the order a page loads them, a comment’s marks in quotes the string’s own (Codex, UVT-53)', () => {
    const folder = mkdtempSync(join(tmpdir(), 'uvt-pack-tokens-test-'))
    try {
      mkdirSync(join(folder, 'acme'))
      writeFileSync(join(folder, 'acme', 'tokens.css'), ':root { --t: #111; }\n@media (prefers-color-scheme: dark) { :root { } }\n.on-brand { }')
      writeFileSync(join(folder, 'acme', 'typeface.css'), '@font-face { src: local("/*"); }\n:root { --t: #000; --u: #444; }\n@font-face { src: local("*/"); }')
      const { light } = packTokens('acme', pathToFileURL(`${folder}/`))
      expect([light['--t'], light['--u']]).toEqual(['#111', '#444'])
    } finally {
      rmSync(folder, { recursive: true, force: true })
    }
  })

  it('takes a brace in quotes for a character, never a rule (Codex, UVT-53)', () => {
    const { light } = tokensOf(':root { --a: "}"; --t: #111; }\n@media (prefers-color-scheme: dark) { :root { } }\n.on-brand { }')
    expect(light).toEqual({ '--a': '"}"', '--t': '#111' })
  })

  it.each(['@note "/*;:root { --t: #000; }*/";', '@import "other.css";', '--t: #000;'])('refuses %s outside every rule, never passing over it (Codex, UVT-53)', (statement) => {
    const rest = '@media (prefers-color-scheme: dark) { :root { } }\n.on-brand { }'
    expect(() => tokensOf(`:root { --t: #111; }\n${statement}\n${rest}`)).toThrow('a statement outside every rule')
    expect(() => tokensOf(`:root { --t: #111; }\n@media (prefers-color-scheme: dark) { ${statement} :root { } }\n.on-brand { }`)).toThrow('a statement outside every rule')
  })

  it('refuses what is left after the last rule, which may go without its semicolon at a file’s end (Codex, UVT-53)', () => {
    for (const left of ['@import "other.css"', '--t: #000']) {
      expect(() => tokensOf(`:root { --t: #111; }\n@media (prefers-color-scheme: dark) { :root { } }\n.on-brand { }\n${left}\n`), left).toThrow('a statement outside every rule')
      expect(() => tokensOf(`:root { --t: #111; }\n@media (prefers-color-scheme: dark) { :root { } ${left} }\n.on-brand { }`), left).toThrow('a statement outside every rule')
    }
  })

  it('reads a token set to nothing as set, as CSS does (UVT-53, C1)', () => {
    const { light } = tokensOf(':root { --t: #000; --t:; }\n@media (prefers-color-scheme: dark) { :root { } }\n.on-brand { }')
    expect(resolve(light, '--t')).toBe('')
  })

  it('follows a reference with spaces inside its brackets (UVT-53, C2)', () => {
    const css = ':root { --ink: #161616; --t: var( --ink ); --u: var(\n    --t\n  ); }\n@media (prefers-color-scheme: dark) { :root { } }\n.on-brand { }'
    const { light, band } = tokensOf(css)
    expect([resolve(light, '--t'), resolve(light, '--u'), resolve(band, '--u')]).toEqual(['#161616', '#161616', '#161616'])
  })

  it('refuses a stylesheet without exactly one dark query and one band rule', () => {
    expect(() => tokensOf(':root { --a: #000; } .on-brand { --a: #fff; }')).toThrow('0 rules for @media (prefers-color-scheme: dark), not 1')
  })
})

/** A pack's stylesheet, its comments out. */
const text = (id: string, file: string) => withoutComments(readFileSync(join(BRANDS, id, file), 'utf8'))

// A page takes any pack by the same names, and maps Carbon's own tokens to them (Name Graphics' `src/ui/theme.scss`,
// whose test holds the mapping): so every pack offers what the neutral one does, and none sets a Carbon token, which
// would outrank the page's mapping with every pair above still passing.
describe.each(packIds())('what the %s pack offers a page', (id) => {
  const names = (tokens: Record<string, string>, pack: string) => Object.keys(tokens).filter((name) => !name.startsWith(`--${pack}-`))
  const neutral = packTokens(NEUTRAL)
  const own = packTokens(id)

  it('assigns every role the neutral pack does, in light, in dark and on the band', () => {
    expect(names(own.light, id)).toEqual(expect.arrayContaining(names(neutral.light, NEUTRAL)))
    expect(names(own.darkTokens, id)).toEqual(expect.arrayContaining(names(neutral.darkTokens, NEUTRAL)))
    expect(names(own.bandTokens, id)).toEqual(expect.arrayContaining(names(neutral.bandTokens, NEUTRAL)))
  })

  it('offers the four faces a page names, and no other', () => {
    const four = ['--font-body', '--font-cjk', '--font-heading', '--font-mono']
    // For every language, not the Chinese rule's alone.
    expect(Object.keys(own.light)).toEqual(expect.arrayContaining(four))
    // Every declaration's, the Chinese rule's among them, so a misspelt fallback there is seen.
    const faces = [...text(id, 'tokens.css').matchAll(/(--font-[\w-]+)\s*:/g)].map(([, name]) => name)
    expect([...new Set(faces)].sort()).toEqual(four)
  })

  it('names no Carbon token', () => {
    for (const file of ['tokens.css', 'typeface.css']) {
      expect(text(id, file), file).not.toMatch(/--cds-/)
    }
  })
})

describe('token hygiene', () => {
  it('defines the AAA pointer-target floor', () => {
    expect(packTokens(NEUTRAL).light['--target-min']).toBe('44px')
  })
})
