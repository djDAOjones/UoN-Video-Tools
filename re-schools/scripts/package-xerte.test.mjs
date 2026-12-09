// The Xerte package's tests (UVT-18): the flat names, the flat build's check,
// and the package's files, on a flat build made here from the pinned
// placeholders and a stand-in private set of made-up bytes.
import { Buffer } from 'node:buffer'
import { execFileSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, describe, expect, it } from 'vitest'

import { hostingReadme, namesCommit, packageEntries, readBuildId, uncommitted, writePackage, zipName } from './package-xerte.mjs'
import { buildProblems, buildRecordPath, fileHash, flatMediaName, flatMediaNames, gitName, indexEntry, mediaPins, PACKAGE_NAME, readBuildRecord, refusedAddress } from './private-media.mjs'

const PUBLIC = fileURLToPath(new URL('../public', import.meta.url))
const BUILD_ID = 'v0.1.0+20261209.abc1234'

/** Folders made by a test, removed after it. */
const made = []
afterEach(() => {
  for (const dir of made.splice(0)) {
    rmSync(dir, { recursive: true, force: true })
    rmSync(buildRecordPath(dir), { force: true })
  }
})

/** A new folder of the test's own. */
function folder() {
  const dir = mkdtempSync(join(tmpdir(), 're-schools-xerte-test-'))
  made.push(dir)
  return dir
}

/** A page in the plain shape Vite writes, marked for `kind` media. */
const page = (kind) => `<!doctype html><html><head><meta name="re-schools-media" content="${kind}"><title>RE in Schools Video Tool</title></head><body></body></html>`

/**
 * A flat build as `vite build --mode xerte` writes one: the pinned media under
 * their flat names, the page, a script and the worker, and its record.
 * @param {{ kind?: string, worker?: boolean }} [options]
 */
function flatBuild({ kind = 'project', worker = true } = {}) {
  const dir = folder()
  for (const [path, name] of flatMediaNames(mediaPins().published.keys())) copyFileSync(join(PUBLIC, ...path.split('/')), join(dir, name))
  writeFileSync(join(dir, 'index.html'), page(kind))
  writeFileSync(join(dir, 'app-x1.js'), `const id = "${BUILD_ID}"\n`)
  if (worker) writeFileSync(join(dir, 'render.worker-x2.js'), 'self.onmessage = () => {}\n')
  record(dir)
  return dir
}

/** Writes a build's record of every file in it, as Vite's writing of it would. */
function record(dir) {
  const files = Object.fromEntries(readdirSyncFiles(dir).map((name) => [name, fileHash(join(dir, name))]))
  writeFileSync(buildRecordPath(dir), `${JSON.stringify({ files })}\n`)
}

/**
 * A folder's plain files, sorted.
 * @param {string} dir the folder
 */
function readdirSyncFiles(dir) {
  return readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => entry.name)
    .sort()
}

/** A stand-in private set: a file of made-up bytes for each placeholder's path, and their fingerprints. */
function standInSet() {
  const dir = folder()
  const files = new Map()
  for (const path of mediaPins().placeholders.keys()) {
    const file = join(dir, flatMediaName(path))
    writeFileSync(file, `the organisation's own ${path}`)
    files.set(path, file)
  }
  return { set: { kind: 'project', files }, fingerprints: [...files.values()].map(gitName) }
}

describe('the flat names', () => {
  it("joins a media path's parts with hyphens", () => {
    expect(flatMediaName('media/logos/project.png')).toBe('media-logos-project.png')
    expect(flatMediaName('media/fonts/OFL.md')).toBe('media-fonts-OFL.md')
  })

  it('refuses a path not under media/ or not plainly named', () => {
    for (const path of ['index.html', 'assets/app.js', 'media', 'media/', 'media//x.png', 'media/../x.png', 'media/a b.png', 'media/.x']) {
      expect(() => flatMediaName(path), path).toThrow()
    }
  })

  it('refuses two paths with one flat name, case ignored', () => {
    expect(() => flatMediaNames(['media/a-b/c.png', 'media/a/b-c.png'])).toThrow('one flat name')
    expect(() => flatMediaNames(['media/logos/A.png', 'media/logos/a.png'])).toThrow('one flat name')
  })

  it('gives each pinned file a name of its own', () => {
    const names = [...flatMediaNames(mediaPins().published.keys()).values()]
    expect(names).toHaveLength(mediaPins().published.size)
  })
})

