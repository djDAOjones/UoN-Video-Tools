/**
 * The gate's build check (VNG-15, `scripts/check-build.mjs`): what it finds
 * in a build's folder, on hand-made builds. The invariant: a build that would
 * load nothing, load a file it lacks, reach outside the base path, name an
 * unbuilt source or carry a face other than the pack's is never passed; and
 * (VNG-2) a neutral build carrying any mark of another pack, or another
 * pack's build lacking one of its own, is never passed. The real builds are
 * checked by `npm run check:build` in the gate.
 */

import { mkdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { deflateSync } from 'node:zlib'

import { afterEach, describe, expect, it } from 'vitest'

import { packMarks } from '../../shared/brand/packs.mjs'
import { brandProblems, keyProblems, problems, temporaryFolder } from '../scripts/check-build.mjs'

const base = '/UoN-Video-Tools/name-graphics/'
const made: string[] = []
afterEach(() => {
  for (const folder of made.splice(0)) rmSync(folder, { recursive: true, force: true })
})

/** A build's folder: `index.html` with `head` in its head and `body` in its body, and the files named. */
function build(head: string, files: Record<string, string | Buffer> = {}, body = '<div id="root"></div>'): string {
  // The script's own guard: never a folder inside the repository, whatever TMPDIR says.
  const folder = temporaryFolder('vng-check-build-test-')
  made.push(folder)
  mkdirSync(join(folder, 'assets'))
  writeFileSync(join(folder, 'index.html'), `<!doctype html><html><head>${head}</head><body>${body}</body></html>`)
  for (const [name, text] of Object.entries(files)) {
    mkdirSync(dirname(join(folder, name)), { recursive: true })
    writeFileSync(join(folder, name), text)
  }
  return folder
}

const entry = `<script type="module" crossorigin src="${base}assets/app.js"></script>`
const sheet = `<link rel="stylesheet" crossorigin href="${base}assets/app.css">`
const good = { 'assets/app.js': '', 'assets/app.css': 'body{font-family:var(--font-body)}' }

describe('the build check', () => {
  it('passes a build whose entry and stylesheet lie under the base and are in it', () => {
    expect(problems(build(entry + sheet, good), base)).toEqual([])
  })

  it('finds no index.html', () => {
    const folder = build('')
    rmSync(join(folder, 'index.html'))
    expect(problems(folder, base)).toEqual(['no index.html'])
  })

  it('finds a missing entry beside a second module that is there (a regression: Codex, step 2)', () => {
    const second = `<script type="module" src="${base}assets/other.js"></script>`
    const found = problems(build(entry + second + sheet, { 'assets/app.css': good['assets/app.css'], 'assets/other.js': '' }), base)
    expect(found).toContain(`index.html loads ${base}assets/app.js, not in the build`)
  })

  it('finds a script, stylesheet or preload outside the base path', () => {
    const outside = '<script type="module" src="https://example.com/app.js"></script><link rel="modulepreload" href="/assets/x.js">'
    const found = problems(build(entry + sheet + outside, good), base)
    expect(found).toContain(`index.html loads https://example.com/app.js, outside ${base}`)
    expect(found).toContain(`index.html loads /assets/x.js, outside ${base}`)
  })

  it('reads every way HTML quotes an attribute (a regression: Codex, step 2)', () => {
    const quoted = `<script defer src='${base}assets/legacy.js'></script><script src=${base}assets/bare.js></script>`
    const found = problems(build(entry + sheet + quoted, good), base)
    expect(found).toContain(`index.html loads ${base}assets/legacy.js, not in the build`)
    expect(found).toContain(`index.html loads ${base}assets/bare.js, not in the build`)
  })

  it('resolves an address as the browser does: a query is the same file, a folder is not one', () => {
    const query = `<script type="module" src="${base}assets/app.js?v=2"></script>`
    expect(problems(build(query + sheet, good), base)).toEqual([])
    const folder = `<script type="module" src="${base}assets"></script>`
    expect(problems(build(folder + sheet, good), base)).toContain(`index.html loads ${base}assets, not in the build`)
  })

  it('finds no mount when it is commented out, and reads its id in any quoting (a regression: Codex, step 2)', () => {
    const missing = problems(build(entry + sheet, good, '<!-- <div id="root"></div> -->'), base)
    expect(missing).toContain('index.html has no empty #root for the React entry')
    expect(problems(build(entry + sheet, good, "<div id='root'></div>"), base)).toEqual([])
  })

  it('resolves from the page’s <base href> where it has one (a regression: Codex, step 2)', () => {
    const relative = '<base href="/"><script defer src="support.js"></script>'
    expect(problems(build(entry + sheet + relative, { ...good, 'support.js': '' }), base)).toContain(`index.html loads support.js, outside ${base}`)
  })

  it('reads rel as a list of tokens in any case: alternate stylesheets and preloads are checked (a regression: Codex, step 2)', () => {
    const links = '<link rel="alternate stylesheet" href="https://example.com/x.css"><link rel="preload" as="script" href="/x.js">'
    const found = problems(build(entry + sheet + links, good), base)
    expect(found).toContain(`index.html loads https://example.com/x.css, outside ${base}`)
    expect(found).toContain(`index.html loads /x.js, outside ${base}`)
    const upper = `<link rel="Stylesheet" href="${base}assets/app.css">`
    expect(problems(build(entry + upper, good), base)).toEqual([])
    const alternate = `<link rel="alternate stylesheet" href="${base}assets/app.css">`
    expect(problems(build(entry + alternate, good), base)).toContain('index.html loads no stylesheet')
  })

  it('finds a build that loads no module script or no stylesheet', () => {
    expect(problems(build(sheet, good), base)).toContain('index.html loads no module script')
    expect(problems(build(entry, good), base)).toContain('index.html loads no stylesheet')
  })

  it('finds an unbuilt source named', () => {
    expect(problems(build(entry + sheet + '<script type="module" src="/src/root.tsx"></script>', good), base)).toContain(
      'index.html names an unbuilt source under /src/',
    )
  })

  it('finds a bundled font file and a stylesheet naming IBM Plex', () => {
    const found = problems(build(entry + sheet, { ...good, 'assets/app.css': "body{font-family:'IBM Plex Sans'}", 'assets/face.woff2': '' }), base)
    expect(found).toContain('a font file is bundled: assets/face.woff2')
    expect(found).toContain('assets/app.css names IBM Plex')
  })

  it('finds a face embedded in a stylesheet, which leaves no font file (a regression: Codex, step 2)', () => {
    const embedded = '@font-face{font-family:x;src:url(data:font/woff2;base64,AAAA)}'
    expect(problems(build(entry + sheet, { ...good, 'assets/app.css': embedded }), base)).toContain('assets/app.css declares a font face')
  })

  it('finds a face in the page’s own <style> or in a script (a regression: Codex, step 2)', () => {
    const inline = '<style>@font-face{font-family:x;src:url(data:font/woff2;base64,AAAA)}</style>'
    const found = problems(build(entry + sheet + inline, { ...good, 'assets/app.js': "s.textContent='IBM Plex Sans'" }), base)
    expect(found).toContain('index.html declares a font face')
    expect(found).toContain('assets/app.js names IBM Plex')
  })

  it('refuses a temporary folder inside the repository', () => {
    const before = process.env['TMPDIR']
    process.env['TMPDIR'] = join(import.meta.dirname, '..')
    try {
      expect(() => temporaryFolder('vng-check-build-test-')).toThrow(/inside the repository/)
    } finally {
      if (before === undefined) delete process.env['TMPDIR']
      else process.env['TMPDIR'] = before
    }
  })
})

// A packs' folder of its own: the neutral pack and a made-up one, Acme, whose marks are written here and nowhere in
// the code, so the check is seen to read them from the pack alone.
const face = Buffer.from('wOF2 made-up bytes, 7f3a9c, not a font')
const licence = 'A made-up licence for a made-up face, 7f3a9c.\n'
const logo = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10">\n  <path d="M1 1h8v8H1z" fill="currentColor"/>\n</svg>\n'
const acmeTokens = `/* --acme-ignored: #123456; a comment is no colour */
:root { --acme-blue: #1A2B3C; --acme-sand: #fa6; --acme-white: #FFF; --acme-ink: #000000ff; --text-primary: var(--acme-blue); }`

/** Acme's typeface, in the sheet a pack keeps it in. */
const acmeTypeface = `@font-face { font-family: 'Brisk Serif'; src: url('./assets/face.woff2') format('woff2'); }`

/** A packs' folder: the neutral pack, its tokens `neutral`, and, unless `alone`, Acme. */
function brands(neutral = ':root { --neutral-grey: #161616; }', alone = false): string {
  const folder = temporaryFolder('vng-check-build-brands-')
  made.push(folder)
  const write = (name: string, data: string | Buffer) => {
    mkdirSync(dirname(join(folder, name)), { recursive: true })
    writeFileSync(join(folder, name), data)
  }
  write('neutral/pack.json', JSON.stringify({ name: null, logo: null, words: [], languageKey: 'tool:language', translationFeedback: null }))
  write('neutral/tokens.css', neutral)
  write('neutral/typeface.css', '')
  if (alone) return folder
  write(
    'acme/pack.json',
    JSON.stringify({
      name: 'Acme University',
      logo: { alt: 'Acme University' },
      words: ['Acme', 'AU'],
      languageKey: 'acme-tool:language',
      translationFeedback: 'words@acme.example',
    }),
  )
  write('acme/tokens.css', acmeTokens)
  write('acme/typeface.css', acmeTypeface)
  write('acme/assets/logo.svg', logo)
  write('acme/assets/face.woff2', face)
  write('acme/assets/LICENCE.txt', licence)
  return folder
}

/** A neutral build, its stylesheet `css` and its script `js`, and the files named. */
function neutral(css = 'body{color:#161616}', js = 'console.log(1)', files: Record<string, string | Buffer> = {}, body?: string): string {
  return build(entry + sheet, { 'assets/app.js': js, 'assets/app.css': css, ...files }, body)
}

/** An Acme build carrying all of its marks, but those `without` names, and the files named. */
function acme(without: string[] = [], files: Record<string, string | Buffer> = {}): string {
  const prefix = without.includes('prefix') ? '--x-' : '--acme-'
  const css = [
    without.includes('face') ? '' : `@font-face{font-family:Brisk Serif;src:url(${base}assets/face-1.woff2)}`,
    `:root{${prefix}blue:${without.includes('colour') ? 'var(--x)' : '#1a2b3c'};${prefix}sand:#ffaa66}`,
  ].join('')
  return build(entry + sheet, {
    'assets/app.js': without.includes('word') ? 'const n="Acme University"' : 'const n="Acme University",w="AU"',
    'assets/app.css': css,
    ...(without.includes('font') ? {} : { 'assets/face-1.woff2': face }),
    ...(without.includes('logo') ? {} : { 'assets/logo-1.svg': logo }),
    ...(without.includes('licence') ? {} : { 'assets/LICENCE.txt': licence }),
    ...files,
  })
}

describe('the brand packs in the build check (VNG-2)', () => {
  it('reads a pack’s marks from its folder alone: its words, prefix, colours but white and black, faces and assets', () => {
    const marks = packMarks('acme', brands())
    expect(marks.words).toEqual(['Acme University', 'Acme', 'AU'])
    expect(marks.prefix).toBe('--acme-')
    expect(marks.colours).toEqual(['#1a2b3c', '#ffaa66'])
    expect(marks.faces).toEqual(['brisk serif'])
    expect(marks.assets.map((asset) => asset.name).sort()).toEqual(['LICENCE.txt', 'face.woff2', 'logo.svg'])
  })

  it('passes a neutral build that carries nothing of another pack', () => {
    expect(brandProblems(neutral(), base, 'neutral', brands())).toEqual([])
  })

  it('fails with no pack beside the neutral one, which would hold the neutral build to nothing', () => {
    expect(brandProblems(neutral(), base, 'neutral', brands(undefined, true))).toEqual([
      'shared/brand/ has no pack beside the neutral one, so the neutral build is held to nothing',
    ])
  })

  it('finds another pack’s colour from a contaminated neutral palette, in any way CSS writes it', () => {
    // The neutral pack's own tokens name the colour: it is still Acme's, read from Acme alone.
    const folder = brands(':root { --neutral-grey: #161616; --text-primary: #1a2b3c; }')
    expect(brandProblems(neutral(':root{--text-primary:#1A2B3C}'), base, 'neutral', folder)).toEqual([
      "the neutral build carries acme's colour #1a2b3c",
    ])
    expect(brandProblems(neutral('a{color:#fa6}'), base, 'neutral', folder)).toEqual(["the neutral build carries acme's colour #ffaa66"])
    expect(brandProblems(neutral('a{color:rgb(26 43 60 / 50%)}'), base, 'neutral', folder)).toEqual([
      "the neutral build carries acme's colour #1a2b3c",
    ])
    // Translucent, as the minifier writes it: an alpha byte (a regression: Codex, step 3).
    expect(brandProblems(neutral('a{color:#1a2b3c80}'), base, 'neutral', folder)).toEqual(["the neutral build carries acme's colour #1a2b3c"])
    expect(brandProblems(neutral('a{color:#fa68}'), base, 'neutral', folder)).toEqual(["the neutral build carries acme's colour #ffaa66"])
    expect(brandProblems(neutral('a{color:#fff;background:#000}'), base, 'neutral', folder)).toEqual([])
  })

  it('finds each of another pack’s marks planted in a neutral build', () => {
    const folder = brands()
    const found = (css: string, js = 'console.log(1)', files: Record<string, string | Buffer> = {}) => brandProblems(neutral(css, js, files), base, 'neutral', folder)
    expect(found('body{}', 'const n="Acme  University"')).toEqual([
      `the neutral build carries acme's word "Acme University"`,
      `the neutral build carries acme's word "Acme"`,
    ])
    expect(found('body{}', 'const s="au"')).toEqual([`the neutral build carries acme's word "AU"`])
    // The prefix holds the pack's id, a word of its own here.
    expect(found(':root{--acme-x:1px}')).toContain("the neutral build carries acme's prefix --acme-")
    expect(found('h1{font-family:"Brisk Serif",serif}')).toEqual(["the neutral build carries acme's face brisk serif"])
    expect(found('body{}', 'x', { 'assets/f-1.bin': Buffer.concat([Buffer.from('xx'), face]) })).toEqual(["the neutral build carries acme's asset face.woff2"])
    // By its base64 in any text, and by its bytes inside a data: URL that holds more than the file.
    expect(found('body{}', `const f="${face.toString('base64')}"`)).toEqual(["the neutral build carries acme's asset face.woff2"])
    const padded = Buffer.concat([Buffer.from('x'), face]).toString('base64')
    expect(padded.includes(face.toString('base64'))).toBe(false)
    expect(found(`h1{background:url(data:font/woff2;base64,${padded})}`)).toEqual(["the neutral build carries acme's asset face.woff2"])
    // An SVG inlined as Vite inlines one: its quotes swapped, its spaces and its markup escaped.
    const inlined = logo.trim().replace(/"/g, "'").replace(/>\s+</g, '><').replace(/</g, '%3c').replace(/>/g, '%3e').replace(/\s+/g, '%20')
    expect(found('body{}', `const u="data:image/svg+xml,${inlined}"`)).toEqual(["the neutral build carries acme's asset logo.svg"])
    expect(found('body{}', 'x', { 'assets/notes.txt': `Licence\n${licence}` })).toEqual(["the neutral build carries acme's asset LICENCE.txt"])
    // An image's copyright field, readable text inside a binary file (a regression: Codex, step 3).
    const png = Buffer.concat([
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 30]),
      Buffer.from('tEXtCopyright\0Acme University, 2026'),
      Buffer.from([0xde, 0xad, 0xbe, 0xef]),
    ])
    expect(found('body{}', 'x', { 'assets/header.png': png })).toEqual([
      `the neutral build carries acme's word "Acme University"`,
      `the neutral build carries acme's word "Acme"`,
    ])
    // A word shorter than any run of text, alone in a binary field; a word in a shipped file's name (Codex, step 3).
    const short = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0, 1]), Buffer.from('tEXtAuthor\0AU'), Buffer.from([0xde, 0xad])])
    expect(found('body{}', 'x', { 'assets/credit.png': short })).toEqual([`the neutral build carries acme's word "AU"`])
    expect(found('body{}', 'x', { 'Acme/header.png': Buffer.from([0xde, 0xad]) })).toEqual([`the neutral build carries acme's word "Acme"`])
    // A colour inside an SVG inlined in a quoted data: URL, past the SVG's own brackets (a regression: Codex, step 3).
    const svg = "url(\"data:image/svg+xml,%3csvg%3e%3cg%20transform='translate(2%202)'%3e%3cpath%20fill='%231a2b3c'/%3e%3c/g%3e%3c/svg%3e\")"
    expect(found(`h1{background:${svg}}`)).toEqual(["the neutral build carries acme's colour #1a2b3c"])
    // A PNG's text fields read within their chunks: a word at a field's end, its checksum's first byte a digit, and
    // a compressed field (a regression: Codex, step 3).
    const chunk = (type: string, data: Buffer, crc: Buffer) => {
      const length = Buffer.alloc(4)
      length.writeUInt32BE(data.length)
      return Buffer.concat([length, Buffer.from(type, 'latin1'), data, crc])
    }
    const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
    const credited = Buffer.concat([signature, chunk('tEXt', Buffer.from('Copyright\0AU', 'latin1'), Buffer.from([0x38, 0x3b, 0xcb, 0x8f]))])
    expect(found('body{}', 'x', { 'assets/credited.png': credited })).toEqual([`the neutral build carries acme's word "AU"`])
    const zipped = Buffer.concat([signature, chunk('zTXt', Buffer.concat([Buffer.from('Author\0\0'), deflateSync('Acme University')]), Buffer.alloc(4))])
    expect(found('body{}', 'x', { 'assets/zipped.png': zipped })).toEqual([
      `the neutral build carries acme's word "Acme University"`,
      `the neutral build carries acme's word "Acme"`,
    ])
    // A word after a string's escape, as a script or JSON writes a line break (a regression: Codex, step 3).
    expect(found('body{}', 'x', { 'captions.json': '{"credits":"Credits\\nAU"}' })).toEqual([`the neutral build carries acme's word "AU"`])
    expect(found('body{}', 'const c="by\\u0020AU"')).toEqual([`the neutral build carries acme's word "AU"`])
    // The same files inlined by Vite as base64 data: URLs, searched as the files are (a regression: Codex, step 3).
    const inline = (bytes: Buffer, type: string) => `const u="data:${type};base64,${bytes.toString('base64')}"`
    expect(found('body{}', inline(Buffer.from('{"credits":"Credits\\nAU"}'), 'application/json'))).toEqual([
      `the neutral build carries acme's word "AU"`,
    ])
    expect(found('body{}', inline(zipped, 'image/png'))).toEqual([
      `the neutral build carries acme's word "Acme University"`,
      `the neutral build carries acme's word "Acme"`,
    ])
  })

  it('reads words as whole words, so a longer one is not taken for a mark', () => {
    expect(brandProblems(neutral('body{}', 'const caught=autumn,AUx=1'), base, 'neutral', brands())).toEqual([])
  })

  it('scans a source map’s sources as paths from the repository’s root, and its sources’ content as it is', () => {
    const root = realpathSync(resolve(import.meta.dirname, '..', '..'))
    const map = (sources: string[], sourcesContent: string[] = [], packs?: string) => {
      const folder = neutral()
      const at = realpathSync(join(folder, 'assets'))
      writeFileSync(join(at, 'app.js.map'), JSON.stringify({ version: 3, sources: sources.map((s) => relative(at, join(root, s))), sourcesContent, mappings: '' }))
      return brandProblems(folder, base, 'neutral', packs)
    }
    // The real packs: the build climbs from the system's temporary folder through the machine's folders to the
    // repository, which carry the repository's name here and in CI, words a pack may hold; they are not the build's.
    expect(map(['node_modules/react/index.js', 'name-graphics/src/root.tsx'])).toEqual([])
    const folder = brands()
    expect(map(['shared/brand/acme/assets/logo.svg'], [], folder)).toEqual([`the neutral build carries acme's word "Acme"`])
    expect(map(['name-graphics/src/root.tsx'], ['// made for Acme University'], folder)).toEqual([
      `the neutral build carries acme's word "Acme University"`,
      `the neutral build carries acme's word "Acme"`,
    ])
  })

  it('sets the base path aside only where it begins an asset’s address, never in running text', () => {
    const folder = brands()
    const passes = `<script type="module" src="${base}assets/app.js"></script>`
    expect(brandProblems(build(passes + sheet, good), '/Acme/', 'neutral', folder)).toEqual([])
    const named = build(entry + sheet, good, `<div id="root"></div><p>Served from /Acme/assets/app.js</p>`)
    expect(brandProblems(named, '/Acme/', 'neutral', folder)).toEqual([`the neutral build carries acme's word "Acme"`])
    // After `=`, or quoted but naming no file the build holds, it is not an asset's address (a regression: Codex, step 3).
    const equals = build(entry + sheet, good, `<div id="root"></div><p>Build directory = /Acme/assets/</p>`)
    expect(brandProblems(equals, '/Acme/', 'neutral', folder)).toEqual([`the neutral build carries acme's word "Acme"`])
    const unbuilt = build(entry + sheet, good, `<div id="root"></div><a href="/Acme/assets/gone.js">x</a>`)
    expect(brandProblems(unbuilt, '/Acme/', 'neutral', folder)).toEqual([`the neutral build carries acme's word "Acme"`])
    // A built file's address, quoted in a page's text, is text (a regression: Codex, step 3).
    const quoted = build(entry + sheet, good, `<div id="root"></div><p>Image source: "/Acme/assets/app.js"</p>`)
    expect(brandProblems(quoted, '/Acme/', 'neutral', folder)).toEqual([`the neutral build carries acme's word "Acme"`])
    const example = build(entry + sheet, good, `<div id="root"></div><pre>&lt;img src="/Acme/assets/app.js"&gt;</pre>`)
    expect(brandProblems(example, '/Acme/', 'neutral', folder)).toEqual([`the neutral build carries acme's word "Acme"`])
    const styled = build(`<script type="module" src="/Acme/assets/app.js"></script><link rel="stylesheet" href="/Acme/assets/app.css">`, {
      'assets/app.js': 'const u=`/Acme/assets/app.css`',
      'assets/app.css': "h1{background:url('/Acme/assets/app.js')}",
    })
    expect(brandProblems(styled, '/Acme/', 'neutral', folder)).toEqual([])
    const addressed = build(`<script type="module" src="/Acme/assets/app.js"></script>` + `<link rel="stylesheet" href='/Acme/assets/app.css'>`, good)
    expect(brandProblems(addressed, '/Acme/', 'neutral', folder)).toEqual([])
  })

  it('passes a pack’s build carrying all of its marks and its licence', () => {
    expect(brandProblems(acme(), base, 'acme', brands())).toEqual([])
  })

  it('finds a pack’s build lacking a mark of its own, or its licence byte for byte, so a blind detector fails', () => {
    const folder = brands()
    expect(brandProblems(acme(['colour']), base, 'acme', folder)).toEqual(['the acme build lacks its colour #1a2b3c'])
    expect(brandProblems(acme(['word']), base, 'acme', folder)).toEqual([`the acme build lacks its word "AU"`])
    expect(brandProblems(acme(['prefix']), base, 'acme', folder)).toEqual(['the acme build lacks its prefix --acme-'])
    expect(brandProblems(acme(['face']), base, 'acme', folder)).toEqual(['the acme build lacks its face brisk serif'])
    expect(brandProblems(acme(['font']), base, 'acme', folder)).toEqual(['the acme build lacks its asset face.woff2'])
    expect(brandProblems(acme(['logo']), base, 'acme', folder)).toEqual(['the acme build lacks its asset logo.svg'])
    expect(brandProblems(acme(['licence']), base, 'acme', folder)).toEqual(['the acme build lacks its asset LICENCE.txt', 'the acme build lacks its licence assets/LICENCE.txt'])
    expect(brandProblems(acme([], { 'assets/LICENCE.txt': licence.trim(), 'assets/x.txt': licence }), base, 'acme', folder)).toEqual([
      'the acme build lacks its licence assets/LICENCE.txt',
    ])
  })

  it('passes a font and its face only in their own pack’s build, and IBM Plex in none', () => {
    const folder = brands()
    const own = acme()
    expect(problems(own, base, 'acme', folder)).toEqual([])
    expect(problems(own, base, 'neutral', folder)).toEqual(['assets/app.css declares a font face', 'a font file is bundled: assets/face-1.woff2'])
    const other = acme([], { 'assets/other.woff2': Buffer.from('another face'), 'assets/more.css': '@font-face{font-family:Other;src:url(x)}' })
    expect(problems(other, base, 'acme', folder)).toEqual(expect.arrayContaining(['a font file is bundled: assets/other.woff2', 'assets/more.css declares a font face']))
    const plex = acme([], { 'assets/plex.css': "@font-face{font-family:'IBM Plex Sans';src:url(x)}" })
    expect(problems(plex, base, 'acme', folder)).toEqual(expect.arrayContaining(['assets/plex.css declares a font face', 'assets/plex.css names IBM Plex']))
  })
})

