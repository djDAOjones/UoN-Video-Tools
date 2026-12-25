/**
 * The brand packs, the build's choice of one and each pack's marks (UVT-28,
 * `packs.mjs`): Name Graphics' `test/brand-packs.test.ts` (VNG-2), moved here
 * with them. The invariants: every folder here is a pack with its
 * `pack.json`, `tokens.css` and `typeface.css`, or nothing builds; Vite's own
 * modes build the neutral pack and any other mode a pack or nothing; a pack's
 * data has its shape, its logo declared exactly where its image is; and its
 * marks come from its folder alone, its typeface's among them.
 */

import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import { withoutComments } from './pack-tokens'
import { BRANDS, NEUTRAL, colour, faceFamilies, packForMode, packIds, packMarks, readPack } from './packs.mjs'

const made: string[] = []
afterEach(() => {
  for (const folder of made.splice(0)) rmSync(folder, { recursive: true, force: true })
})

/** A packs' folder in a temporary folder: each pack's files, by path within the pack, with their text. */
function brands(packs: Record<string, Record<string, string>>): string {
  const folder = mkdtempSync(join(tmpdir(), 'uvt-brand-packs-test-'))
  made.push(folder)
  for (const [id, files] of Object.entries(packs)) {
    mkdirSync(join(folder, id, 'assets'), { recursive: true })
    for (const [name, text] of Object.entries(files)) writeFileSync(join(folder, id, name), text)
  }
  return folder
}

/** What every pack's `pack.json` holds besides its organisation's data (VNG-4). */
const settings = { languageKey: 'tool:language', translationFeedback: null }
const neutral = {
  'pack.json': JSON.stringify({ name: null, logo: null, words: [], ...settings }),
  'tokens.css': ':root {}',
  'typeface.css': '',
}
const other = (pack: object, logo = true) => ({
  'pack.json': JSON.stringify(pack),
  'tokens.css': ':root {}',
  'typeface.css': '',
  ...(logo ? { 'assets/logo.svg': '<svg/>' } : {}),
})
const org = {
  name: 'Example Org',
  logo: { alt: 'Example Org' },
  words: ['Example'],
  languageKey: 'example-tool:language',
  translationFeedback: 'words@example.org',
}

describe('the packs', () => {
  it('finds this repository’s packs, the neutral one among them, each with its data', () => {
    const ids = packIds()
    expect(ids).toContain(NEUTRAL)
    for (const id of ids) expect(() => readPack(id)).not.toThrow()
    expect(readPack(NEUTRAL)).toEqual({
      name: null,
      logo: null,
      words: [],
      languageKey: 'video-name-graphics:language',
      translationFeedback: null,
    })
  })

  it('finds every pack in a folder, sorted, a file beside them not one', () => {
    const folder = brands({ zeta: other(org), neutral, alpha: other(org) })
    writeFileSync(join(folder, 'README.md'), '# Packs')
    expect(packIds(folder)).toEqual(['alpha', 'neutral', 'zeta'])
  })

  it('refuses a folder without its pack.json, tokens.css or typeface.css, so no pack drops out unseen', () => {
    expect(() => packIds(brands({ neutral, org: { 'tokens.css': '' } }))).toThrow('shared/brand/org/ has no pack.json')
    expect(() => packIds(brands({ neutral, org: { 'pack.json': '{}' } }))).toThrow('shared/brand/org/ has no tokens.css')
    expect(() => packIds(brands({ neutral, org: { 'pack.json': '{}', 'tokens.css': '' } }))).toThrow('shared/brand/org/ has no typeface.css')
    const folder = brands({ neutral, org: { 'pack.json': '{}' } })
    mkdirSync(join(folder, 'org', 'tokens.css'))
    expect(() => packIds(folder)).toThrow('shared/brand/org/ has no tokens.css')
  })

  it('refuses a pack named as one of Vite’s modes, which no mode could build', () => {
    for (const id of ['production', 'development', 'test', 'local']) {
      expect(() => packIds(brands({ neutral, [id]: other(org) }))).toThrow(`shared/brand/${id}/ is named as a Vite mode`)
    }
  })

  it('refuses packs without the neutral one', () => {
    expect(() => packIds(brands({ org: other(org) }))).toThrow('no neutral pack')
  })
})