describe("the flat build's check", () => {
  it('passes a flat build with its placeholders and nothing else', () => {
    const dir = flatBuild()
    expect(buildProblems(dir, readBuildRecord(buildRecordPath(dir)), { flat: true })).toEqual([])
  })

  it('names a folder in the flat build, and a script in assets/', () => {
    const dir = flatBuild()
    mkdirSync(join(dir, 'assets'))
    writeFileSync(join(dir, 'assets', 'app-x3.js'), 'export {}\n')
    const wrong = buildProblems(dir, readBuildRecord(buildRecordPath(dir)), { flat: true })
    expect(wrong.join('\n')).toContain('assets/app-x3.js is in a folder')
    expect(wrong.join('\n')).toContain('assets/app-x3.js is not where the build writes')
  })

  it("names a media file kept in its folder, and a flat name's file that is not the pinned one", () => {
    const dir = flatBuild()
    mkdirSync(join(dir, 'media', 'logos'), { recursive: true })
    copyFileSync(join(PUBLIC, 'media', 'logos', 'project.png'), join(dir, 'media', 'logos', 'project.png'))
    writeFileSync(join(dir, 'media-logos-aston.png'), 'not the placeholder')
    const wrong = buildProblems(dir, readBuildRecord(buildRecordPath(dir)), { flat: true }).join('\n')
    expect(wrong).toContain('media/logos/project.png is in a folder')
    expect(wrong).toContain('media-logos-aston.png is not a file scripts/media-manifest.json pins')
  })

  it('names a missing flat media file, and a file the record does not hold', () => {
    const dir = flatBuild()
    rmSync(join(dir, 'media-thumbs-ill-01.png'))
    writeFileSync(join(dir, 'extra-x4.js'), 'export {}\n')
    const wrong = buildProblems(dir, readBuildRecord(buildRecordPath(dir)), { flat: true }).join('\n')
    expect(wrong).toContain('the build lacks media-thumbs-ill-01.png')
    expect(wrong).toContain("extra-x4.js is not a file the build's record says Vite wrote")
  })

  it("keeps the folders' layout for the build Pages carries", () => {
    const dir = flatBuild()
    const wrong = buildProblems(dir, readBuildRecord(buildRecordPath(dir))).join('\n')
    expect(wrong).toContain('the build lacks media/logos/project.png')
  })
})

describe("the package's files", () => {
  it("puts the organisations' own files in the place of the placeholders, by flat name, and keeps every other", () => {
    const dist = flatBuild()
    const { set, fingerprints } = standInSet()
    const entries = packageEntries(dist, set, fingerprints)
    expect(entries.map((entry) => entry.name)).toEqual(readdirSyncFiles(dist))
    for (const [path, file] of set.files) {
      const entry = entries.find((e) => e.name === flatMediaName(path))
      expect(entry?.data.equals(readFileSync(file)), path).toBe(true)
    }
    for (const name of ['index.html', 'app-x1.js', 'render.worker-x2.js', 'media-fonts-OFL.md', 'media-fonts-source-sans-3-light.woff2']) {
      expect(entries.find((e) => e.name === name)?.data.equals(readFileSync(join(dist, name))), name).toBe(true)
    }
    // The build's folder keeps its placeholders: the organisations' files go in the zip alone.
    expect(buildProblems(dist, readBuildRecord(buildRecordPath(dist)), { flat: true })).toEqual([])
  })

  it('refuses the placeholders, a page built for them, a build with a folder, one with no worker or no record', () => {
    const { set, fingerprints } = standInSet()
    expect(() => packageEntries(flatBuild(), { kind: 'placeholder', reason: 'there is no private-media/ on this disk', incomplete: false }, fingerprints)).toThrow("the organisations' media")
    expect(() => packageEntries(flatBuild({ kind: 'placeholder' }), set, fingerprints)).toThrow('built for placeholder media')
    const nested = flatBuild()
    mkdirSync(join(nested, 'media'))
    expect(() => packageEntries(nested, set, fingerprints)).toThrow('not flat')
    expect(() => packageEntries(flatBuild({ worker: false }), set, fingerprints)).toThrow('render worker')
    const unrecorded = flatBuild()
    rmSync(buildRecordPath(unrecorded))
    expect(() => packageEntries(unrecorded, set, fingerprints)).toThrow('no record of the files Vite wrote')
    expect(() => packageEntries(join(tmpdir(), 're-schools-xerte-no-such-build'), set, fingerprints)).toThrow('not a build that can be read')
  })

  it('refuses a private file whose fingerprint the manifest does not keep', () => {
    const { set, fingerprints } = standInSet()
    expect(() => packageEntries(flatBuild(), set, fingerprints.slice(1))).toThrow('fingerprints')
  })

  it('refuses bytes that changed between the check and their reading, and reads the mark from the bytes kept', () => {
    const { set, fingerprints } = standInSet()
    const changedOnRead = (name, bytes) => ({ readdirSync, readFileSync: (path) => (path.endsWith(`/${name}`) ? Buffer.from(bytes) : readFileSync(path)) })
    // The folder on disk passes the check; the bytes read for the zip after it are another script, or a page marked otherwise.
    expect(() => packageEntries(flatBuild(), set, fingerprints, changedOnRead('app-x1.js', 'changed\n'))).toThrow('app-x1.js changed while it was packaged')
    expect(() => packageEntries(flatBuild({ kind: 'placeholder' }), set, fingerprints, changedOnRead('index.html', page('project')))).toThrow('index.html changed while it was packaged')
    expect(() => packageEntries(flatBuild(), set, fingerprints, changedOnRead('index.html', page('placeholder')))).toThrow('index.html changed while it was packaged')
  })

  it("refuses a listing that lacks a file the record holds, though the folder's check found it", () => {
    const { set, fingerprints } = standInSet()
    // The first listing, taken before the check, misses the script that the check then finds on disk.
    const listedWithout = { readFileSync, readdirSync: (dir, options) => readdirSync(dir, options).filter((entry) => (typeof entry === 'string' ? entry : entry.name) !== 'app-x1.js') }
    expect(() => packageEntries(flatBuild(), set, fingerprints, listedWithout)).toThrow('the build changed while it was packaged')
  })

  it('refuses a final listing where two names became one holding a line break', () => {
    const { set, fingerprints } = standInSet()
    // The last listing, of names alone, has the last two files' names joined into one, which a joined string would not tell apart.
    const mergedAtLast = {
      readFileSync,
      readdirSync: (dir, options) => {
        const listed = readdirSync(dir, options)
        if (options !== undefined) return listed
        const names = listed.map(String).sort()
        return [...names.slice(0, -2), names.slice(-2).join('\n')]
      },
    }
    expect(() => packageEntries(flatBuild(), set, fingerprints, mergedAtLast)).toThrow('the build changed while it was packaged')
  })

  it('refuses a set where one file was replaced by a copy of another, every path still there', () => {
    const { set, fingerprints } = standInSet()
    const [first, second] = [...set.files.values()]
    copyFileSync(first ?? '', second ?? '')
    expect(() => packageEntries(flatBuild(), set, fingerprints)).toThrow('each file once')
  })
})

