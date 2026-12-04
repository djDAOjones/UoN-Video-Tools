// The lobbies' Xerte packages (UVT-11, step 6), tested on what is delivered:
// the zips written to a folder, read back. Each lobby's zip is flat, its page
// as built for Xerte and a README naming its own page; the student lobby's
// names nothing of the staff side in any entry's name or file, its inline
// script included; the one zip has a folder for each Xerte page, an
// upload-ready page at the top of each, the Finisher's files unpacked as they
// are, the student edition once, and a README saying which folder goes where;
// a Finisher zip that is not its edition's flat package is refused; each zip
// is named for its commit; and git ignores the folder they are written to.
import assert from 'node:assert/strict'
import { Buffer } from 'node:buffer'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, readlinkSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, dirname, join } from 'node:path'
import { test } from 'node:test'
import { renderLobby } from './build-lobby.mjs'
import { headTitle } from './check-site-title.mjs'
import { CONFIG, staffNamed } from './lobby-test-helpers.mjs'
import { ROOT, commitStamp, finisherFiles, kebab, pageReferences, parseArgs, writePackages, xertePage, xerteSites } from './package-lobby.mjs'
import { readZip, writeZip } from './zip.mjs'

const XERTE = 'https://xerte.nottingham.ac.uk/'
/** A build as the command stamps one: the commit's date and hash, and its time. */
const BUILD = { stamp: '20261204.a1506521', date: new Date(2026, 11, 4, 15, 30) }

/** The four Xerte pages, as the owner's records of 2026-12-04 give them (UVT-11's Notes), and their folders. */
const SITES = {
  lobbies: {
    staff: { address: `${XERTE}play_57302`, folder: 'play_57302-uon-staff-video-tools', name: 'UoN Staff Video Tools' },
    student: { address: `${XERTE}play_57303`, folder: 'play_57303-uon-student-video-tools', name: 'UoN Student Video Tools' },
  },
  finishers: {
    staff: { address: `${XERTE}play_56624`, folder: 'play_56624-uon-staff-video-finisher', name: 'UoN Staff Video Finisher' },
    student: { address: `${XERTE}play_57300`, folder: 'play_57300-uon-student-video-finisher', name: 'UoN Student Video Finisher' },
  },
}
const FOLDERS = [SITES.lobbies.staff, SITES.lobbies.student, SITES.finishers.staff, SITES.finishers.student].map((site) => site.folder)

/** The Finisher's build the fake releases below carry. */
const FINISHER_BUILD = 'v0.4.1+20261204.9071bbe8'

/**
 * A Finisher edition's zip as its `npm run package:xerte` writes one: flat;
 * its page in Vite's plain head, titled with its name and naming its script
 * and styles, anything else in its head before the title and in its body
 * after its links; a script carrying its build; and its README, naming the
 * edition, its build and its page, and listing every other file with its size.
 * `change` alters any of it before it is zipped.
 *
 * @param {'staff' | 'student'} edition the edition
 * @param {(release: { head: string, title: string, body: string, readme: string[], files: import('./zip.mjs').ZipEntry[] }) => void} [change] the change
 * @returns {Buffer} the zip
 */
const finisherZip = (edition, change = () => {}) => {
  const { name, address } = SITES.finishers[edition]
  const release = {
    head: '',
    title: name,
    body: '',
    readme: [`${name} v0.4.1 — build ${FINISHER_BUILD}`, 'Static site bundle.', `Hosted at ${address}`, ''],
    files: [
      { name: 'app-B4x9.js', data: Buffer.from(`console.log(${JSON.stringify(FINISHER_BUILD)})\n`) },
      { name: 'app-C0TE.css', data: Buffer.from('body{}\n') },
      { name: 'index.html', data: Buffer.alloc(0) },
    ],
  }
  change(release)
  const page = `<!doctype html>\n<html lang="en-GB">\n  <head>\n    <meta charset="UTF-8" />\n    ${release.head}<title>${release.title}</title>\n    <script type="module" src="./app-B4x9.js"></script>\n    <link rel="stylesheet" href="./app-C0TE.css">\n  </head>\n  <body><a href="#main">Skip</a><a href="https://example.org/x">x</a>${release.body}</body>\n</html>\n`
  const files = release.files.map((file) => (file.name === 'index.html' && file.data.length === 0 ? { ...file, data: Buffer.from(page) } : file))
  const listed = files.map((file) => `  ${file.name.padEnd(20)}  ${file.data.length.toLocaleString('en-GB').padStart(8)} bytes`)
  const readme = release.readme.includes('FILES') ? release.readme : [...release.readme, 'FILES', ...listed, '']
  return writeZip([...files, { name: 'README-HOSTING.txt', data: Buffer.from(readme.join('\n')) }])
}
const FINISHERS = { staff: finisherZip('staff'), student: finisherZip('student') }

