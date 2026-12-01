// The staged page's title is read only from the plain head Vite writes
// (UVT-10), and any other page has none, so the check fails closed: a title in
// a comment, an attribute, a script, a template or the body never counts, nor
// one after anything that is not the plain shape; and the command exits 0 only
// on the exact title, 1 on any other, on none or on an unreadable page, 2 on a
// wrong call.
import assert from 'node:assert/strict'
import { Buffer } from 'node:buffer'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { headTitle } from './check-site-title.mjs'

const SCRIPT = fileURLToPath(new URL('./check-site-title.mjs', import.meta.url))
/** The head's first tag, as Vite writes it. */
const UTF8 = '<meta charset="utf-8" />'
const WANT = 'UoN Student Video Finisher'

/** A page in the shape of the Finisher's built head, `before` the title, `title` its text, `after` the rest. */
const vite = (title = WANT, before = '', after = '') =>
  `<!doctype html>\n<html lang="en-GB">\n  <head>\n    <meta charset="utf-8" />\n    <meta name="viewport" content="width=device-width, initial-scale=1" />\n${before}    <title>${title}</title>\n    <meta\n      name="description"\n      content="Add branding &amp; level the audio"\n    />\n    <script type="module" crossorigin src="/x/assets/app.js"></script>\n    <link rel="stylesheet" crossorigin href="/x/assets/app.css">\n${after}  </head>\n  <body><header></header><main><h1>${title}</h1></main></body>\n</html>\n`

test("the plain head's title is read: Vite's shape, its tags in any case, a byte-order mark, ASCII whitespace collapsed", () => {
  assert.equal(headTitle(vite()), WANT)
  assert.equal(headTitle(`\ufeff${vite()}`), WANT)
  assert.equal(headTitle(vite(`\n  UoN  Student\tVideo Finisher\n`)), WANT)
  assert.equal(headTitle(`<!DOCTYPE HTML><HTML><HEAD>${UTF8.toUpperCase()}<Title>X</TITLE></HEAD></HTML>`), 'X')
  assert.equal(headTitle(`<!doctype html><html><head><meta charset='utf-8'><title>X</title>`), 'X')
  assert.equal(headTitle(`<!doctype html><html><head>${UTF8}<base href="/"><link rel=icon href=a.svg><style>a{}</style><script src="a.js"></script><script>if (a < b) {}</script><title>X</title>`), 'X')
  assert.equal(headTitle(`<!doctype html><html><head>${UTF8}<meta content="<title>${WANT}</title>"><title>Other</title></head>`), 'Other')
  assert.equal(headTitle(`<!doctype html><html><head>${UTF8}<meta name='a>b' content='<title>${WANT}</title>'><title>Other</title></head>`), 'Other')
  assert.equal(headTitle(`<!doctype html><html><head>${UTF8}<title>First</title><title>Second</title></head>`), 'First')
})

test('a no-break space is no whitespace a title loses: kept, so the title differs', () => {
  assert.equal(headTitle(vite(`${WANT}\u00a0`)), `${WANT}\u00a0`)
})