describe("the package's name, README and writing", () => {
  it('reads the one build id the scripts carry', () => {
    expect(readBuildId([`a "${BUILD_ID}"`, 'b'], '0.1.0')).toBe(BUILD_ID)
    expect(() => readBuildId(['none'], '0.1.0')).toThrow('no build id')
    expect(() => readBuildId([BUILD_ID, 'v0.1.0+20261210.def5678'], '0.1.0')).toThrow('more than one')
  })

  it('names the zip for the build', () => {
    expect(zipName(BUILD_ID)).toBe('uon-re-schools-video-tool-v0.1.0+20261209.abc1234-xerte.zip')
  })

  it('lists every file, says it is flat and is never for a public host', () => {
    const readme = hostingReadme({ appVersion: 'v0.1.0', buildId: BUILD_ID, files: [{ name: 'index.html', bytes: 1234 }, { name: 'app-x1.js', bytes: 5 }] })
    expect(readme).toContain(BUILD_ID)
    expect(readme).toContain('2 files, every one beside index.html')
    expect(readme).toContain('index.html  1,234 bytes')
    expect(readme).toContain('Never\n  put it on GitHub, GitHub Pages or any other public host')
    expect(readme).toContain('only once the\n  owner has settled the hosting questions')
  })

  it('writes the zip whole, over an old one, and refuses a folder where it goes', () => {
    const dir = folder()
    const path = writePackage(dir, 'a.zip', Buffer.from('one'))
    writePackage(dir, 'a.zip', Buffer.from('two'))
    expect(readFileSync(path, 'utf8')).toBe('two')
    expect(readdirSyncFiles(dir)).toEqual(['a.zip'])
    mkdirSync(join(dir, 'b.zip'))
    expect(() => writePackage(dir, 'b.zip', Buffer.from('three'))).toThrow('is not a file')
  })

  it('refuses a release folder that is a link to another', () => {
    const elsewhere = folder()
    const link = join(folder(), 'release')
    symlinkSync(elsewhere, link)
    expect(() => writePackage(link, 'a.zip', Buffer.from('one'))).toThrow('not a folder of its own')
    expect(readdirSyncFiles(elsewhere)).toEqual([])
  })

  it('counts an untracked file as uncommitted, whatever the checkout says of untracked files', () => {
    const repo = folder()
    const git = (...args) => execFileSync('git', ['-c', 'user.name=test', '-c', 'user.email=test@example.invalid', ...args], { cwd: repo, encoding: 'utf8' })
    git('init', '-q')
    git('config', 'status.showUntrackedFiles', 'no')
    writeFileSync(join(repo, 'a.txt'), 'a')
    git('add', 'a.txt')
    git('commit', '-q', '-m', 'a')
    expect(uncommitted(repo)).toBe('')
    mkdirSync(join(repo, 'src'))
    writeFileSync(join(repo, 'src', 'new.ts'), 'export {}')
    expect(git('status', '--porcelain').trim()).toBe('')
    expect(uncommitted(repo)).toContain('src/new.ts')
  })

  it('holds the build id to the commit', () => {
    expect(namesCommit(BUILD_ID, 'abc1234')).toBe(true)
    expect(namesCommit(BUILD_ID, 'abc123')).toBe(false)
    expect(namesCommit(BUILD_ID, 'def5678')).toBe(false)
    expect(namesCommit(BUILD_ID, '')).toBe(false)
  })

  it("names every package zip so the media check and git's ignores know it, wherever it lands", () => {
    for (const path of [zipName(BUILD_ID), `release/${zipName(BUILD_ID)}`, 'notes/re-schools-video-tool-0.1.0-20261208.9990f43a.zip', 'UON-RE-SCHOOLS-VIDEO-TOOL-x-xerte.ZIP']) {
      expect(PACKAGE_NAME.test(path), path).toBe(true)
    }
    for (const path of ['release/uon-staff-video-tools-20261204.374a715e-site.zip', 're-schools-video-tool/readme.md']) {
      expect(PACKAGE_NAME.test(path), path).toBe(false)
    }
    const root = fileURLToPath(new URL('../..', import.meta.url))
    for (const path of [zipName(BUILD_ID), `release/${zipName(BUILD_ID)}`, `re-schools/${zipName(BUILD_ID)}`]) {
      expect(execFileSync('git', ['check-ignore', '--no-index', '-q', path], { cwd: root, encoding: 'utf8' }), path).toBe('')
    }
  })
})