describe('the mode', () => {
  const ids = ['neutral', 'org']

  it('builds the neutral pack in Vite’s own modes: a plain build, the dev server and the tests', () => {
    for (const mode of ['production', 'development', 'test']) expect(packForMode(mode, ids)).toBe(NEUTRAL)
  })

  it('builds the pack a mode names, and stops on a mode that names none', () => {
    expect(packForMode('org', ids)).toBe('org')
    expect(() => packForMode('orgs', ids)).toThrow('the mode "orgs" names no pack')
  })
})

describe('a pack’s data', () => {
  it('reads a pack with a logo whose image is there', () => {
    expect(readPack('org', brands({ neutral, org: other(org) }))).toEqual(org)
  })

  it('refuses a logo without its image, or an image without its logo', () => {
    expect(() => readPack('org', brands({ neutral, org: other(org, false) }))).toThrow('assets/logo.svg is not there')
    expect(() => readPack('org', brands({ neutral, org: other({ ...org, logo: null }) }))).toThrow(
      'logo is null, but assets/logo.svg is there',
    )
  })

  it('refuses a shape it does not know', () => {
    const folder = (pack: object) => brands({ neutral, org: other(pack) })
    expect(() => readPack('org', folder({ ...org, colour: '#000' }))).toThrow('unknown keys colour')
    expect(() => readPack('org', folder({ ...org, name: '' }))).toThrow('name is a non-empty string or null')
    expect(() => readPack('org', folder({ ...org, words: ['ok', 3] }))).toThrow('words is a list of non-empty strings')
    expect(() => readPack('org', folder({ ...org, logo: { alt: ' ' } }))).toThrow('logo.alt is a non-empty string')
    expect(() => readPack('org', folder({ ...org, logo: { alt: 'x', src: 'y' } }))).toThrow('logo is { alt } or null')
  })

  it('holds the language key and the address for better wording to their shapes (VNG-4)', () => {
    const folder = (pack: object) => brands({ neutral, org: other(pack) })
    const without = (key: string) => Object.fromEntries(Object.entries(org).filter(([k]) => k !== key))
    expect(() => readPack('org', folder(without('languageKey')))).toThrow('languageKey is a non-empty string with no space')
    for (const languageKey of ['', 'tool language', 3]) {
      expect(() => readPack('org', folder({ ...org, languageKey }))).toThrow('languageKey is a non-empty string with no space')
    }
    for (const translationFeedback of ['words', 'a b@c.org', 'words@example.org?body=draft', 'a@b.org,c@d.org', 'words@example.org&cc=x@y.org', 'words@-example.org', 'words..team@example.org', '.words@example.org', 'words@example-.org']) {
      expect(() => readPack('org', folder({ ...org, translationFeedback }))).toThrow('translationFeedback is one email address')
    }
    for (const pack of [without('translationFeedback')]) {
      expect(() => readPack('org', folder(pack))).toThrow('translationFeedback is one email address')
    }
    expect(readPack('org', folder({ ...org, translationFeedback: null })).translationFeedback).toBeNull()
    expect(readPack('org', folder({ ...org, translationFeedback: 'first.last+words@mail.example-org.ac.uk' })).translationFeedback).toBe(
      'first.last+words@mail.example-org.ac.uk',
    )
  })

  it('holds the neutral pack to no organisation, no logo, no words and no address', () => {
    const named = { ...neutral, 'pack.json': JSON.stringify({ name: 'Example Org', logo: null, words: [], ...settings }) }
    expect(() => readPack(NEUTRAL, brands({ neutral: named }))).toThrow('the neutral pack names no organisation')
    const marked = other({ name: null, logo: { alt: 'Example Org' }, words: [], ...settings })
    expect(() => readPack(NEUTRAL, brands({ neutral: marked }))).toThrow('the neutral pack names no organisation')
    const worded = { ...neutral, 'pack.json': JSON.stringify({ name: null, logo: null, words: ['Example'], ...settings }) }
    expect(() => readPack(NEUTRAL, brands({ neutral: worded }))).toThrow('the neutral pack names no organisation')
    const addressed = { ...neutral, 'pack.json': JSON.stringify({ name: null, logo: null, words: [], ...settings, translationFeedback: 'words@example.org' }) }
    expect(() => readPack(NEUTRAL, brands({ neutral: addressed }))).toThrow('the neutral pack names no organisation')
  })
})

