/**
 * The brand packs and the build's choice of one (VNG-2,
 * `scripts/brand-packs.mjs`). The invariants: every folder under `brands/` is
 * a pack with its `pack.json` and `tokens.css`, or nothing builds; Vite's own
 * modes build the neutral pack and any other mode a pack or nothing; a pack's
 * data has its shape, its logo declared exactly where its image is.
 */

import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import { NEUTRAL, packForMode, packIds, readPack } from '../scripts/brand-packs.mjs'
import { temporaryFolder } from '../scripts/check-build.mjs'

const made: string[] = []
afterEach(() => {
  for (const folder of made.splice(0)) rmSync(folder, { recursive: true, force: true })
})

/** A packs' folder in a temporary folder: each pack's files, by path within the pack, with their text. */
function brands(packs: Record<string, Record<string, string>>): string {
  const folder = temporaryFolder('vng-brand-packs-test-')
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
}
const other = (pack: object, logo = true) => ({
  'pack.json': JSON.stringify(pack),
  'tokens.css': ':root {}',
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

  it('refuses a folder without its pack.json or tokens.css, so no pack drops out unseen', () => {
    expect(() => packIds(brands({ neutral, org: { 'tokens.css': '' } }))).toThrow('brands/org/ has no pack.json')
    expect(() => packIds(brands({ neutral, org: { 'pack.json': '{}' } }))).toThrow('brands/org/ has no tokens.css')
    const folder = brands({ neutral, org: { 'pack.json': '{}' } })
    mkdirSync(join(folder, 'org', 'tokens.css'))
    expect(() => packIds(folder)).toThrow('brands/org/ has no tokens.css')
  })

  it('refuses a pack named as one of Vite’s modes, which no mode could build', () => {
    for (const id of ['production', 'development', 'test', 'local']) {
      expect(() => packIds(brands({ neutral, [id]: other(org) }))).toThrow(`brands/${id}/ is named as a Vite mode`)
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
