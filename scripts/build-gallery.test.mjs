// The page kit's proof page (UVT-25) is the gate's alone: built from
// shared/gallery/ into the folder it is given, and never in what is published,
// the preview's site or a package the owner uploads.
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { buildGallery } from './build-gallery.mjs'
import { buildLobby } from './build-lobby.mjs'
import { PAGE_KIT, PREVIEW_LOBBY } from './serve-lobby.mjs'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
/** @param {string} path a file's path from the root */
const read = (path) => readFileSync(join(ROOT, path), 'utf8')

/** @param {import('node:test').TestContext} t */
const folder = (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'uvt-gallery-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  return dir
}

test('the proof page builds whole into the folder it is given: a page, one script and one stylesheet, nothing fetched from elsewhere', async (t) => {
  const dir = folder(t)
  await buildGallery(dir)
  const files = readdirSync(dir, { encoding: 'utf8', recursive: true }).filter((f) => /\.[a-z0-9]+$/.test(f))
  assert.deepEqual(files.map((f) => f.replace(/^.*\./, '')).sort(), ['css', 'html', 'js'])
  const css = readFileSync(join(dir, files.find((f) => f.endsWith('.css')) ?? ''), 'utf8')
  assert.doesNotMatch(css, /@import|@font-face|url\((?!["']?data:)/, 'no other file and no typeface')
  assert.doesNotMatch(css, /IBM Plex/, "Carbon's type takes the page's faces")
})

test("in the built styles the kit's skip link falls after Carbon's, at equal weight, so it is the one drawn", async (t) => {
  const dir = folder(t)
  await buildGallery(dir)
  const name = readdirSync(join(dir, 'assets')).find((f) => f.endsWith('.css')) ?? ''
  const css = readFileSync(join(dir, 'assets', name), 'utf8')
  const rules = [...css.matchAll(/\.cds--skip-to-content\{([^}]*)\}/g)].map((m) => m[1] ?? '')
  assert.ok(rules.length >= 2, "Carbon's rule and the kit's are both there")
  assert.match(rules.at(-1) ?? '', /min-block-size:var\(--target-min\)/, "the last is the kit's")
})

test('nothing publishes the proof page: no step of the workflow and no script of the package names it, and the lobby build writes the lobby alone', (t) => {
  const named = /gallery|page-kit/i
  assert.match(PAGE_KIT, named)
  assert.doesNotMatch(read('.github/workflows/deploy-pages.yml'), named)
  assert.doesNotMatch(read('package.json'), named)
  // The two scripts that make what is published, the preview's page and the packages for Xerte, reach neither it nor
  // the server that builds it.
  for (const script of ['scripts/build-lobby.mjs', 'scripts/package-lobby.mjs']) {
    assert.doesNotMatch(read(script), named, script)
    assert.doesNotMatch(read(script), /(?:from |import\()['"][^'"]*serve-lobby/, script)
  }
  const dir = folder(t)
  buildLobby(dir, PREVIEW_LOBBY)
  assert.deepEqual(readdirSync(dir, { recursive: true }), ['index.html'])
})