describe("the media check's reading of git's index", () => {
  it('keeps a path whole, tabs and spaces in it', () => {
    const name = 'a'.repeat(40)
    expect(indexEntry(`100644 ${name} 0\tnotes\tdir/${zipName(BUILD_ID)}`)).toEqual({ mode: '100644', name, path: `notes\tdir/${zipName(BUILD_ID)}` })
    expect(PACKAGE_NAME.test(indexEntry(`100644 ${name} 0\ta\tb/${zipName(BUILD_ID)}`).path)).toBe(true)
    expect(indexEntry(`120000 ${name} 0\tlink name`)).toEqual({ mode: '120000', name, path: 'link name' })
  })
})

describe("a server's refusals", () => {
  const where = (outName) => ({ base: '/', root: 're-schools', outName })

  it('refuses both build folders and the private folder in either mode, whatever the case', () => {
    for (const outName of ['dist', 'dist-xerte']) {
      for (const path of ['/dist/index.html', '/DIST-XERTE/media-logos-project.png', '/dist-xerte/app.js', '/@fs/x/re-schools/dist/media/logos/project.png', '/@fs/x/re-schools/Dist-Xerte/a.js', '/private-media/logos/project.png', '/@fs/x/re-schools/PRIVATE-MEDIA/a.png']) {
        expect(refusedAddress(path, where(outName)), `${outName}: ${path}`).toBe(true)
      }
    }
  })

  it('refuses a build folder named the long way round: dots, doubled slashes, backslashes', () => {
    for (const path of ['/media/../dist-xerte/a.js', '/./dist/index.html', '//dist/index.html', '/src/../../re-schools/DIST/a.js', '\\dist-xerte\\a.js', '/media/..\\dist\\a.js', '/@fs/x/re-schools/media/../dist-xerte/a.js', '/x/../private-media/a.png']) {
      expect(refusedAddress(path, where('dist')), path).toBe(true)
    }
  })

  it('refuses a build folder under a base path, and serves the page and its media', () => {
    expect(refusedAddress('/UoN-Video-Tools/re-schools/dist-xerte/a.js', { ...where('dist'), base: '/UoN-Video-Tools/re-schools/' })).toBe(true)
    for (const path of ['/', '/index.html', '/media/logos/project.png', '/src/ui/App.tsx', '/distant/a.js']) {
      expect(refusedAddress(path, where('dist')), path).toBe(false)
    }
  })
})
