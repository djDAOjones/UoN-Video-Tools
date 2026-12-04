// The lobbies' pages are the render of their TSX source and nothing else
// (UVT-8, UVT-11): the page the deploy workflow's command builds equals a
// literal doctype and React's static render of lobby/Lobby.tsx, compiled here
// by the test's own loader, so a builder that dropped the doctype, read another
// source or compiled it differently fails. Each page is one file, its styles
// and font inlined and its logo drawn from where they live. Each edition for each of its
// homes links the tools at the owner's addresses, each opening as the whole
// window; the student lobby names nothing of the staff side anywhere in its
// text (rules, Always); only the logo whose drawing was checked is drawn;
// each page's one script is its own source called with that page's words in
// every language and nothing more; the repository tracks no page of its own;
// and the deploy workflow gathers the built staff lobby for the preview.
import assert from 'node:assert/strict'
import { Buffer } from 'node:buffer'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import ts from 'typescript'
import { ASSETS, LOGO_SHA256, loadTsx, lobbyLogo, lobbyStyles, parseArgs, renderLobby } from './build-lobby.mjs'

const ROOT = new URL('..', import.meta.url)
/** The lobby's folder and its modules, named here, not taken from the builder. */
const LOBBY = fileURLToPath(new URL('../lobby/', import.meta.url))
const SOURCE = join(LOBBY, 'Lobby.tsx')
const BUILDER = fileURLToPath(new URL('./build-lobby.mjs', import.meta.url))

/** Each edition for each home it is built for, as the owner settled them (UVT-11's Notes). */
const TARGETS = /** @type {const} */ ({
  'staff preview': { edition: 'staff', home: 'preview' },
  'staff xerte': { edition: 'staff', home: 'xerte' },
  'student xerte': { edition: 'student', home: 'xerte' },
})
const STAFF_PREVIEW = TARGETS['staff preview']
const STUDENT_XERTE = TARGETS['student xerte']

const XERTE = 'https://xerte.nottingham.ac.uk/'
/** Where better wording goes, on the owner's word "Same as Finisher" (held equal to the Finisher's below). */
const ADDRESS = 'joe.bell@nottingham.ac.uk'

/**
 * The tool links each page shows, name and address in order, written out from
 * the owner's records of 2026-12-04: on the preview the tools' folders beside
 * the lobby, Route Plotter at its Xerte page; on Xerte each tool's own page.
 */
const LINKS = {
  'staff preview': [
    ['UoN Staff Video Finisher', 'finisher/'],
    ['UoN Student Video Finisher', 'finisher-student/'],
    ['Route Plotter', `${XERTE}play_56450`],
    ['UoN Name Graphics Generator', 'name-graphics/'],
  ],
  'staff xerte': [
    ['UoN Staff Video Finisher', `${XERTE}play_56624`],
    ['UoN Student Video Finisher', `${XERTE}play_57300`],
    ['Route Plotter', `${XERTE}play_56450`],
  ],
  'student xerte': [
    ['UoN Student Video Finisher', `${XERTE}play_57300`],
    ['Route Plotter', `${XERTE}play_56450`],
  ],
}

/** Each page's tags in order, class and words: the staff lobby marks every tool; a tool with no address here is "Coming soon". */
const TAGS = {
  'staff preview': [
    ['tag tag--filled', 'Staff only'],
    ['tag', 'Everyone'],
    ['tag', 'Everyone'],
    ['tag', 'Everyone'],
  ],
  'staff xerte': [
    ['tag tag--filled', 'Staff only'],
    ['tag', 'Everyone'],
    ['tag', 'Everyone'],
    ['tag', 'Everyone'],
    ['tag tag--soon', 'Coming soon'],
  ],
  'student xerte': [['tag tag--soon', 'Coming soon']],
}

/** @param {import('node:test').TestContext} t */
const temp = (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'uvt-lobby-test-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  return dir
}

/**
 * The test's own loader: a lobby module compiled for React's automatic
 * runtime and run as CommonJS, at the language level the builder compiles to,
 * so a function's source reads the same; a relative import is a TypeScript
 * module beside the one importing it, in lobby/ or shared/.
 *
 * @param {string} file the module
 * @param {string} [from] the path its imports resolve from
 * @param {Map<string, any>} [seen] the modules run so far
 * @returns {any} its exports
 */