describe('each build’s own language key (VNG-4)', () => {
  it('passes a build whose script carries its pack’s key, in any of the three quotes', () => {
    const folder = brands()
    expect(keyProblems(neutral('body{}', 'localStorage.getItem("tool:language")'), 'neutral', folder)).toEqual([])
    expect(keyProblems(neutral('body{}', "const k='acme-tool:language',a='words@acme.example'"), 'acme', folder)).toEqual([])
    expect(keyProblems(neutral('body{}', 'const k=`tool:language`'), 'neutral', folder)).toEqual([])
  })

  it('finds a build that lacks its key, carries another pack’s, or names it only in a stylesheet', () => {
    const folder = brands()
    expect(keyProblems(neutral(), 'neutral', folder)).toEqual(['the neutral build lacks its language key tool:language'])
    expect(keyProblems(neutral('body{}', 'const k="acme-tool:language"'), 'neutral', folder)).toEqual([
      'the neutral build lacks its language key tool:language',
      "the neutral build carries acme's language key acme-tool:language",
    ])
    // Its own key in a settings object, another's in the call that reads the store: both shipped, so a fault.
    const mixed = 'const s={k:"acme-tool:language",a:"words@acme.example"};localStorage.getItem("tool:language")'
    expect(keyProblems(neutral('body{}', mixed), 'acme', folder)).toEqual(["the acme build carries neutral's language key tool:language"])
    expect(keyProblems(neutral('/* "tool:language" */', 'console.log(1)'), 'neutral', folder)).toEqual([
      'the neutral build lacks its language key tool:language',
    ])
  })

  it('finds a pack’s build lacking its address, and a build carrying another pack’s (VNG-4)', () => {
    const folder = brands()
    expect(keyProblems(neutral('body{}', 'const k="acme-tool:language"'), 'acme', folder)).toEqual([
      'the acme build lacks its address words@acme.example',
    ])
    expect(keyProblems(neutral('body{}', 'const k="tool:language",a=`words@acme.example`'), 'neutral', folder)).toEqual([
      "the neutral build carries acme's address words@acme.example",
    ])
  })
})