describe('a pack’s two stylesheets', () => {
  const css = (id: string, file: string) => withoutComments(readFileSync(join(BRANDS, id, file), 'utf8'))
  const besidesFaces = (sheet: string) => sheet.replace(/@font-face\s*\{[^{}]*\}/gi, '').trim()
  /** A string, whole, with the `url(` it is the address of, if any: `withoutComments` leaves none open and no address without quotes. */
  const STRINGS = /((?<![\w\u0080-\uffff-])url\(\s*)?("(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*')/gi
  /** The addresses and the families that faces declare, none from the text of a string. */
  const facesIn = (faces: string) => ({
    urls: [...faces.matchAll(STRINGS)].flatMap(([, address, text = '']) => (address === undefined ? [] : [text.slice(1, -1)])),
    families: faceFamilies(faces),
  })
  /** The same by plain patterns, a comment's marks in a string taken for a comment's: this test's first reading, kept so that nothing it refused passes. */
  const plainFacesIn = (sheet: string) => {
    const faces = sheet.replace(/\/\*[\s\S]*?\*\//g, '')
    return { urls: [...faces.matchAll(/url\(\s*['"]?([^'")]*)/gi)].map(([, url = '']) => url), families: faceFamilies(faces) }
  }
  /** Holds a sheet's faces to a pack's own files: by both readings one address to a family, each file there, and by the first in each face alone. */
  const expectOwnFaces = (sheet: string, assets: string[]) => {
    // Its colons and braces made letters, a string still names a family, and can declare or end nothing.
    const faces = withoutComments(sheet).replace(STRINGS, (text) => text.replace(/[:{}]/g, 'x'))
    for (const { urls, families } of [facesIn(faces), plainFacesIn(sheet)]) {
      expect(urls.length).toBe(families.length)
      for (const url of urls) expect(assets).toContain(url)
    }
    for (const [face] of faces.matchAll(/@font-face\s*\{[^{}]*\}/gi)) {
      const { urls, families } = facesIn(face)
      expect([urls.length, families.length]).toEqual([1, 1])
    }
  }

  it.each(packIds())('the %s pack declares its faces in typeface.css alone, and nothing else there', (id) => {
    // A page that loads the typeface its own way takes `tokens.css` and gets no second copy (the Finisher, the lobbies).
    expect(css(id, 'tokens.css')).not.toMatch(/@font-face/i)
    expect(besidesFaces(css(id, 'typeface.css'))).toBe('')
  })

  it('sees a rule between two strings that hold a comment’s marks, as a browser does (Codex, UVT-53)', () => {
    const sheet = '@font-face { src: local("/*"); }\n:root { --cds-button-primary: #ffffff; }\n@font-face { src: local("*/"); }\n/* :root { } */'
    expect(besidesFaces(withoutComments(sheet))).toBe(':root { --cds-button-primary: #ffffff; }')
  })

  it.each([
    ['an address in a string', `@font-face { font-family: A; src: local("/* url('./assets/a.woff2') */"); }`],
    ['an address in a string without a comment’s marks', `@font-face { font-family: A; src: local("url('./assets/a.woff2')"); }`],
    ['a family in a string', `@font-face { src: url('./assets/a.woff2'), local("/* ;font-family: A */"); }`],
    ['another function’s address', `@font-face { font-family: A; src: local("/*"), xurl("./assets/a.woff2"), local("*/"); }`],
    ['a family named by a colon', `@font-face { font-family: ":"; src: local("A"); }`],
    ['a family after a brace in a string', `@font-face { src: local("/*}*/"); font-family: A; }`],
    ['a family in another function’s brackets', `@font-face { src: url("./assets/a.woff2"), local("/*"), x( font-family: A), local("*/"); }`],
    ['a face beside one with two files', `@font-face { font-family: A; src: local("A"); }\n@font-face { font-family: B; src: url('./assets/b.woff2'), url('./assets/b.woff'); }`],
    ['the same, a comment’s marks in their strings', `@font-face { font-family: A; src: local("/*"); }\n@font-face { font-family: B; src: url('./assets/b.woff2'), url('./assets/b.woff'), local("*/"); }`],
  ])('refuses a face with no file of its own, or no name: %s (Codex, UVT-53)', (_, sheet) => {
    expect(() => expectOwnFaces(sheet, ['./assets/a.woff2', './assets/b.woff2', './assets/b.woff'])).toThrow(/^expected/)
  })

  it('takes faces that each have their own file, whatever their strings say', () => {
    const sheet = `/* url("x") */ @font-face { font-family: 'A: One'; src: local('A'), URL( "./assets/a.woff2" ) format("woff2"); }\n@font-face { font-family: B; src: url('./assets/b.woff2'); }`
    expectOwnFaces(sheet, ['./assets/a.woff2', './assets/b.woff2'])
  })

  it.each(packIds())('the %s pack’s faces come from its own assets, each file there', (id) => {
    const assets = packMarks(id).assets.map((asset) => `./assets/${asset.name}`)
    expectOwnFaces(readFileSync(join(BRANDS, id, 'typeface.css'), 'utf8'), assets)
  })
})

describe('a pack’s marks', () => {
  const acme = {
    ...other(org),
    'tokens.css':
      ':root { --acme-blue: #1A2B3C; --acme-sand: #fa6; --acme-veil: #11223380; --acme-white: #fff; --acme-black: #000000; --text-primary: #445566; }\n/* --acme-old: #abcdef; @font-face { font-family: Old } */',
    'typeface.css': "@font-face { font-family: 'Brisk Serif'; src: url('./assets/face.woff2') }\n/* @font-face { font-family: Gone } */",
    'assets/face.woff2': 'wOF2 a face',
    'assets/empty.txt': '',
  }

  it('are read from its folder alone: its words, prefix, colours but white and black, faces and assets', () => {
    const marks = packMarks('acme', brands({ neutral, acme }))
    expect(marks.words).toEqual(['Example Org', 'Example'])
    expect(marks.prefix).toBe('--acme-')
    expect(marks.colours).toEqual(['#112233', '#1a2b3c', '#ffaa66'])
    expect(marks.faces).toEqual(['brisk serif'])
    expect(marks.assets.map((asset) => asset.name).sort()).toEqual(['face.woff2', 'logo.svg'])
  })

  it('count a face wherever the pack declares it, so none hides in tokens.css', () => {
    const folder = brands({ neutral, acme: { ...acme, 'tokens.css': '@font-face { font-family: Second Face }' } })
    expect(packMarks('acme', folder).faces).toEqual(['second face', 'brisk serif'])
  })

  it('are none for the neutral pack, but its palette’s', () => {
    const marks = packMarks(NEUTRAL)
    expect([marks.words, marks.faces, marks.assets]).toEqual([[], [], []])
    expect(marks.prefix).toBe('--neutral-')
  })

  it('write a colour one way, its alpha aside, and refuse a length CSS does not write', () => {
    expect(['FA6', 'fa68', '1A2B3C', '1a2b3c80'].map(colour)).toEqual(['#ffaa66', '#ffaa66', '#1a2b3c', '#1a2b3c'])
    expect(colour('12345')).toBeUndefined()
  })
})