/**
 * What the command delivers into a fresh folder, each zip read back by its name.
 *
 * @param {import('node:test').TestContext} t the test, which removes the folder after
 * @param {Record<'staff' | 'student', Buffer>} [finishers] each Finisher edition's zip
 * @returns {Record<string, { name: string, data: Buffer }[]>} each zip's files, by the zip's name
 */
const delivered = (t, finishers) => {
  const dir = mkdtempSync(join(tmpdir(), 'uvt-lobby-package-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const written = writePackages(dir, BUILD, finishers)
  assert.deepEqual(written.map((zip) => basename(zip.path)).sort(), readdirSync(dir).sort(), 'it says what it wrote')
  return Object.fromEntries(readdirSync(dir).map((name) => [name, readZip(readFileSync(join(dir, name)))]))
}

/** A file's text from a zip's files. */
const text = (/** @type {{ name: string, data: Buffer }[]} */ files, /** @type {string} */ name) => {
  const file = files.find((entry) => entry.name === name)
  assert.ok(file, `no ${name}`)
  return file.data.toString('utf8')
}

const STAFF_ZIP = `uon-staff-video-tools-${BUILD.stamp}-site.zip`
const STUDENT_ZIP = `uon-student-video-tools-${BUILD.stamp}-site.zip`
const ONE_ZIP = `uon-video-tools-xerte-${BUILD.stamp}.zip`

test("the Xerte pages are the owner's, read from the lobby's config, each folder named for its page and its name", () => {
  assert.deepEqual(xerteSites(), SITES)
  assert.equal(SITES.lobbies.student.address, CONFIG.LOBBY_ADDRESSES.student)
  assert.equal(SITES.finishers.student.address, CONFIG.TOOLS.finisherStudent.href.xerte)
  assert.equal(xertePage(`${XERTE}play_1`), 'play_1')
  for (const address of ['http://xerte.nottingham.ac.uk/play_1', `${XERTE}play_1/`, `${XERTE}play_x`, 'https://example.com/play_1', 'finisher/']) {
    assert.throws(() => xertePage(address), /is not a Xerte page's address/, address)
  }
  assert.equal(kebab('UoN Staff Video Tools'), 'uon-staff-video-tools')
  assert.equal(kebab(' A  B—c! '), 'a-b-c')
})

test("without the Finisher's zips, each lobby's zip is delivered alone: flat, its page as built for Xerte, a README naming its page", (t) => {
  const zips = delivered(t)
  assert.deepEqual(Object.keys(zips).sort(), [STAFF_ZIP, STUDENT_ZIP])
  for (const [edition, zip] of /** @type {const} */ ([['staff', STAFF_ZIP], ['student', STUDENT_ZIP]])) {
    const files = zips[zip]
    assert.deepEqual(files.map((file) => file.name), ['index.html', 'README-HOSTING.txt'], zip)
    const page = text(files, 'index.html')
    assert.equal(page, renderLobby({ edition, home: 'xerte' }), zip)
    const readme = text(files, 'README-HOSTING.txt')
    const { name, address } = SITES.lobbies[edition]
    assert.ok(readme.startsWith(`${name} — the lobby, build ${BUILD.stamp}\n`), zip)
    assert.ok(readme.includes(`\nHosted at ${address}\n`), zip)
    assert.ok(readme.endsWith(`\nFILES\n  index.html  ${Buffer.byteLength(page).toLocaleString('en-GB')} bytes\n`), zip)
  }
})

test("the student lobby's zip names nothing of the staff side: not its name, no entry's name, no file, its inline script included", (t) => {
  const zips = delivered(t, FINISHERS)
  const student = [zips[STUDENT_ZIP], zips[ONE_ZIP].filter((file) => file.name.startsWith(`${SITES.lobbies.student.folder}/`))]
  assert.deepEqual(staffNamed(STUDENT_ZIP), [])
  for (const files of student) {
    assert.equal(files.length, 2)
    for (const file of files) {
      assert.deepEqual(staffNamed(file.name), [], file.name)
      assert.deepEqual(staffNamed(file.data.toString('utf8')), [], file.name)
    }
    assert.match(text(files, files[0].name), /<script>\(function startLobby\(/, 'the script is there, and searched')
  }
  // The search finds the staff side in the staff lobby's zip, its README too.
  assert.ok(staffNamed(STAFF_ZIP).length > 0)
  assert.ok(staffNamed(text(zips[STAFF_ZIP], 'README-HOSTING.txt')).length > 0)
  assert.ok(staffNamed(text(zips[STAFF_ZIP], 'index.html')).length > 5)
})

test('the one zip has a folder for each Xerte page, an upload-ready page at the top of each, the student Finisher once', (t) => {
  const zips = delivered(t, FINISHERS)
  assert.deepEqual(Object.keys(zips).sort(), [STAFF_ZIP, STUDENT_ZIP, ONE_ZIP].sort())
  const files = zips[ONE_ZIP]
  assert.deepEqual([...new Set(files.map((file) => file.name.split('/')[0]))], ['README.txt', ...FOLDERS])
  for (const file of files.slice(1)) assert.equal(file.name.split('/').length, 2, `${file.name} sits at the top of its folder`)
  /** The files under a folder, named as they sit in it. */
  const under = (/** @type {string} */ folder) =>
    files.filter((file) => file.name.startsWith(`${folder}/`)).map((file) => [file.name.slice(folder.length + 1), file.data.toString('base64')])
  const as = (/** @type {{ name: string, data: Buffer }[]} */ entries) => entries.map((file) => [file.name, file.data.toString('base64')])
  // Each lobby's folder holds its own zip's files; each Finisher's, its zip's, as they are.
  assert.deepEqual(under(SITES.lobbies.staff.folder), as(zips[STAFF_ZIP]))
  assert.deepEqual(under(SITES.lobbies.student.folder), as(zips[STUDENT_ZIP]))
  assert.deepEqual(under(SITES.finishers.staff.folder), as(readZip(FINISHERS.staff)))
  assert.deepEqual(under(SITES.finishers.student.folder), as(readZip(FINISHERS.student)))
  // Each folder's page is its own, so the student Finisher's page is in the zip once.
  assert.deepEqual(
    FOLDERS.map((folder) => headTitle(text(files, `${folder}/index.html`))),
    ['UoN Staff Video Tools', 'UoN Student Video Tools', 'UoN Staff Video Finisher', 'UoN Student Video Finisher'],
  )
  assert.equal(files.filter((file) => file.name.endsWith('/index.html') && headTitle(file.data.toString('utf8')) === 'UoN Student Video Finisher').length, 1)
  // Its README says which folder goes to which page, and what each holds.
  const readme = text(files, 'README.txt')
  assert.ok(readme.startsWith(`UoN Video Tools on Xerte — build ${BUILD.stamp}\n`))
  for (const [site, build] of /** @type {[{ folder: string, address: string }, string][]} */ ([
    [SITES.lobbies.staff, `UoN Staff Video Tools — the lobby, build ${BUILD.stamp}`],
    [SITES.lobbies.student, `UoN Student Video Tools — the lobby, build ${BUILD.stamp}`],
    [SITES.finishers.staff, 'UoN Staff Video Finisher v0.4.1 — build v0.4.1+20261204.9071bbe8'],
    [SITES.finishers.student, 'UoN Student Video Finisher v0.4.1 — build v0.4.1+20261204.9071bbe8'],
  ])) {
    assert.ok(readme.includes(`\n  ${site.folder}/\n    for ${site.address}\n    ${build}\n`), site.folder)
  }
})

test("a Finisher zip that is not its edition's whole release for its page is refused, saying what to give, and nothing is written", (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'uvt-lobby-package-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  /** What each option must be given instead. */
  const again = {
    staff: "give UoN Staff Video Finisher's zip for https://xerte.nottingham.ac.uk/play_56624, as the Finisher's `npm run package:xerte` makes it",
    student: "give UoN Student Video Finisher's zip for https://xerte.nottingham.ac.uk/play_57300, as the Finisher's `npm run package:xerte -- --edition student` makes it",
  }
  /** @type {Record<string, [Record<'staff' | 'student', Buffer>, 'staff' | 'student', RegExp]>} */
  const cases = {
    'the editions swapped': [{ staff: FINISHERS.student, student: FINISHERS.staff }, 'staff', /its README is not UoN Staff Video Finisher's release/],
    'the staff edition twice': [{ staff: FINISHERS.staff, student: FINISHERS.staff }, 'student', /its README is not UoN Student Video Finisher's release/],
    'a release for the old page': [
      { ...FINISHERS, student: finisherZip('student', (r) => (r.readme[2] = 'Hosted at https://xerte.nottingham.ac.uk/play_57263')) },
      'student',
      /its README does not say it is hosted at https:\/\/xerte\.nottingham\.ac\.uk\/play_57300/,
    ],
    'a folder in it': [{ ...FINISHERS, staff: finisherZip('staff', (r) => r.files.push({ name: 'assets/app.js', data: Buffer.from('x') })) }, 'staff', /the zip is not flat: assets\/app\.js/],
    'a file its README lists, missing': [
      { ...FINISHERS, student: writeZip(readZip(FINISHERS.student).filter((file) => file.name !== 'app-B4x9.js')) },
      'student',
      /its files are not the ones its README lists: app-B4x9\.js \d+ listed, not held;/,
    ],
    'a file its README does not list': [
      { ...FINISHERS, staff: writeZip([...readZip(FINISHERS.staff), { name: 'extra.txt', data: Buffer.from('x') }]) },
      'staff',
      /its files are not the ones its README lists: extra\.txt 1 held, not listed;/,
    ],
    'a file of another size': [
      { ...FINISHERS, staff: writeZip(readZip(FINISHERS.staff).map((file) => (file.name === 'app-C0TE.css' ? { ...file, data: Buffer.from('body{} \n') } : file))) },
      'staff',
      /its files are not the ones its README lists: app-C0TE\.css 7 listed, not held, app-C0TE\.css 8 held, not listed;/,
    ],
    'its page naming a file it does not hold': [
      {
        ...FINISHERS,
        staff: finisherZip('staff', (r) => {
          r.files = r.files.filter((file) => file.name !== 'app-C0TE.css')
        }),
      },
      'staff',
      /its page names \.\/app-C0TE\.css, which the zip does not hold/,
    ],
    'its build not in its scripts': [
      { ...FINISHERS, student: finisherZip('student', (r) => (r.files[0] = { name: 'app-B4x9.js', data: Buffer.from('console.log("v0.4.0+20261203.6fcd0f2b")\n') })) },
      'student',
      /its scripts carry no build for v0\.4\.1, not the build its README names, v0\.4\.1\+20261204\.9071bbe8;/,
    ],
    "its README's build not its version's": [
      { ...FINISHERS, staff: finisherZip('staff', (r) => (r.readme[0] = `UoN Staff Video Finisher v0.4.2 — build ${FINISHER_BUILD}`)) },
      'staff',
      /its README is not UoN Staff Video Finisher's release/,
    ],
    'a file listed twice': [
      {
        ...FINISHERS,
        staff: writeZip(
          readZip(FINISHERS.staff).map((file) =>
            file.name === 'README-HOSTING.txt' ? { ...file, data: Buffer.from(file.data.toString('utf8').replace(/^( {2}app-C0TE\.css .*\n)/m, '$1$1')) } : file,
          ),
        ),
      },
      'staff',
      /its files are not the ones its README lists: app-C0TE\.css 7 listed, not held;/,
    ],
    "its page naming a file it does not hold, in single quotes and capitals": [
      { ...FINISHERS, student: finisherZip('student', (r) => (r.head = "<SCRIPT SRC = './gone.js'></SCRIPT>")) },
      'student',
      /its page names \.\/gone\.js, which the zip does not hold/,
    ],
    'its page naming a file it does not hold, unquoted': [
      { ...FINISHERS, student: finisherZip('student', (r) => (r.head = '<link rel=icon href=./gone.svg>')) },
      'student',
      /its page names \.\/gone\.svg, which the zip does not hold/,
    ],
    'its page naming a file in a form not checked': [
      { ...FINISHERS, staff: finisherZip('staff', (r) => (r.head = '<link rel=icon href="/icon.svg">')) },
      'staff',
      /its page names \/icon\.svg, a form this packager does not check/,
    ],
    'its page holding SVG, whose title is not an HTML title': [
      { ...FINISHERS, student: finisherZip('student', (r) => (r.body = '<svg><title/></svg><img src=missing.png>')) },
      'student',
      /its page holds <svg>, which this packager does not check/,
    ],
    'its page naming a file by srcset': [
      { ...FINISHERS, staff: finisherZip('staff', (r) => (r.body = '<img alt="" srcset="./gone.png 2x">')) },
      'staff',
      /its page holds srcset, which this packager does not check/,
    ],
    'its page ending a comment as HTML does': [
      { ...FINISHERS, staff: finisherZip('staff', (r) => (r.body = '<!--!> <textarea> --> <img src=missing.png>')) },
      'staff',
      /its page names missing\.png, which the zip does not hold/,
    ],
    'its page holding an iframe, whose content is text': [
      { ...FINISHERS, student: finisherZip('student', (r) => (r.body = '<iframe>Example: <textarea></iframe><img src=missing.png>')) },
      'student',
      /its page holds <iframe>, which this packager does not check/,
    ],
    'its page holding a script that HTML may read past its first end tag': [
      { ...FINISHERS, staff: finisherZip('staff', (r) => (r.body = '<script><!--<script></script><textarea></script><img src=missing.png>')) },
      'staff',
      /its page holds <!-- in a script, which this packager does not check/,
    ],
    'its page opening a title in a select, where HTML drops it': [
      { ...FINISHERS, student: finisherZip('student', (r) => (r.body = '<select><title>Pick</select><img src=missing.png>')) },
      'student',
      /its page holds <title> in a select, which this packager does not check/,
    ],
    'its page holding a template, whose content HTML parses in modes of its own': [
      { ...FINISHERS, staff: finisherZip('staff', (r) => (r.body = '<template><col><title>Pick</template><img src=missing.png>')) },
      'staff',
      /its page holds <template>, which this packager does not check/,
    ],
    'its page holding a template inside a select': [
      { ...FINISHERS, student: finisherZip('student', (r) => (r.body = '<select><template><select></select></template><title>Pick</select><img src=missing.png>')) },
      'student',
      /its page holds <template>, which this packager does not check/,
    ],
    'its build shortened in its README': [
      { ...FINISHERS, staff: finisherZip('staff', (r) => (r.readme[0] = `UoN Staff Video Finisher v0.4.1 — build ${FINISHER_BUILD.slice(0, -1)}`)) },
      'staff',
      /its scripts carry v0\.4\.1\+20261204\.9071bbe8 for v0\.4\.1, not the build its README names, v0\.4\.1\+20261204\.9071bbe;/,
    ],
    "its README's build not in the form of a build": [
      { ...FINISHERS, staff: finisherZip('staff', (r) => (r.readme[0] = 'UoN Staff Video Finisher v0.4.1 — build v0.4.1+dev')) },
      'staff',
      /its README is not UoN Staff Video Finisher's release/,
    ],
    'two builds in its scripts': [
      { ...FINISHERS, student: finisherZip('student', (r) => r.files.push({ name: 'job-D1.js', data: Buffer.from('"v0.4.1+20261203.6fcd0f2b"') })) },
      'student',
      /its scripts carry v0\.4\.1\+20261204\.9071bbe8, v0\.4\.1\+20261203\.6fcd0f2b for v0\.4\.1/,
    ],
    'no page': [
      {
        ...FINISHERS,
        staff: finisherZip('staff', (r) => {
          r.files = r.files.filter((file) => file.name !== 'index.html')
        }),
      },
      'staff',
      /the zip has no index\.html/,
    ],
    'no README': [{ ...FINISHERS, staff: writeZip(readZip(FINISHERS.staff).filter((file) => file.name !== 'README-HOSTING.txt')) }, 'staff', /the zip has no README-HOSTING\.txt/],
    'its page titled as another': [{ ...FINISHERS, staff: finisherZip('staff', (r) => (r.title = 'UoN Student Video Finisher')) }, 'staff', /its page is titled "UoN Student Video Finisher"/],
    'a page whose head is not plain': [{ ...FINISHERS, staff: finisherZip('staff', (r) => (r.head = '<!-- x -->')) }, 'staff', /its page is titled null/],
    'not a zip': [{ ...FINISHERS, student: Buffer.from('a Finisher zip, not') }, 'student', /not a zip this reader takes/],
  }
  for (const [name, [finishers, edition, message]] of Object.entries(cases)) {
    assert.throws(
      () => writePackages(dir, BUILD, finishers),
      (/** @type {unknown} */ error) => {
        assert.ok(error instanceof Error, name)
        assert.ok(error.message.startsWith(`--${edition}-finisher: `), `${name}: ${error.message}`)
        assert.match(error.message, message, name)
        assert.ok(error.message.endsWith(`; ${again[edition]}`), `${name}: ${error.message}`)
        return true
      },
      name,
    )
    assert.deepEqual(readdirSync(dir), [], `${name}: nothing is written`)
  }
  assert.equal(finisherFiles('staff', SITES.finishers.staff, FINISHERS.staff).build, `UoN Staff Video Finisher v0.4.1 — build ${FINISHER_BUILD}`)
  // A file whose name holds spaces is listed as the Finisher's packaging lists it, and read so.
  const spaced = finisherZip('staff', (r) => r.files.push({ name: 'terms and conditions 2.txt', data: Buffer.from('x') }))
  assert.ok(finisherFiles('staff', SITES.finishers.staff, spaced).entries.some((file) => file.name === 'terms and conditions 2.txt'))
})

test("a page's references are read as HTML reads its tags, and what it does not follow is listed apart", () => {
  const page = `<!doctype html><html><head><script>var a = "<img src=x.js>"</script><!-- <script src=c.js> -->
<SCRIPT SRC = './a.js'></SCRIPT><link rel=stylesheet href=./b.css><title>x <img src=t.png></title><textarea><img src=ta.png></textarea></head>
<body><a href="#main">x</a><img alt="src=bad" src="./i.png" data-src="./d.png"><!--><img src=after-empty.png><!--->x<!-- a --!><img src=after-bang.png>
</a href=end.png title=">"><img src=after-end.png><!x <img src=bogus.png>><?x <img src=pi.png>></ <img src=nameless.png>></body></html>`
  assert.deepEqual(pageReferences(page), { references: ['./a.js', './b.css', '#main', './i.png', 'after-empty.png', 'after-bang.png', 'after-end.png'], unchecked: [] })
  assert.deepEqual(pageReferences('<svg><title/></svg><img src=missing.png>'), { references: [], unchecked: ['<svg>'] })
  assert.deepEqual(pageReferences('<img SRCSET="a.png 2x" src=a.png><STYLE>a{} <img src=s.png></STYLE><base href=./><div style="x"></div><math></math>'), {
    references: ['a.png', './'],
    unchecked: ['srcset', '<style>', '<base>', 'style', '<math>'],
  })
  for (const element of ['base', 'frameset', 'iframe', 'math', 'noembed', 'noframes', 'noscript', 'plaintext', 'style', 'svg', 'template', 'xmp']) {
    assert.deepEqual(pageReferences(`<${element.toUpperCase()}>`).unchecked, [`<${element}>`], element)
  }
  for (const attribute of ['action', 'background', 'data', 'formaction', 'http-equiv', 'imagesrcset', 'manifest', 'ping', 'poster', 'srcdoc', 'srcset', 'style', 'xlink:href']) {
    assert.deepEqual(pageReferences(`<div ${attribute.toUpperCase()}="a">`).unchecked, [attribute], attribute)
  }
  // Comments end as HTML ends them; a script holding `<!--` is listed, as HTML may read past its first end tag.
  assert.deepEqual(pageReferences('<!--!> <img src=in.png> --><img src=a.png><!----!><img src=b.png><!---!> <img src=in.png> --><!---><img src=c.png><!-- x -->').references, ['a.png', 'b.png', 'c.png'])
  assert.deepEqual(pageReferences('<script><!--<script></script><img src=a.png></script>').unchecked, ['<!-- in a script'])
  // A select's options are read; a script, style, title or textarea opened inside one is listed, and none after it.
  assert.deepEqual(pageReferences('<select><option>a</option></select><textarea>x</textarea><img src=a.png>'), { references: ['a.png'], unchecked: [] })
  for (const element of ['script', 'style', 'title', 'textarea']) {
    assert.ok(pageReferences(`<SELECT><option>a<${element}>`).unchecked.includes(`<${element}> in a select`), element)
  }
  // Names are lowered in ASCII alone, as HTML lowers them: the Kelvin sign is not a k.
  assert.deepEqual(pageReferences('<div xlin\u212A:href=a>').unchecked, [])
  assert.deepEqual(pageReferences('<a href').references, [])
  assert.deepEqual(pageReferences('<a href=x').references, ['x'])
  assert.deepEqual(pageReferences("<a href='x").references, ['x'])
})

test('the zips are written all or nothing: a refusal, a failed write or a failed placing leaves the folder as it was', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'uvt-lobby-package-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const names = [STAFF_ZIP, STUDENT_ZIP, ONE_ZIP]
  // The old zips, and files an earlier run might have left beside them, none of this run's.
  const others = [`${ONE_ZIP}.partial`, `${ONE_ZIP}.previous`, '.package-lobby-old']
  for (const name of [...names, ...others]) writeFileSync(join(dir, name), `the old ${name}`)
  const all = [...names, ...others].sort()
  const now = () => readdirSync(dir).sort().map((name) => [name, readFileSync(join(dir, name), 'utf8')])
  const old = now()
  assert.deepEqual(old.map(([name]) => name), all)
  /**
   * The file system's writes, the `n`th call of the kind named failing, and
   * every rename to `to`.
   *
   * @param {'writeFileSync' | 'renameSync'} kind the kind
   * @param {number} n which call fails, from 1; 0 for none
   * @param {string} [to] a path every rename to fails
   */
  const failing = (kind, n, to = '') => {
    let calls = 0
    /** @type {{ writeFileSync: typeof writeFileSync, renameSync: typeof renameSync, rmSync: typeof rmSync }} */
    const io = {
      writeFileSync: (file, data, options) => {
        if (kind === 'writeFileSync' && ++calls === n) throw new Error(`write ${n} failed`)
        writeFileSync(file, data, options)
      },
      renameSync: (from, into) => {
        if (kind === 'renameSync') calls += 1
        if ((kind === 'renameSync' && calls === n) || into === to) throw new Error(`rename ${calls} failed`)
        renameSync(from, into)
      },
      rmSync,
    }
    return io
  }
  // A refusal, made after both lobbies' zips are made.
  assert.throws(() => writePackages(dir, BUILD, { staff: FINISHERS.student, student: FINISHERS.student }), /--staff-finisher/)
  assert.deepEqual(now(), old)
  // Each write fails in turn, then each rename: an old zip moved aside, or a new one put in place.
  for (let n = 1; n <= 3; n += 1) {
    assert.throws(() => writePackages(dir, BUILD, FINISHERS, failing('writeFileSync', n)), new RegExp(`write ${n} failed`))
    assert.deepEqual(now(), old, `write ${n}`)
  }
  for (let n = 1; n <= 6; n += 1) {
    assert.throws(() => writePackages(dir, BUILD, FINISHERS, failing('renameSync', n)), new RegExp(`rename ${n} failed`))
    assert.deepEqual(now(), old, `rename ${n}`)
  }
  // An old zip that cannot be put back stays in the run's folder and is named; the others are put back.
  const student = join(dir, STUDENT_ZIP)
  assert.throws(
    () => writePackages(dir, BUILD, FINISHERS, failing('renameSync', 0, student)),
    (/** @type {unknown} */ error) => {
      assert.ok(error instanceof Error)
      const kept = /^rename 4 failed; and not all could be put back: the old (.+) is (.+); move each back by hand$/.exec(error.message)
      assert.ok(kept, error.message)
      assert.equal(kept[1], student)
      assert.equal(readFileSync(kept[2], 'utf8'), `the old ${STUDENT_ZIP}`)
      renameSync(kept[2], student)
      rmSync(dirname(kept[2]), { recursive: true })
      return true
    },
  )
  assert.deepEqual(now(), old)
  // Anything but a file where a zip goes, a folder or a link even to nothing, is refused before anything is written, and left.
  rmSync(student)
  mkdirSync(student)
  assert.throws(() => writePackages(dir, BUILD, FINISHERS), /uon-student-video-tools-20261204\.a1506521-site\.zip is not a file, and a zip goes there: move it/)
  rmSync(student, { recursive: true })
  symlinkSync(join(dir, 'nowhere.zip'), student)
  assert.throws(() => writePackages(dir, BUILD, FINISHERS), /uon-student-video-tools-20261204\.a1506521-site\.zip is not a file, and a zip goes there: move it/)
  assert.equal(readlinkSync(student), join(dir, 'nowhere.zip'))
  assert.ok(!readdirSync(dir).includes('nowhere.zip'))
  rmSync(student)
  writeFileSync(student, `the old ${STUDENT_ZIP}`)
  assert.deepEqual(now(), old)
  // With nothing in the way, all three replace the old ones; nothing else there is touched, and the run leaves nothing.
  writePackages(dir, BUILD, FINISHERS)
  assert.deepEqual(readdirSync(dir).sort(), all)
  for (const name of names) assert.ok(readZip(readFileSync(join(dir, name))).length > 0, name)
  for (const name of others) assert.equal(readFileSync(join(dir, name), 'utf8'), `the old ${name}`, name)
})

test('the command takes both Finisher zips or neither', () => {
  assert.deepEqual(parseArgs([]), {})
  assert.deepEqual(parseArgs(['--staff-finisher', 'a.zip', '--student-finisher', 'b.zip']), { staff: 'a.zip', student: 'b.zip' })
  assert.deepEqual(parseArgs(['--student-finisher', 'b.zip', '--staff-finisher', 'a.zip']), { staff: 'a.zip', student: 'b.zip' })
  for (const args of [
    ['--staff-finisher', 'a.zip'],
    ['--staff-finisher'],
    ['--staff-finisher', 'a.zip', '--staff-finisher', 'b.zip'],
    ['--staff-finisher', '--student-finisher', 'b.zip'],
    ['a.zip'],
    ['--edition', 'staff'],
    ['--staff-finisher', 'a.zip', '--student-finisher', 'b.zip', 'c.zip'],
  ]) {
    assert.equal(parseArgs(args), null, args.join(' '))
  }
})

test('a package is named for the commit it is built from, and git ignores the folder it is written to', () => {
  const { stamp, date } = commitStamp()
  const git = (/** @type {string[]} */ args) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8' }).trim()
  assert.equal(stamp, `${git(['log', '-1', '--format=%cd', '--date=format:%Y%m%d'])}.${git(['rev-parse', 'HEAD']).slice(0, 8)}`)
  assert.match(stamp, /^\d{8}\.[0-9a-f]{8}$/)
  assert.equal(date.getTime(), new Date(git(['log', '-1', '--format=%cI'])).getTime())
  for (const name of [STAFF_ZIP, ONE_ZIP]) assert.equal(git(['check-ignore', `release/${name}`]), `release/${name}`)
})