const load = (file, from = file, seen = new Map()) => {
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

const CONFIG = load(join(LOBBY, 'tools.ts'))
const { WORDS } = load(join(LOBBY, 'words.ts'))

/**
 * The page expected: the doctype and the component's render with the builder's styles and logo, each checked below.
 *
 * @param {{ edition: string, home: string }} target the edition and the home
 * @returns {string} the page
 */
const expected = (target) => {
  const props = { ...target, styles: lobbyStyles(), logo: lobbyLogo() }
  return `<!doctype html>\n${renderToStaticMarkup(createElement(load(SOURCE).Lobby, props))}\n`
}

/**
 * Text as React writes it into a page.
 *
 * @param {string} text the text
 * @returns {string} the text escaped
 */
const escaped = (text) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#x27;')

/**
 * Every string in a value, however deep.
 *
 * @param {unknown} value the value
 * @returns {string[]} its strings
 */
const strings = (value) =>
  typeof value === 'string' ? [value] : value && typeof value === 'object' ? Object.values(value).flatMap(strings) : []

test('the editions and homes built are the ones this test knows', () => {
  const built = Object.entries(CONFIG.EDITION_HOMES).flatMap(([edition, homes]) => homes.map((home) => `${edition} ${home}`))
  assert.deepEqual(built.sort(), Object.keys(TARGETS).sort())
})

test('the page the deploy command builds is a doctype and the static render of lobby/Lobby.tsx for the staff lobby on the preview', (t) => {
  const site = join(temp(t), '_site')
  execFileSync(process.execPath, [BUILDER, site, '--edition', 'staff', '--home', 'preview'], { encoding: 'utf8' })
  const page = readFileSync(join(site, 'index.html'), 'utf8')
  assert.equal(page, expected(STAFF_PREVIEW))
  assert.ok(page.startsWith('<!doctype html>\n<html lang="en-GB"><head>'))
})

for (const [name, target] of Object.entries(TARGETS)) {
  test(`${name}: the page is the render for its edition and home, titled, every link as the owner gave it`, () => {
    const page = renderLobby(target)
    assert.equal(page, expected(target))
    const title = target.edition === 'staff' ? 'UoN Staff Video Tools' : 'UoN Student Video Tools'
    assert.match(page, new RegExp(`<title>${title}</title>`))
    assert.match(page, new RegExp(`<h1 class="page-title" data-text="title">${title}</h1>`))
    // Every link on the page, in order, less the key its script puts its words
    // under: the skip link, the hidden machine-translation note's, each tool's,
    // opening as the whole window, never inside Xerte's frame, and the
    // edition's help link in a new tab.
    const help = escaped(CONFIG.HELP_LINKS[target.edition])
    const links = [...page.matchAll(/<a\b([^>]*)>([^<]*)<\/a>/g)].map((m) => [m[1].replace(/ data-text="[^"]*"/, ''), m[2]])
    assert.deepEqual(links, [
      [' class="skip-link" href="#main"', 'Skip to main content'],
      [` id="machine-note-link" href="mailto:${ADDRESS}"`, `Email better wording to ${ADDRESS}`],
      ...LINKS[name].map(([tool, href]) => [` href="${href}" target="_top"`, tool]),
      [` class="footer-contact-link" href="${help}" target="_blank" rel="noopener"`, WORDS['en-GB'][target.edition].help],
    ])
    assert.deepEqual([...page.matchAll(/<li class="(tag[^"]*)" data-text="[^"]*">([^<]*)<\/li>/g)].map((m) => [m[1], m[2]]), TAGS[name])
    // A tool with no address at this home is named, unlinked.
    for (const id of CONFIG.EDITION_TOOLS[target.edition]) {
      if (CONFIG.TOOLS[id].href[target.home] !== null) continue
      const { name: tool } = WORDS['en-GB'].common.tools[id]
      assert.ok(page.includes(`<li class="tool tool--soon"><h2 class="tool-name" data-text="tool.${id}.name">${tool}</h2>`), `${tool} is not shown unlinked`)
    }
    // Only the preview, unadvertised, asks not to be indexed.
    const robots = /<meta name="robots" content="noindex, nofollow"\/>/
    if (target.home === 'preview') assert.match(page, robots)
    else assert.doesNotMatch(page, robots)
  })
}

test("each tool's address is the config's, and the config's are the owner's", () => {
  for (const [name, target] of Object.entries(TARGETS)) {
    const addresses = CONFIG.EDITION_TOOLS[target.edition].map((id) => CONFIG.TOOLS[id].href[target.home]).filter((h) => h !== null)
    assert.deepEqual(addresses, LINKS[name].map(([, href]) => href), name)
  }
  assert.deepEqual(CONFIG.LOBBY_ADDRESSES, { staff: `${XERTE}play_57302`, student: `${XERTE}play_57303` })
  assert.equal(CONFIG.TOOLS.nameGraphics.href.xerte, null, 'Name Graphics is "Coming soon" on Xerte until it ships (VNG-9)')
  // The staff lobby gives staff the student lobby's address to send on.
  assert.ok(renderLobby(STAFF_PREVIEW).includes(`<span class="snippet-text" id="student-lobby-address" lang="en-GB">${XERTE}play_57303</span>`))
})

/** The words only the staff lobby shows, in every language: its own, less any the student lobby or every lobby also shows. */
const STAFF_ONLY = (() => {
  const languages = Object.values(WORDS)
  const elsewhere = new Set(languages.flatMap((words) => [...strings(words.student), ...strings(words.common)]))
  return [...new Set(languages.flatMap((words) => strings(words.staff)))].filter((s) => !elsewhere.has(s))
})()

/** The staff side's addresses: the staff Finisher's on each home, the staff lobby's own and its help link. */
const STAFF_ADDRESSES = [CONFIG.TOOLS.finisherStaff.href.preview, CONFIG.TOOLS.finisherStaff.href.xerte, CONFIG.LOBBY_ADDRESSES.staff, CONFIG.HELP_LINKS.staff]

/** The inlined font, the one part of a page that is not text: base64, where any word may turn up by chance. */
const FONT = `data:font/woff2;base64,${readFileSync(ASSETS.font).toString('base64')}`

/**
 * Whatever of the staff side a page names, anywhere in its text, quoted or not:
 * in a comment, a style, a word or an attribute. Only the font is left out.
 *
 * @param {string} page the page
 * @returns {string[]} what it names
 */
const staffNamed = (page) => {
  const text = page.replace(FONT, '')
  return [
    ...STAFF_ONLY.filter((s) => text.includes(s) || text.includes(escaped(s))),
    ...STAFF_ADDRESSES.filter((a) => text.includes(a) || text.includes(escaped(a))),
    ...(text.match(/staff|kakitangan|教职员工|play_56624|play_57302|teams\.microsoft\.com/gi) ?? []),
  ]
}

test('the student lobby names nothing of the staff side: no staff word in any language, no staff address', () => {
  assert.ok(STAFF_ONLY.includes('UoN Staff Video Tools') && STAFF_ONLY.includes('Alat Video Kakitangan UoN'))
  assert.ok(STAFF_ADDRESSES.includes('finisher/'))
  const page = renderLobby(STUDENT_XERTE)
  assert.equal(page.split(FONT).length, 2, 'the font is inlined once')
  assert.deepEqual(staffNamed(page), [])
  // The search finds the staff side where it is.
  for (const target of [STAFF_PREVIEW, TARGETS['staff xerte']]) assert.ok(staffNamed(renderLobby(target)).length > 5)
})

test('the search for the staff side finds a staff address put anywhere in the student lobby, quoted or not', () => {
  const page = renderLobby(STUDENT_XERTE)
  for (const address of STAFF_ADDRESSES) {
    const places = {
      'a comment in the styles': page.replace('<style>', `<style>/* see ${address} */`),
      'a paragraph': page.replace('</main>', `<p>Go to ${escaped(address)} now</p></main>`),
      'an attribute': page.replace('<main', `<main data-note="go to ${escaped(address)}"`),
      'an unquoted attribute': page.replace('<main', `<main data-note=${escaped(address)}`),
    }
    for (const [place, changed] of Object.entries(places)) {
      assert.notEqual(changed, page, place)
      assert.ok(staffNamed(changed).length > 0, `${address} in ${place} is not found`)
    }
  }
})

/**
 * An exported `const` whose whole value is one string literal, read with TypeScript's parser.
 *
 * @param {string} path the module
 * @param {string} name the constant
 * @returns {string} its value
 */
const exportedString = (path, name) => {
  const source = ts.createSourceFile(path, readFileSync(path, 'utf8'), ts.ScriptTarget.ES2022, true)
  const found = []
  for (const statement of source.statements) {
    if (!ts.isVariableStatement(statement)) continue
    const exported = statement.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)
    const isConst = (statement.declarationList.flags & ts.NodeFlags.Const) !== 0
    for (const d of statement.declarationList.declarations) {
      if (ts.isIdentifier(d.name) && d.name.text === name && exported && isConst && d.initializer && ts.isStringLiteral(d.initializer)) {
        found.push(d.initializer.text)
      }
    }
  }
  assert.equal(found.length, 1, `${path} exports one const ${name}, a string literal`)
  return found[0]
}

test("better wording for a translated lobby goes where the Finisher's goes, on the owner's word \"Same as Finisher\"", () => {
  const finisher = exportedString(fileURLToPath(new URL('../finisher/src/config/feedback.ts', import.meta.url)), 'TRANSLATION_FEEDBACK_ADDRESS')
  const lobby = exportedString(join(LOBBY, 'tools.ts'), 'TRANSLATION_FEEDBACK_ADDRESS')
  assert.equal(lobby, finisher)
  assert.equal(CONFIG.TRANSLATION_FEEDBACK_ADDRESS, finisher)
})

test('the page is one file: Carbon\'s tokens, the brand\'s, Lora under its licence, the lobby\'s styles and the logo, inlined in that order', () => {
  const page = renderLobby(STAFF_PREVIEW)
  const style = page.match(/<style>([\s\S]*)<\/style>/)?.[1] ?? ''
  const read = (/** @type {string} */ path) => readFileSync(path, 'utf8').trim()
  const at = [read(ASSETS.carbon), read(ASSETS.brand), read(ASSETS.licence), "@font-face {\n  font-family: 'Lora';", read(ASSETS.lobby)].map((part) => style.indexOf(part))
  assert.ok(at.every((i) => i !== -1), `a part is missing: ${at}`)
  assert.deepEqual([...at].sort((a, b) => a - b), at, 'the parts are out of order')
  // The licence sits in a comment that closes before the font it covers.
  const opened = style.lastIndexOf('/*', at[2])
  const closed = style.indexOf('*/', at[2])
  assert.ok(opened !== -1 && style.slice(opened, at[2]).indexOf('*/') === -1 && closed < at[3])
  const font = style.match(/src: url\('data:font\/woff2;base64,([A-Za-z0-9+/=]+)'\) format\('woff2'\);/)?.[1] ?? ''
  assert.ok(Buffer.from(font, 'base64').equals(readFileSync(ASSETS.font)))
  // The logo, drawn inline: the shared file's shapes, every one, in order, as one even-odd path in its view box.
  const svg = readFileSync(ASSETS.logo, 'utf8')
  const shapes = [...svg.matchAll(/<path\b[^>]*\sd="([^"]+)"/g)].map((m) => m[1])
  assert.equal(shapes.length, 44)
  const drawn = `<svg class="brand-logo" viewBox="0 0 197 72" role="img" aria-label="University of Nottingham" lang="en-GB" xmlns="http://www.w3.org/2000/svg"><path fill="currentColor" fill-rule="evenodd" d="${shapes.join(' ')}"></path></svg>`
  assert.ok(page.includes(drawn), 'the logo is not the shared file\'s shapes, drawn as one path')
  assert.equal(page.match(/<svg class="brand-logo"/g)?.length, 1)
  // Every other drawing is a tile's arrow, hidden from assistive technology.
  assert.deepEqual([...page.matchAll(/<svg\b[^>]*>/g)].slice(1).map((m) => m[0]), Array(4).fill('<svg class="tool-arrow" viewBox="0 0 24 24" aria-hidden="true" focusable="false">'))
  // Nothing is fetched: no style sheet, script, import or image from elsewhere.
  assert.equal(page.match(/<style>/g)?.length, 1)
  assert.doesNotMatch(page, /<link\b|@import|url\((?!'data:)|src="(?!data:)/)
})

/** @param {string} text a file's text @returns {string} its SHA-256 */
const sha256 = (text) => createHash('sha256').update(text).digest('hex')

test('only the logo whose drawing was checked is drawn: any other bytes are refused', (t) => {
  const dir = temp(t)
  const svg = readFileSync(ASSETS.logo, 'utf8')
  assert.equal(sha256(svg), LOGO_SHA256)
  const first = svg.match(/<path\b[^>]*\/>/)?.[0] ?? ''
  const d = first.match(/\sd="([^"]+)"/)?.[1] ?? ''
  assert.ok(d)
  for (const [what, changed] of [
    // Drawn twice under the even-odd rule, a shape cancels itself out.
    ['a shape repeated, cancelling under even-odd', svg.replace(first, first.replace(d, `${d} ${d}`))],
    ['the whole hidden', svg.replace('<svg ', '<svg opacity="0" ')],
    ['a shape moved', svg.replace(first, first.replace(/M[\d.]+/, 'M0'))],
    ['a byte more', `${svg}\n`],
  ]) {
    const logo = join(dir, 'logo.svg')
    writeFileSync(logo, changed)
    assert.throws(() => lobbyLogo({ ...ASSETS, logo }), /logo\.svg: not the logo whose one-path drawing was checked/, what)
  }
})

test('a new logo the one path would draw otherwise is refused, before its drawing is checked', (t) => {
  const dir = temp(t)
  const svg = readFileSync(ASSETS.logo, 'utf8')
  const first = svg.match(/<path\b[^>]*\/>/)?.[0] ?? ''
  const ruled = svg.match(/<path fill-rule="evenodd" clip-rule="evenodd"[^>]*\/>/)?.[0] ?? ''
  assert.ok(first.includes('fill="white"') && ruled)
  for (const [what, changed] of [
    ['another fill', svg.replace(first, first.replace('fill="white"', 'fill="#e6e6e6"'))],
    ['a transform', svg.replace(first, first.replace('<path ', '<path transform="scale(2)" '))],
    ['a group', svg.replace(first, `<g>${first}</g>`)],
    ['a circle', svg.replace(first, `${first}<circle cx="1" cy="1" r="1" fill="white"/>`)],
    ['a style', svg.replace(first, `<style>path { fill: red; }</style>${first}`)],
    ['no viewBox', svg.replace(/\sviewBox="[^"]*"/, '')],
    ['the whole hidden', svg.replace('<svg ', '<svg opacity="0" ')],
    ['the whole transformed', svg.replace(' fill="none" ', ' fill="none" transform="rotate(90)" ')],
    ['a nonzero fill rule', svg.replace(ruled, ruled.replace('fill-rule="evenodd"', 'fill-rule="nonzero"'))],
    ['a nonzero clip rule', svg.replace(ruled, ruled.replace('clip-rule="evenodd"', 'clip-rule="nonzero"'))],
  ]) {
    assert.notEqual(changed, svg, what)
    const logo = join(dir, 'logo.svg')
    writeFileSync(logo, changed)
    // Given the new file's own digest, as once its drawing is checked, the rest of the refusals judge it.
    assert.throws(() => lobbyLogo({ ...ASSETS, logo }, sha256(changed)), /logo\.svg: (cannot draw|its <svg> holds)/, what)
  }
  // The checked file, under its own digest, is drawn.
  assert.equal(lobbyLogo().viewBox, '0 0 197 72')
})

test("an inlined file that would end the style element, or the licence's comment, is refused", (t) => {
  const dir = temp(t)
  const lobby = join(dir, 'lobby.css')
  writeFileSync(lobby, ".x::after { content: '</style><p>'; }\n")
  assert.throws(() => lobbyStyles({ ...ASSETS, lobby }), /the lobby styles holds "<\/"/)
  const licence = join(dir, 'OFL.txt')
  writeFileSync(licence, 'Copyright */ .x { color: red; }\n')
  assert.throws(() => lobbyStyles({ ...ASSETS, licence }), /the font licence holds "\*\/"/)
})

test('the build command takes a folder, --edition and --home, each once, in either order, and refuses anything else', () => {
  assert.deepEqual(parseArgs(['a', '--edition', 'staff', '--home', 'preview']), { outDir: 'a', edition: 'staff', home: 'preview' })
  assert.deepEqual(parseArgs(['a', '--home', 'xerte', '--edition', 'student']), { outDir: 'a', edition: 'student', home: 'xerte' })
  for (const args of [
    [],
    ['a'],
    ['a', 'b'],
    ['a', '--edition', 'staff'],
    ['a', '--edition', 'staff', '--home'],
    ['a', '--edition', 'staff', '--edition', 'staff'],
    ['a', '--edition', 'staff', '--home', 'preview', 'b'],
    ['--edition', 'staff', '--home', 'preview'],
    ['a', '--edition', '--home', 'preview', 'b'],
    ['a', '--colour', 'red', '--home', 'preview'],
  ]) {
    assert.equal(parseArgs(args), null, args.join(' '))
  }
})

test('the command exits 2 on its usage and 1 on a lobby not built for that home, writing nothing', (t) => {
  const dir = temp(t)
  /** @param {string[]} args */
  const status = (args) => {
    try {
      execFileSync(process.execPath, [BUILDER, ...args], { stdio: 'pipe' })
      return 0
    } catch (error) {
      return /** @type {{ status?: number }} */ (error).status
    }
  }
  assert.equal(status([join(dir, 'a')]), 2)
  assert.equal(status([join(dir, 'b'), '--edition', 'student', '--home', 'preview']), 1)
  assert.equal(status([join(dir, 'c'), '--edition', 'teacher', '--home', 'xerte']), 1)
  for (const out of ['a', 'b', 'c']) assert.equal(existsSync(join(dir, out)), false, out)
  assert.throws(() => renderLobby({ edition: 'student', home: 'preview' }), /the student lobby is not built for preview/)
  assert.throws(() => renderLobby({ edition: 'teacher', home: 'xerte' }), /no such lobby: teacher/)
})

test("the page's targets use the AAA floor as a token, valued as shared/'s --target-min", () => {
  const token = (/** @type {string} */ css) => css.match(/--target-min:\s*([^;]+);/)?.[1]?.trim()
  const shared = token(readFileSync(new URL('../shared/styles/tokens.carbon.css', import.meta.url), 'utf8'))
  const page = renderLobby(STAFF_PREVIEW)
  assert.ok(shared, 'shared/styles/tokens.carbon.css names --target-min')
  assert.equal(token(page), shared)
  for (const selector of ['.tool-name a', '.footer-panel > summary', '.footer-contact-link', '.snippet-text', '.segment', '.notification a', '.button']) {
    const rule = page.match(new RegExp(`\\n${selector.replace(/[.>]/g, '\\$&')} \\{([^}]*)\\}`))?.[1] ?? ''
    assert.match(rule, /min-height: var\(--target-min\);/, selector)
  }
})

/**
 * A page's one script and the data it is called with, its source being
 * `startLobby`'s own as the test's loader compiles it.
 *
 * @param {string} page the page
 * @returns {{ body: string, data: any }} the script's text and its data
 */
const pageScript = (page) => {
  const scripts = [...page.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)]
  assert.equal(scripts.length, 1, 'the page has one script')
  const [whole, attributes, body] = scripts[0]
  assert.equal(attributes, '', 'the script is inline, with no src or type')
  assert.ok(page.endsWith(`</footer>${whole}</body></html>\n`), 'the script ends the body')
  const source = load(join(LOBBY, 'page-script.ts')).startLobby.toString()
  assert.ok(body.startsWith(`(${source})(`) && body.endsWith(');'), "the script is not startLobby's own source, called once")
  return { body, data: JSON.parse(body.slice(source.length + 3, -2)) }
}

/** The page's languages in the switch's order, and the name each is offered by. */
const LANGUAGE_NAMES = { 'en-GB': 'English', 'zh-Hans': '中文', 'ms-MY': 'Bahasa Malaysia' }

test("each page has one inline script, startLobby's own source called with its data, and registers no service worker", () => {
  const key = exportedString(fileURLToPath(new URL('../shared/core/language-preference.ts', import.meta.url)), 'LANGUAGE_PREFERENCE_KEY')
  for (const target of Object.values(TARGETS)) {
    const page = renderLobby(target)
    const { body, data } = pageScript(page)
    assert.doesNotMatch(body, /<\/|<!--/, 'nothing in the script ends its element early')
    assert.doesNotMatch(page, /\son[a-z]+=/i)
    assert.doesNotMatch(page, /serviceWorker|javascript:/i)
    // The choice is remembered under the key every tool shares, so it carries into the Finisher.
    assert.equal(data.key, key)
    assert.deepEqual(data.languages, Object.keys(LANGUAGE_NAMES))
    // The switch offers each language by a button named in its own, English current, and is hidden until the
    // script shows it, its status below the buttons.
    assert.match(page, /<fieldset class="segmented language-switcher" id="language-switcher" hidden="">/)
    const offered = [...page.matchAll(/<button type="button" class="segment" lang="([^"]+)" data-language="([^"]+)"( aria-current="true")?>([^<]*)<\/button>/g)]
    assert.deepEqual(offered.map((m) => [m[1], m[2], m[4], m[3] !== undefined]), Object.entries(LANGUAGE_NAMES).map(([tag, n]) => [tag, tag, n, tag === 'en-GB']))
    assert.match(page, /<\/div><p class="language-status" id="language-status" role="status"><\/p><\/fieldset>/)
  }
})

test('the data inlined with the script cannot end its element or open a comment, and reads back whole; a source that could is refused', () => {
  const { inlineScript } = load(SOURCE)
  const data = { words: { 'en-GB': { title: '</script><!-- <b> & "quoted" \u2028 \u2029 done' } }, feedback: null }
  const text = inlineScript('function show(given) { return given }', data)
  assert.doesNotMatch(text, /<|\u2028|\u2029/)
  // As the browser runs it: the function called once with what it was given.
  assert.deepEqual(new Function(`return ${text}`)(), data)
  for (const source of ['function f() { return "</" + "script>" }', 'function f() { return "<!--" }']) {
    assert.throws(() => inlineScript(source, {}), /holds "<\/" or "<!--"/, source)
  }
})

test('the script holds every word the page shows, in every language, the English ones those the page renders', () => {
  for (const [name, target] of Object.entries(TARGETS)) {
    const page = renderLobby(target)
    const { data } = pageScript(page)
    const shown = [...page.matchAll(/data-text="([^"]+)"[^>]*>([^<]*)</g)].map((m) => [m[1], m[2]])
    assert.ok(shown.length > 20, name)
    const english = data.words['en-GB']
    for (const [key, text] of shown) assert.equal(escaped(english[key] ?? ''), text, `${name}: ${key}`)
    assert.equal(escaped(english.title), page.match(/<title>([^<]*)<\/title>/)?.[1])
    const keys = Object.keys(english).sort()
    for (const tag of data.languages) {
      assert.deepEqual(Object.keys(data.words[tag]).sort(), keys, `${name}: ${tag} has the keys English has`)
      assert.ok(Object.values(data.words[tag]).every((w) => typeof w === 'string' && w.length > 0), `${name}: ${tag}`)
      assert.ok(data.words[tag].machineLink.includes(ADDRESS), `${name}: ${tag}'s better-wording link names the address`)
    }
    for (const status of ['switched', ...(target.edition === 'staff' ? ['copied', 'copyFailed'] : [])]) assert.ok(keys.includes(status), `${name}: ${status}`)
    // Nothing the staff lobby alone shows is in the student lobby's words.
    if (target.edition === 'student') assert.deepEqual(keys.filter((k) => /^(staffOnly|everyone|share|cop)/.test(k)), [])
    // A machine translation links to better wording by email, the subject the lobby's name and the language.
    const title = target.edition === 'staff' ? 'UoN Staff Video Tools' : 'UoN Student Video Tools'
    assert.deepEqual(data.feedback, {
      'en-GB': null,
      'zh-Hans': `mailto:${ADDRESS}?subject=${encodeURIComponent(`${title} translation: 中文`)}`,
      'ms-MY': `mailto:${ADDRESS}?subject=${encodeURIComponent(`${title} translation: Bahasa Malaysia`)}`,
    })
  }
})

test('only the staff lobby has the copy button and its status, the button hidden until the script shows it', () => {
  const staff = renderLobby(STAFF_PREVIEW)
  assert.ok(staff.includes('<button type="button" class="button" id="copy-address" data-text="copy" hidden="">Copy address</button></p><p class="copy-status" id="copy-status" role="status"></p>'))
  const student = renderLobby(STUDENT_XERTE)
  // Its only buttons are the language switch's.
  assert.deepEqual([...student.matchAll(/<button\b[^>]*>/g)].map((m) => /class="segment"/.test(m[0])), [true, true, true])
  assert.doesNotMatch(student, /id="copy-address"|id="copy-status"|id="student-lobby-address"/)
})

test('the render follows the source: an edit to the component changes the page', (t) => {
  const copy = join(temp(t), 'Lobby.tsx')
  const source = readFileSync(SOURCE, 'utf8')
  const heading = '<h1 className="page-title" data-text="title">\n            {words.title}\n          </h1>'
  assert.ok(source.includes(heading))
  writeFileSync(copy, source.replace(heading, '<h1 className="page-title">Edited</h1>'))
  // the copy, outside the checkout, resolves react and its sibling modules as the source does
  const page = renderLobby(STAFF_PREVIEW, copy, SOURCE)
  assert.match(page, /<h1 class="page-title">Edited<\/h1>/)
  assert.doesNotMatch(page, /<h1 class="page-title">UoN Staff Video Tools<\/h1>/)
})

test('a source that is not valid TSX, exports no Lobby or imports a lobby module that is not there, is refused', (t) => {
  const dir = temp(t)
  const broken = join(dir, 'Broken.tsx')
  writeFileSync(broken, 'export function Lobby() { return <main> }\n')
  assert.throws(() => renderLobby(STAFF_PREVIEW, broken, SOURCE), /Broken\.tsx: /)
  const empty = join(dir, 'Empty.tsx')
  writeFileSync(empty, 'export const lobby = 1\n')
  assert.throws(() => renderLobby(STAFF_PREVIEW, empty, SOURCE), /exports no Lobby component/)
  const astray = join(dir, 'Astray.tsx')
  writeFileSync(astray, readFileSync(SOURCE, 'utf8').replace("from './tools'", "from './nothing'"))
  assert.throws(() => renderLobby(STAFF_PREVIEW, astray, SOURCE), /cannot find the lobby module \.\/nothing/)
})

test('a module that throws as it runs is run again on the next load, not taken from what it exported before it threw', (t) => {
  const dir = temp(t)
  const thrower = join(dir, 'Thrower.ts')
  const importer = join(dir, 'Importer.ts')
  writeFileSync(thrower, "export const before = 1\nthrow new Error('thrown as it ran')\n")
  writeFileSync(importer, "import { before } from './Thrower'\nexport const seen = before\n")
  const loaded = new Map()
  assert.throws(() => loadTsx(importer, importer, loaded), /thrown as it ran/)
  assert.deepEqual([...loaded.keys()], [])
  assert.throws(() => loadTsx(thrower, thrower, loaded), /thrown as it ran/)
  // Mended, it runs again and is kept.
  writeFileSync(thrower, 'export const before = 2\n')
  assert.equal(loadTsx(importer, importer, loaded).seen, 2)
  assert.deepEqual([...loaded.keys()].sort(), [importer, thrower].sort())
})

test('a module that fails to compile is compiled again on the next load, not taken as empty', (t) => {
  const dir = temp(t)
  const twice = join(dir, 'Twice.ts')
  // Declared twice: TypeScript's transpiling lets it through, and the compile refuses it.
  writeFileSync(twice, 'const twice = 1\nconst twice = 2\nexport const value = twice\n')
  const loaded = new Map()
  assert.throws(() => loadTsx(twice, twice, loaded), SyntaxError)
  assert.deepEqual([...loaded.keys()], [])
  writeFileSync(twice, 'export const value = 3\n')
  assert.equal(loadTsx(twice, twice, loaded).value, 3)
})

/**
 * Git with its repository-local variables cleared, so a hook's GIT_DIR cannot point it elsewhere.
 *
 * @param {...string} args its arguments
 * @returns {string} its output
 */
const git = (...args) => {
  const env = { ...process.env }
  for (const name of execFileSync('git', ['rev-parse', '--local-env-vars'], { encoding: 'utf8' }).split('\n')) {
    if (name) delete env[name]
  }
  return execFileSync('git', args, { cwd: ROOT, env, encoding: 'utf8' })
}

test('the repository tracks no page in lobby/: the page comes only from the build', () => {
  const tracked = git('ls-files', '--', 'lobby').split('\n').filter(Boolean)
  assert.ok(tracked.includes('lobby/Lobby.tsx'))
  assert.deepEqual(tracked.filter((f) => /\.html?$/i.test(f)), [])
})

test('the deploy workflow gathers the staff lobby built for the preview, not a copy', () => {
  const workflow = readFileSync(new URL('.github/workflows/deploy-pages.yml', ROOT), 'utf8')
  assert.match(workflow, /^\s+node scripts\/build-lobby\.mjs _site --edition staff --home preview$/m)
  assert.doesNotMatch(workflow, /cp lobby\//)
})