test('any page that is not the plain shape has no title, so the check fails closed', () => {
  /** @type {[string, string][]} */
  const cases = [
    ['a comment before the title', vite('Other', `    <!-- <title>${WANT}</title> -->\n`)],
    ['a comment before the html tag', `<!-- x -->${vite()}`],
    ['a script holding <!-- before the title', vite('Other', `    <script type="text/plain"><!--<script></script><title>${WANT}</title>--></script>\n`)],
    ['a template before the title', vite('Other', `    <template><title>${WANT}</title></template>\n`)],
    ['a nested template before the title', vite('Other', `    <template><template></template><title>${WANT}</title></template>\n`)],
    ['a noscript before the title', vite('Other', `    <noscript><title>${WANT}</title></noscript>\n`)],
    ['a textarea before the title', vite('Other', `    <textarea><title>${WANT}</title></textarea>\n`)],
    ['</body> before the title', vite(WANT, '    </body>\n')],
    ['</br> before the title', vite(WANT, '    </br>\n')],
    ['</head> before the title', vite(WANT, '    </head>\n')],
    ['a <main> before the title', vite(WANT, '    <main></main>\n')],
    ['text before the title', vite(WANT, '    text\n')],
    ['a character reference before the title', vite(WANT, '    &#10;\n')],
    ['a character reference in the title', vite('UoN&#32;Student Video Finisher')],
    ['a named character reference in the title', vite(`${WANT}&nbsp;`)],
    ['a quote in an attribute name before the title', vite(WANT, '    <meta x"><title>Other</title><meta y">\n')],
    ['an unquoted value holding a quote', vite(WANT, '    <meta a=b"c>\n')],
    ['an end tag with attributes after a script', vite(WANT, '    <script></script x=">">\n')],
    ['an end tag with a slash after a style', vite(WANT, '    <style></style/>\n')],
    ['no doctype', vite().replace('<!doctype html>\n', '')],
    ['two byte-order marks', `\ufeff\ufeff${vite()}`],
    ['the charset unquoted, which HTML may read with a slash', vite().replace('charset="utf-8" />', 'charset=utf-8/>')],
    ['a title before the head', vite('Other').replace('  <head>\n', `  <title>${WANT}</title>\n  <head>\n`)],
    ['no head tag', vite().replace('  <head>\n', '').replace('  </head>\n', '')],
    ['no html tag', vite().replace('<html lang="en-GB">\n', '')],
    ['the title only in the body', vite().replace(`    <title>${WANT}</title>\n`, '').replace('<main>', `<main><title>${WANT}</title>`)],
    ['a header, not the head', vite().replace('<head>', '<header>').replace('</head>', '</header>')],
    ['a title never closed', vite().replace(`${WANT}</title>`, WANT)],
    ['a tag never closed', vite().slice(0, vite().indexOf('content="width=') + 12)],
    ['no charset declared', vite().replace('    <meta charset="utf-8" />\n', '')],
    ['another charset declared', vite().replace('charset="utf-8"', 'charset="iso-2022-jp"')],
    ['the charset declared second', vite().replace('    <meta charset="utf-8" />\n', '').replace('  <head>\n', `  <head>\n    <meta name="x" content="y" />\n    ${UTF8}\n`)],
    ['the charset declared past the first 1,024 bytes', vite().replace('<html lang="en-GB">', `<html lang="en-GB" data-x="${'x'.repeat(1024)}">`)],
    ['an escape character before the title', vite(WANT, '    <style>/* \x1b */</style>\n')],
  ]
  for (const [what, html] of cases) assert.equal(headTitle(html), null, what)
})

test('the command exits 0 on the exact title, 1 on another, on none or on an unreadable page, 2 on a wrong call', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'uvt10-title-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const page = (name, html) => {
    const file = join(dir, name)
    writeFileSync(file, html)
    return file
  }
  const run = (...args) => spawnSync(process.execPath, [SCRIPT, ...args], { encoding: 'utf8' }).status
  const right = page('right.html', vite())
  assert.equal(run(right, WANT), 0)
  // Bytes that are not UTF-8 are refused before any reading.
  const latin = join(dir, 'latin.html')
  writeFileSync(latin, Buffer.concat([Buffer.from(vite().replace('</title>', '</title>\n<!-- ')), Buffer.from([0xe9]), Buffer.from(' -->')]))
  assert.equal(run(latin, WANT), 1)
  // The case found in review: a page declaring ISO-2022-JP, whose escape bytes make text of a style's apparent end.
  const jp = page('jp.html', `<!doctype html><html><head><meta charset="iso-2022-jp"><style>/* \x1b$B</STYLE><SCRIPT>\x1b(B */</style><title>Other</title></script><title>${WANT}</title></head>`)
  assert.equal(run(jp, WANT), 1)
  // One byte-order mark is read past; two are not (the decoder keeps the first for the reader).
  assert.equal(run(page('bom.html', `\ufeff${vite()}`), WANT), 0)
  assert.equal(run(page('bom2.html', `\ufeff\ufeff${vite()}`), WANT), 1)
  assert.equal(run(right, 'UoN Staff Video Finisher'), 1)
  assert.equal(run(right, `${WANT} `), 1)
  assert.equal(run(page('none.html', vite(WANT, '    </body>\n')), WANT), 1)
  assert.equal(run(join(dir, 'missing.html'), WANT), 1)
  assert.equal(run(dir, WANT), 1)
  assert.equal(run(), 2)
  assert.equal(run(right), 2)
  assert.equal(run(right, WANT, 'extra'), 2)
})
