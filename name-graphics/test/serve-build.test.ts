/**
 * The accessibility gate's server (VNG-15, `scripts/serve-build.mjs`, its
 * answers in `scripts/serve-files.mjs`): how it answers a request from a build held in memory, as GitHub Pages serves
 * the preview. The invariant: a request is answered from the build under the
 * base path alone — its root and the base without its slash redirect to the
 * base, a folder without its slash to the folder, anything else outside the
 * build is a 404 with no fallback to the page, and no path reaches outside
 * the build. The real build is served by `npm run a11y` in the gate.
 */

import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import { temporaryFolder } from '../scripts/check-build.mjs'
import { contentType, locate, readBuild } from '../scripts/serve-files.mjs'

const base = '/UoN-Video-Tools/name-graphics/'
const files = new Map<string, string>([
  ['index.html', ''],
  ['assets/app.js', ''],
  ['assets/app.css', ''],
  ['assets/deep/index.html', ''],
])

describe('the gate server', () => {
  it('serves the page at the base path and a file under it', () => {
    expect(locate(files, base, base)).toEqual({ file: 'index.html' })
    expect(locate(files, base, `${base}assets/app.js`)).toEqual({ file: 'assets/app.js' })
    expect(locate(files, base, `${base}assets/deep/`)).toEqual({ file: 'assets/deep/index.html' })
  })

  it("redirects the server's root and the base without its slash to the base, keeping the query", () => {
    expect(locate(files, base, '/')).toEqual({ redirect: base })
    expect(locate(files, base, '/UoN-Video-Tools/name-graphics', '?x=1')).toEqual({ redirect: `${base}?x=1` })
  })

  it('redirects a folder named without its slash, keeping the query', () => {
    expect(locate(files, base, `${base}assets/deep`, '?q')).toEqual({ redirect: `${base}assets/deep/?q` })
  })

  it('answers a 404, with no fallback to the page, for anything else', () => {
    expect(locate(files, base, `${base}nope`)).toBeNull()
    expect(locate(files, base, `${base}nope/`)).toBeNull()
    expect(locate(files, base, '/UoN-Video-Tools/finisher/')).toBeNull()
    expect(locate(files, base, '/elsewhere')).toBeNull()
    // A folder with no page, and a file asked for as a folder.
    expect(locate(files, base, `${base}assets/`)).toBeNull()
    expect(locate(files, base, `${base}assets/app.js/`)).toBeNull()
  })

  it('refuses a segment that is a dot segment, empty, malformed or holds a separator or NUL once decoded', () => {
    for (const path of ['%2e%2e/x', 'assets%2Fapp.js', 'assets%5Capp.js', 'assets/app.js%00', 'assets//app.js', '%E0%A4%A']) {
      expect(locate(files, base, `${base}${path}`), path).toBeNull()
    }
  })

  it('serves a module script as JavaScript, a stylesheet as CSS, and anything unknown as bytes', () => {
    expect(contentType('assets/app.js')).toBe('text/javascript; charset=utf-8')
    expect(contentType('assets/app.css')).toBe('text/css; charset=utf-8')
    expect(contentType('index.html')).toBe('text/html; charset=utf-8')
    expect(contentType('assets/app.js.map')).toBe('application/json; charset=utf-8')
    expect(contentType('assets/thing.bin')).toBe('application/octet-stream')
  })
})

describe('reading a build into memory', () => {
  const made: string[] = []
  afterEach(() => {
    for (const folder of made.splice(0)) rmSync(folder, { recursive: true, force: true })
  })

  it('keys every file by its path in the build, folders apart', () => {
    const folder = temporaryFolder('vng-serve-build-test-')
    made.push(folder)
    mkdirSync(join(folder, 'assets', 'deep'), { recursive: true })
    writeFileSync(join(folder, 'index.html'), '<p>page</p>')
    writeFileSync(join(folder, 'assets', 'deep', 'a.js'), 'x')
    const read = readBuild(folder)
    expect([...read.keys()].sort()).toEqual(['assets/deep/a.js', 'index.html'])
    expect(read.get('index.html')?.toString()).toBe('<p>page</p>')
  })
})
