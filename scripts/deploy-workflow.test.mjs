// CI runs every check the gate runs (UVT-8). The root's `npm run check` is a
// chain of commands, and the deploy workflow calls them apart — each tool's
// check from its own folder, then check:root — so a command added to the chain
// alone would never run on CI. Each command of the chain must be a step of the
// build job, run from the folder the chain runs it in, before the first build;
// the accessibility gate's browser is installed first, into the cache the gate
// reads; and the checkout is checked clean after the gate, before any build.
// Each gate step runs unconditionally and fails the job when it fails; CI runs
// this file on its own before the gates, so removing a gate step cannot also
// remove the test that misses it. Each folder of the site the lobby links to
// is built by its own command at its own base path and gathered from its own
// output, and each of the Finisher's editions is checked by its page's title
// before the upload (UVT-10).
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { Buffer } from 'node:buffer'
import { createHash } from 'node:crypto'
import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { renderLobby } from './build-lobby.mjs'

const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
const WORKFLOW = readFileSync(new URL('../.github/workflows/deploy-pages.yml', import.meta.url), 'utf8')

/** Git and bash for a fixture: the caller's environment without its Git variables, so Git sees the fixture alone. */
const ENV = Object.fromEntries(Object.entries(process.env).filter(([name]) => !name.startsWith('GIT_')))

/** The build job's text, from its header to the next job's key (a comment between them stays the build job's); a carriage return anywhere is refused, as the layout's lines end in a line feed alone. */
function buildJob(text) {
  if (text.includes('\r')) throw new Error('the workflow holds a carriage return: its lines must end in a line feed alone')
  const job = text.split(/^ {2}build:\n/m)[1]?.split(/^ {2}[A-Za-z0-9_-]+:/m)[0]
  if (!job) throw new Error('the workflow has no build job')
  return job
}

/** What the reader gives for a value written in a form beyond this workflow's layout: it equals nothing a check wants. */
const UNREAD = '<a YAML form this reader does not read>'

/**
 * A value read in this workflow's own layout, from its first line's text and
 * the lines after the key, which sits `indent` spaces in: a single-line plain
 * value, or, where `block` allows it, a literal block (`|`) whose every line
 * starts exactly two spaces in from the key or is blank, however many spaces
 * it holds;
 * layout is ASCII spaces alone and a value printable ASCII. Any other form —
 * another block indicator, a plain value continued on a line below, blank
 * lines between, a block line indented otherwise, a no-break space or a tab —
 * reads as UNREAD, so a check on it fails rather than passing on a value YAML
 * would read otherwise (UVT-8.1 holds the forms beyond). Returns the value
 * and the index of its last line.
 *
 * @param {string[]} lines the step's lines
 * @param {number} at the key's line
 * @param {string} first the text after the key
 * @param {number} indent the key's indentation
 * @param {boolean} block whether a literal block is this layout's form for the key
 * @returns {{ value: string, last: number }} the value and its last line
 */
function scalar(lines, at, first, indent, block) {
  // Layout is ASCII spaces alone, and a value printable ASCII: a no-break space or a tab is never taken for layout.
  const below = new RegExp(`^ {${indent + 1},}[^ ]`)
  const blank = /^ *$/
  const ascii = (text) => /^[\x20-\x7e]*$/.test(text)
  let last = at
  const run = () => {
    while (last + 1 < lines.length && (below.test(lines[last + 1]) || blank.test(lines[last + 1]))) last += 1
  }
  if (/^[|>][-+0-9]*$/.test(first)) {
    run()
    const body = lines.slice(at + 1, last + 1)
    const inside = new RegExp(`^ {${indent + 2}}[\\x21-\\x7e]`)
    if (!block || first !== '|' || !body.every((l) => blank.test(l) || (inside.test(l) && ascii(l)))) return { value: UNREAD, last }
    return { value: body.map((l) => l.slice(indent + 2)).join('\n').trim(), last }
  }
  run()
  const continued = lines.slice(at + 1, last + 1).some((l) => below.test(l))
  if (!continued) last = at
  return { value: continued || !ascii(first) ? UNREAD : first, last }
}

/**
 * The build job's steps, each `{ name, run, dir, env, with, guards, uses }`,
 * read from the workflow by its indentation (this file's own layout, no YAML
 * dependency): a step starts `      - `, its keys sit at eight spaces, each
 * value read in this layout's forms alone (`scalar`), and an `env:` or `with:`
 * block its entries at ten, a comment or blank line among them passed over;
 * any other line the reader does not read is refused (it throws). `guards`
 * lists the keys that could let the step be skipped or fail quietly: `if`,
 * `continue-on-error`, `shell`.
 */
function buildSteps(text) {
  const steps = []
  for (const block of buildJob(text).split(/^ {6}- /m).slice(1)) {
    const lines = `        ${block}`.split('\n')
    /** @type {{ name: string, run: string, dir: string, env: Record<string, string>, with: Record<string, string>, guards: string[], uses: string }} */
    const step = { name: '', run: '', dir: '.', env: {}, with: {}, guards: [], uses: '' }
    for (let i = 0; i < lines.length; i += 1) {
      const m = lines[i].match(/^ {8}([a-z-]+): *(.*)$/)
      if (!m) {
        // Only a comment or a blank line goes unread: any other line is a form beyond this layout (`if : false`, say).
        if (/^ *(#.*)?$/.test(lines[i])) continue
        throw new Error(`the workflow's step line ${JSON.stringify(lines[i].trim())} is not in this reader's layout`)
      }
      const [, key, first] = m
      if (key === 'env' || key === 'with') {
        // An inline mapping (`env: { BASH_ENV: x }`) is a form beyond this layout: refused, never read as empty.
        if (!/^(#.*)?$/.test(first.trim())) throw new Error(`the workflow's step line ${JSON.stringify(lines[i].trim())} is not in this reader's layout`)
        while (i + 1 < lines.length && (/^ {10}[A-Za-z_][A-Za-z0-9_-]*:/.test(lines[i + 1]) || /^ *(#.*)?$/.test(lines[i + 1]))) {
          const v = lines[(i += 1)].match(/^ {10}([A-Za-z_][A-Za-z0-9_-]*): *(.*)$/)
          if (!v) continue
          const { value, last } = scalar(lines, i, v[2], 10, false)
          step[key][v[1]] = value
          i = last
        }
        continue
      }
      const { value, last } = scalar(lines, i, first, 8, key === 'run')
      i = last
      if (key === 'name') step.name = value
      if (key === 'uses') step.uses = value
      if (key === 'working-directory') step.dir = value
      if (['if', 'continue-on-error', 'shell'].includes(key)) step.guards.push(`${key}: ${value}`)
      if (key === 'run') step.run = value
    }
    steps.push(step)
  }
  return steps
}

/** The root `check` chain's commands, each with the folder it runs in. */
function gateCommands(script) {
  return script.split('&&').map((part) => {
    const words = part.trim().split(/\s+/)
    const at = words.indexOf('--prefix')
    if (at === -1) return { run: words.join(' '), dir: '.' }
    const dir = words[at + 1]
    words.splice(at, 2)
    return { run: words.join(' '), dir }
  })
}

const steps = buildSteps(WORKFLOW)
const firstBuild = steps.findIndex((s) => /\bnpm run build\b|build-lobby\.mjs/.test(s.run))
const stepOf = (c) => steps.findIndex((s) => s.run === c.run && s.dir === c.dir)
const clean = steps.findIndex((s) => /git status --porcelain --untracked-files=all/.test(s.run) && /test ! -e finisher\/dist/.test(s.run))

test('the build job is read: its steps, a build among them', () => {
  assert.ok(steps.length >= 8, `${steps.length} steps`)
  assert.ok(firstBuild > 0)
})

test('each command of the root gate is a step of CI, from its own folder, before the first build', () => {
  const commands = gateCommands(pkg.scripts.check)
  assert.ok(commands.length >= 3)
  for (const c of commands) {
    const at = stepOf(c)
    assert.ok(at !== -1, `CI never runs "${c.run}" in ${c.dir}`)
    assert.ok(at < firstBuild, `CI runs "${c.run}" in ${c.dir} after a build`)
    assert.deepEqual(steps[at].guards, [], `CI's step "${c.run}" in ${c.dir} can be skipped or fail quietly`)
  }
})

/** The build job's own keys, at four spaces, wherever they sit around its steps. */
const jobKeys = (text) => [...buildJob(text).matchAll(/^ {4}([a-z-]+):/gm)].map((m) => m[1])

/**
 * The workflow's lines that write a key or a node in a form beyond this file's
 * layout, which the readers here would pass over: a space before a key's
 * colon (`defaults :`), a quoted or complex key, a merge key, an anchor or an
 * alias, or a tab anywhere. Comments are left out, save for a tab; the readers refuse the rest of what they do
 * not read.
 *
 * @param {string} text the workflow
 * @returns {string[]} the lines in such a form
 */
function beyondLayout(text) {
  return text.split('\n').filter((l) => l.includes('\t') || (!/^ *#/.test(l) && /^ *(-  *)?((["'][^"']*["']|[A-Za-z_-]+ +) *:( |$)|<<|\? )|: +[&*][A-Za-z0-9_-]|^ *- +[&*][A-Za-z0-9_-]/.test(l)))
}

test('the workflow writes every key in the layout its readers read: no spaced, quoted, complex or merge key, no anchor or alias', () => {
  assert.deepEqual(beyondLayout(WORKFLOW), [])
  const forms = ['    defaults\t:', '    run: a\tb', '    defaults :', '    "if": false', "  'build':", '    ? defaults', '    <<: *job', '    defaults: &d', '      run: *d', '      - &step', '      - if : false']
  for (const form of forms) assert.deepEqual(beyondLayout(`jobs:\n${form}\n`), [form], form)
})

test('the build job itself runs unconditionally and fails on a failed step, every step from the root by default', () => {
  const keys = jobKeys(WORKFLOW)
  assert.ok(keys.includes('steps') && keys.includes('runs-on'), `the job's keys are read: ${keys}`)
  assert.deepEqual(keys.filter((k) => ['if', 'continue-on-error', 'defaults'].includes(k)), [])
  // No workflow default either: a step with no working-directory runs at the root of the checkout.
  assert.doesNotMatch(WORKFLOW, /^defaults:/m)
})

test('the build job runs on a pinned Ubuntu release, one the pinned Playwright installs its browser on, never ubuntu-latest', () => {
  const runsOn = buildJob(WORKFLOW).match(/^ {4}runs-on:\s*(\S+)/m)?.[1]
  assert.equal(runsOn, 'ubuntu-24.04', `the build job runs on ${runsOn}`)
})

test("the job's keys are read wherever they sit: after the step list, before a comment and the next job", () => {
  const fixture = ['jobs:', '  build:', '    runs-on: ubuntu-latest', '    steps:', '      - run: npm ci', '    continue-on-error: true', '  # the next job', '  deploy:', '    if: false', ''].join('\n')
  assert.deepEqual(jobKeys(fixture), ['runs-on', 'steps', 'continue-on-error'])
})

test('CI runs this file on its own, unconditionally, before every gate command', () => {
  const parity = stepOf({ run: 'node --test scripts/deploy-workflow.test.mjs', dir: '.' })
  assert.ok(parity !== -1, 'CI never runs scripts/deploy-workflow.test.mjs on its own')
  assert.deepEqual(steps[parity].guards, [])
  for (const c of gateCommands(pkg.scripts.check)) assert.ok(parity < stepOf(c), `the parity check runs after "${c.run}"`)
})

test('a command added to the chain alone is caught', () => {
  const extra = gateCommands(`${pkg.scripts.check} && npm run lint:extra`).at(-1)
  assert.equal(steps.findIndex((s) => s.run === extra.run && s.dir === extra.dir), -1)
})

test('check:root runs the accessibility gate, and CI installs its browser first, into the cache the gate reads', () => {
  assert.match(pkg.scripts['check:root'], /&& npm run a11y &&/)
  const install = steps.findIndex((s) => /playwright install\b.*--only-shell chromium/.test(s.run))
  const root = steps.findIndex((s) => s.run === 'npm run check:root')
  assert.ok(install !== -1 && install < root, 'the browser is installed before check:root')
  assert.match(steps[install].run, /PLAYWRIGHT_BROWSERS_PATH=\$RUNNER_TEMP\/ms-playwright" >> "\$GITHUB_ENV"/)
  assert.match(steps[install].run, /PLAYWRIGHT_BROWSERS_PATH="\$RUNNER_TEMP\/ms-playwright" npm exec --no -- playwright install/)
})

test("RE in Schools' gate runs its accessibility pack, and CI installs the pack's browser before that gate (UVT-13)", () => {
  const tool = JSON.parse(readFileSync(new URL('../re-schools/package.json', import.meta.url), 'utf8'))
  assert.match(tool.scripts.check, /&& npm run a11y(?: &&|$)/, "re-schools' check runs npm run a11y")
  const install = steps.findIndex((s) => /playwright install\b.*--only-shell chromium/.test(s.run))
  const gate = stepOf({ run: 'npm run check', dir: 're-schools' })
  assert.ok(gate !== -1, "CI never runs re-schools' check from its folder")
  assert.ok(install !== -1 && install < gate, "the browser is installed before re-schools' check")
})

test('the checkout is checked clean after the gate, before the first build', () => {
  const lastGate = Math.max(...gateCommands(pkg.scripts.check).map(stepOf))
  assert.ok(clean > lastGate && clean < firstBuild, `the clean check sits at ${clean}, the gate ends at ${lastGate}, the first build at ${firstBuild}`)
  assert.deepEqual(steps[clean].guards, [])
  assert.equal(steps[clean].dir, '.', 'the clean check runs at the root of the checkout, as its fixture below does')
})

test('the clean check, run as CI runs it (bash -e), fails on either dist/ alone and on an untracked file', () => {
  /** @type {[string, (dir: string) => void, number][]} */
  const cases = [
    ['a clean checkout', () => {}, 0],
    ['finisher/dist alone', (d) => mkdirSync(join(d, 'finisher', 'dist'), { recursive: true }), 1],
    ['finisher/dist-student alone', (d) => mkdirSync(join(d, 'finisher', 'dist-student'), { recursive: true }), 1],
    ['name-graphics/dist alone', (d) => mkdirSync(join(d, 'name-graphics', 'dist'), { recursive: true }), 1],
    ['re-schools/dist alone', (d) => mkdirSync(join(d, 're-schools', 'dist'), { recursive: true }), 1],
    ['an untracked file', (d) => writeFileSync(join(d, 'stray.txt'), ''), 1],
  ]
  for (const [what, make, want] of cases) {
    const dir = mkdtempSync(join(tmpdir(), 'uvt8-clean-'))
    try {
      assert.equal(spawnSync('git', ['init', '-q'], { cwd: dir, env: ENV }).status, 0)
      make(dir)
      const r = spawnSync('bash', ['-e', '-c', steps[clean].run], { cwd: dir, env: ENV, encoding: 'utf8' })
      assert.equal(r.status === 0 ? 0 : 1, want, `${what}: the clean check exited ${r.status}`)
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  }
})

/**
 * The site's folders, each with the command that builds it, the folder it runs
 * in and the output gathered from (UVT-10): the Finisher's two editions come
 * from one tool's folder by two commands, the staff's first.
 */
const SITE = {
  finisher: { run: 'npm run build', dir: 'finisher', out: 'finisher/dist' },
  'finisher-student': { run: 'npm run build:student', dir: 'finisher', out: 'finisher/dist-student' },
  'name-graphics': { run: 'npm run build', dir: 'name-graphics', out: 'name-graphics/dist' },
  // Not linked from the lobby (wish UVT-12.17): built with the repository's placeholder media (UVT-12).
  're-schools': { run: 'npm run build', dir: 're-schools', out: 're-schools/dist' },
}
const BASE = (folder) => `/\${{ github.event.repository.name }}/${folder}/`
const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const buildOf = (folder) => steps.findIndex((s) => s.run === SITE[folder].run && s.dir === SITE[folder].dir)
const gather = steps.findIndex((s) => /^mkdir _site$/m.test(s.run))
const titles = steps.findIndex((s) => /check-site-title\.mjs/.test(s.run))
const media = steps.findIndex((s) => /re-schools\/scripts\/media\.mjs check _site\/re-schools/.test(s.run))
const configure = steps.findIndex((s) => s.uses.startsWith('actions/configure-pages@'))
const upload = steps.findIndex((s) => s.uses.startsWith('actions/upload-pages-artifact@'))
/** A block's commands: its lines, comments and blank lines left out. */
const commands = (run) => run.split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#'))

test("each folder of the site is checked clean, built once by its own command at its own base path, gathered and its page checked; every lobby link is one of them", () => {
  // The links of the page the gather builds, the staff lobby for the preview (UVT-11), as rendered.
  const lobby = renderLobby({ edition: 'staff', home: 'preview' })
  const targets = [...lobby.matchAll(/href="([^"]*)"/g)].map((m) => m[1]).filter((h) => !/^([a-z]+:|\/\/|#)/.test(h))
  assert.ok(targets.length >= 2, `${targets.length} link(s) within the site`)
  for (const t of targets) {
    const folder = t.match(/^([a-z-]+)\/$/)?.[1]
    assert.ok(folder, `the link "${t}" is not a folder of the site`)
    assert.ok(Object.hasOwn(SITE, folder), `the link "${t}" leads to a folder this test does not know how CI builds`)
  }
  assert.ok(gather !== -1, 'no step gathers the site')
  for (const [folder, source] of Object.entries(SITE)) {
    assert.match(steps[clean].run, new RegExp(`^test ! -e ${escape(source.out)}$`, 'm'), `the clean check never checks ${source.out} absent`)
    assert.match(steps[gather].run, new RegExp(`^cp -R ${escape(source.out)} _site/${folder}$`, 'm'), `the site never gathers ${folder}/ from ${source.out}`)
    assert.match(steps[gather].run, new RegExp(`^test -s _site/${folder}/index\\.html$`, 'm'), `the site's ${folder}/index.html is never checked`)
    const builds = steps.filter((s) => s.run === source.run && s.dir === source.dir)
    assert.equal(builds.length, 1, `${folder}/ is built by "${source.run}" in ${source.dir} ${builds.length} times`)
    const build = buildOf(folder)
    assert.ok(build < gather, `${folder}/ is not built before the site is gathered`)
    assert.deepEqual(steps[build].guards, [], `the build of ${folder}/ can be skipped or fail quietly`)
    assert.equal(steps[build].env.BASE_PATH, BASE(folder), `${folder}/ is built for another folder's base path`)
  }
  assert.ok(buildOf('finisher') < buildOf('finisher-student'), "the student edition is built after the staff's")
})

test("between the clean check and the gather, CI runs the site's builds and nothing else; the gather runs only its own commands", () => {
  const between = steps.slice(clean + 1, gather)
  const want = Object.values(SITE).map((s) => `${s.dir}: ${s.run}`).sort()
  assert.deepEqual(between.map((s) => `${s.dir}: ${s.run}`).sort(), want, "a step other than the site's builds runs between the clean check and the gather")
  const lines = ['mkdir _site', 'node scripts/build-lobby.mjs _site --edition staff --home preview', ...Object.entries(SITE).flatMap(([folder, s]) => [`cp -R ${s.out} _site/${folder}`, `test -s _site/${folder}/index.html`])]
  assert.deepEqual(commands(steps[gather].run).sort(), lines.sort(), 'the gather runs a command of its own beyond the copies and checks')
  assert.equal(commands(steps[titles].run).length, Object.keys(TITLES).length, 'the title check runs a command beyond one per edition')
})

test("the site is gathered, its titles and RE in Schools' media checked and it is uploaded, each unconditionally, in that order, the upload taking the checked folder", () => {
  const at = `the gather at ${gather}, the title check at ${titles}, the media check at ${media}, the Pages configuration at ${configure}, the upload at ${upload}`
  assert.ok(gather !== -1 && titles !== -1 && media !== -1 && configure !== -1 && upload !== -1, at)
  assert.ok(gather < titles && titles < media && media < configure && configure < upload, at)
  // Nothing runs between the gather, the checks and the upload, so no step can change a gathered or checked page.
  assert.equal(titles, gather + 1, at)
  assert.equal(media, titles + 1, at)
  assert.equal(configure, media + 1, at)
  assert.equal(upload, configure + 1, at)
  assert.deepEqual(commands(steps[media].run), ['node re-schools/scripts/media.mjs check _site/re-schools re-schools/dist'], 'the media check runs a command beyond its one')
  // Nothing in its environment, nor anywhere in the workflow, can have bash run a file of its own before the check.
  assert.deepEqual(steps[media].env, {}, 'the media check is given an environment of its own')
  assert.doesNotMatch(WORKFLOW, /BASH_ENV|\bENV\b *[:=]/, 'the workflow sets a file for bash to run first')
  for (const at of [gather, titles, media, configure, upload]) {
    assert.deepEqual(steps[at].guards, [], `step ${at} can be skipped or fail quietly`)
    assert.equal(steps[at].dir, '.', `step ${at} runs away from the root of the checkout`)
  }
  assert.equal(steps[upload].with.path, '_site')
})

test("the step reader reads a step's env and with blocks, a comment or blank line among their entries, and a base path for another folder is told apart", () => {
  const fixture = ['jobs:', '  build:', '    steps:', '      - run: npm run build:student', '        working-directory: finisher', '        env:', '          # the student folder', '          BASE_PATH: /x/finisher/', '', '          OTHER: 1', '      - uses: actions/upload-pages-artifact@abc # v5', '        with:', '          # the site', '          path: site', '', '      # the next step', '      - run: npm run build', ''].join('\n')
  const [student, up, staff] = buildSteps(fixture)
  assert.deepEqual(student.env, { BASE_PATH: '/x/finisher/', OTHER: '1' })
  assert.deepEqual(up.with, { path: 'site' })
  assert.equal(up.uses, 'actions/upload-pages-artifact@abc # v5')
  assert.deepEqual(staff.env, {})
  for (const inline of ['        env: { BASH_ENV: /tmp/x }', '        with: {path: site}']) {
    assert.throws(() => buildSteps(['jobs:', '  build:', '    steps:', '      - run: npm run build', inline, ''].join('\n')), /not in this reader's layout/, inline)
  }
  assert.notEqual(student.env.BASE_PATH, BASE('finisher-student'))
})

test('the step reader reads no value written beyond this layout: a continued plain value, a folded block, a block where a single line belongs', () => {
  const fixture = [
    'jobs:', '  build:', '    steps:',
    '      - run: npm run build:student', '          && BASE_PATH=/ npm run build:student', '        working-directory: finisher',
    '      - run: npm run', '', '          build:student',
    '      - run: >', '          node a.mjs one', '          node a.mjs two',
    '        env:', '          BASE_PATH: |', '            /x/finisher-student/', '          OTHER: /x/', '            more',
    '      - uses: actions/upload-pages-artifact@abc', '        with:', '          path: _site', '            /more',
    '      - name: Build', '          again', '        run: npm run build', '',
  ].join('\n')
  const [continued, blank, folded, up, named] = buildSteps(fixture)
  assert.equal(continued.run, UNREAD)
  assert.equal(continued.dir, 'finisher')
  assert.equal(blank.run, UNREAD)
  assert.equal(folded.run, UNREAD)
  assert.deepEqual(folded.env, { BASE_PATH: UNREAD, OTHER: UNREAD })
  assert.deepEqual(up.with, { path: UNREAD })
  assert.equal(named.name, UNREAD)
  assert.equal(named.run, 'npm run build')
  const nbsp = '\u00a0'
  const odd = [
    'jobs:', '  build:', '    steps:',
    '      - run: |', '         #node a.mjs', '         #node b.mjs',
    `      - run: npm run build:student${nbsp}`, '        env:', `          BASE_PATH: ${nbsp}/x/finisher-student/`, '          OTHER: /x/', `           ${nbsp}more`,
    '      - run: |', `          npm run build:student${nbsp}`,
    '',
  ].join('\n')
  const [nine, spaced, trailing] = buildSteps(odd)
  assert.equal(nine.run, UNREAD, 'a literal block indented nine spaces')
  assert.equal(buildSteps(['jobs:', '  build:', '    steps:', '      - run: |', '           npm run build:student', ''].join('\n'))[0].run, UNREAD, 'a literal block indented eleven spaces')
  assert.throws(() => buildSteps(['jobs:', '  build:', '    steps:', '      - run: npm run build', '        if: false\r', ''].join('\n')), /carriage return/)
  assert.throws(() => buildSteps(['jobs:', '  build:', '    steps:', '      - run: npm run build', '        if : false', ''].join('\n')), /not in this reader's layout/)
  assert.throws(() => buildSteps(['jobs:', '  build:', '    steps:', '      - run: npm run build', '       stray', ''].join('\n')), /not in this reader's layout/)
  assert.equal(spaced.run, UNREAD, 'a no-break space in a command')
  assert.deepEqual(spaced.env, { BASE_PATH: UNREAD, OTHER: UNREAD }, 'a no-break space before a value, or starting its continuation')
  assert.equal(trailing.run, UNREAD, 'a no-break space at the end of a block command')
})

test('the step reader keeps a run block whole through a blank line holding a few spaces, so a second command in it is seen', () => {
  const fixture = ['jobs:', '  build:', '    steps:', '      - run: |', '          npm run build:student', '  ', '          BASE_PATH=/ npm run build:student', '        working-directory: finisher', '      - run: npm run build', ''].join('\n')
  const [student, staff] = buildSteps(fixture)
  assert.equal(student.run, 'npm run build:student\n\nBASE_PATH=/ npm run build:student')
  assert.equal(student.dir, 'finisher')
  assert.equal(staff.run, 'npm run build')
})

/** Each edition's folder of the site and the title its build writes (VH-129's names). */
const TITLES = { finisher: 'UoN Staff Video Finisher', 'finisher-student': 'UoN Student Video Finisher' }
const page = (title, body = '') => `<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><title>${title}</title></head><body><h1>${title}</h1>${body}</body></html>\n`
/** The title check's own script, copied into a fixture so the step runs there as on CI. */
const TITLE_SCRIPT = readFileSync(new URL('./check-site-title.mjs', import.meta.url), 'utf8')
const withScripts = (dir) => {
  mkdirSync(join(dir, 'scripts'), { recursive: true })
  writeFileSync(join(dir, 'scripts', 'check-site-title.mjs'), TITLE_SCRIPT)
}

test("the title check names each of the Finisher's editions in its own folder", () => {
  for (const [folder, title] of Object.entries(TITLES)) {
    const line = `node scripts/check-site-title.mjs _site/${folder}/index.html '${title}'`
    assert.ok(steps[titles].run.split('\n').includes(line), `${folder}/'s title is never checked`)
  }
})

test('the title check, run as CI runs it (bash -e), passes each edition in its folder and fails each page missing or wrongly titled, alone', () => {
  const staff = TITLES.finisher
  const student = TITLES['finisher-student']
  /** @type {[string, Record<string, string | null>, number][]} */
  const cases = [
    ['each edition in its folder', { finisher: page(staff), 'finisher-student': page(student) }, 0],
    ['the staff page wrongly titled alone', { finisher: page(student), 'finisher-student': page(student) }, 1],
    ['the student page wrongly titled alone', { finisher: page(staff), 'finisher-student': page(staff) }, 1],
    ['the two swapped', { finisher: page(student), 'finisher-student': page(staff) }, 1],
    ['the staff page missing alone', { finisher: null, 'finisher-student': page(student) }, 1],
    ['the student page missing alone', { finisher: page(staff), 'finisher-student': null }, 1],
    ['the staff page titled otherwise, its title in the body', { finisher: page('Other', `<template><title>${staff}</title></template>`), 'finisher-student': page(student) }, 1],
    ['the student page titled otherwise, its title in the body', { finisher: page(staff), 'finisher-student': page('Other', `<template><title>${student}</title></template>`) }, 1],
    ['the student page titled otherwise, its title in a comment in the head before', { finisher: page(staff), 'finisher-student': `<html><head><!-- <title>${student}</title> --><title>Other</title></head><body></body></html>` }, 1],
    ['the student page titled otherwise, its title in a quoted attribute in the head', { finisher: page(staff), 'finisher-student': `<html><head><meta content="<title>${student}</title>"><title>Other</title></head><body></body></html>` }, 1],
    ['the student page with an empty head, its title in a body template', { finisher: page(staff), 'finisher-student': `<html><head></head><body><template><title>${student}</title></template></body></html>` }, 1],
  ]
  for (const [what, pages, want] of cases) {
    const dir = mkdtempSync(join(tmpdir(), 'uvt10-titles-'))
    try {
      withScripts(dir)
      for (const [folder, html] of Object.entries(pages)) {
        mkdirSync(join(dir, '_site', folder), { recursive: true })
        if (html !== null) writeFileSync(join(dir, '_site', folder, 'index.html'), html)
      }
      const r = spawnSync('bash', ['-e', '-c', steps[titles].run], { cwd: dir, env: ENV, encoding: 'utf8' })
      assert.equal(r.status === 0 ? 0 : 1, want, `${what}: the title check exited ${r.status}`)
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  }
})

test("the gather and the title check, run as CI runs them on distinct builds, put each build's page in its own folder of the site; the gather stops on each build gone, without its page or with an empty one", () => {
  const lobbyStub = "import { mkdirSync, writeFileSync } from 'node:fs'\nmkdirSync(process.argv[2], { recursive: true })\nwriteFileSync(process.argv[2] + '/index.html', 'lobby')\n"
  const builds = { 'finisher/dist': page(TITLES.finisher), 'finisher/dist-student': page(TITLES['finisher-student']), 'name-graphics/dist': page('Video Name Graphics'), 're-schools/dist': page('RE in Schools Video Tool') }
  /** @type {[string, string | null, number][]} */
  /** @type {[string, string | null, number, 'gone' | 'no-index' | 'empty' | null][]} */
  const cases = [['every build present', null, 0, null]]
  for (const out of Object.keys(builds)) for (const how of /** @type {const} */ (['gone', 'no-index', 'empty'])) cases.push([`${out} ${how}`, out, 1, how])
  for (const [what, missing, want, how] of cases) {
    const dir = mkdtempSync(join(tmpdir(), 'uvt10-gather-'))
    try {
      withScripts(dir)
      writeFileSync(join(dir, 'scripts', 'build-lobby.mjs'), lobbyStub)
      for (const [out, html] of Object.entries(builds)) {
        if (out === missing && how === 'gone') continue
        mkdirSync(join(dir, out), { recursive: true })
        if (out === missing && how === 'no-index') writeFileSync(join(dir, out, 'other.html'), html)
        else writeFileSync(join(dir, out, 'index.html'), out === missing ? '' : html)
      }
      // The gather alone first, as CI runs each step in its own shell, then the title check.
      const r = spawnSync('bash', ['-e', '-c', steps[gather].run], { cwd: dir, env: ENV, encoding: 'utf8' })
      assert.equal(r.status === 0 ? 0 : 1, want, `${what}: the gather exited ${r.status}: ${r.stderr}`)
      if (want === 0) {
        const t = spawnSync('bash', ['-e', '-c', steps[titles].run], { cwd: dir, env: ENV, encoding: 'utf8' })
        assert.equal(t.status, 0, `the title check exited ${t.status}: ${t.stderr}`)
        assert.equal(readFileSync(join(dir, '_site', 'index.html'), 'utf8'), 'lobby')
        for (const [folder, source] of Object.entries(SITE)) assert.equal(readFileSync(join(dir, '_site', folder, 'index.html'), 'utf8'), builds[source.out], `_site/${folder}/ holds ${source.out}`)
      }
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  }
})

/** A picture's first bytes, as a file renamed would carry them: not text. */
const PICTURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0xff, 0xfe])

test("RE in Schools' media check, run as CI runs it (bash -e), passes the files Vite wrote and the placeholders alone and stops on anything else in the folder", () => {
  const tool = fileURLToPath(new URL('../re-schools/', import.meta.url))
  const mark = (kind) => `<!doctype html><html><head><meta name="re-schools-media" content="${kind}"><title>RE in Schools Video Tool</title></head><body></body></html>`
  const page = (head) => `<!doctype html><html><head>${head}<title>RE in Schools Video Tool</title></head><body></body></html>`
  // Each change is made by the build, so its record vouches for it, or after it, as a file put in the gathered folder.
  /** @type {[string, (site: string) => void, number, 'build' | 'after'][]} */
  const cases = [
    ['the placeholders alone', () => {}, 0, 'build'],
    ["the page's one mark with other quoting and order", (site) => writeFileSync(join(site, 'index.html'), page("<META content='placeholder' NAME=re-schools-media>")), 0, 'build'],
    ['a file under media/ the manifest does not pin', (site) => writeFileSync(join(site, 'media', 'logos', 'other.png'), 'x'), 1, 'after'],
    ['a pinned file changed', (site) => writeFileSync(join(site, 'media', 'logos', 'project.png'), 'x'), 1, 'after'],
    ['a pinned file gone', (site) => rmSync(join(site, 'media', 'music', 'sting-opening.wav')), 1, 'after'],
    ['a script in assets/ Vite did not write', (site) => writeFileSync(join(site, 'assets', 'extra-abc.js'), 'export const x = 1'), 1, 'after'],
    ['a stylesheet in assets/ Vite did not write', (site) => writeFileSync(join(site, 'assets', 'extra-abc.css'), 'a{}'), 1, 'after'],
    ['a script Vite wrote, changed after', (site) => writeFileSync(join(site, 'assets', 'app.js'), 'console.log(2)'), 1, 'after'],
    ['a script Vite wrote, gone after', (site) => rmSync(join(site, 'assets', 'app.js')), 1, 'after'],
    ['no record of what Vite wrote', (site) => rmSync(join(site, '..', '..', 're-schools', 'dist.build-record.json')), 1, 'after'],
    ['a picture beside the page', (site) => writeFileSync(join(site, 'logo.png'), 'x'), 1, 'build'],
    ['a picture inline in a script', (site) => writeFileSync(join(site, 'assets', 'app.js'), 'const a = "data:image/png;base64,AAAA"'), 1, 'build'],
    ['a picture renamed as a script in assets/', (site) => writeFileSync(join(site, 'assets', 'logo.js'), PICTURE), 1, 'build'],
    ['a picture renamed as a page beside it', (site) => writeFileSync(join(site, 'other.html'), PICTURE), 1, 'build'],
    ['a script outside assets/', (site) => writeFileSync(join(site, 'stray.js'), 'console.log(1)'), 1, 'build'],
    ['a page built for the project media', (site) => writeFileSync(join(site, 'index.html'), mark('project')), 1, 'build'],
    ['a page with no mark', (site) => writeFileSync(join(site, 'index.html'), '<!doctype html><title>x</title>'), 1, 'build'],
    ['a page whose mark is in a comment', (site) => writeFileSync(join(site, 'index.html'), mark('placeholder').replace('<meta', '<!-- <meta').replace('">', '"> -->')), 1, 'build'],
    ['a page with two marks', (site) => writeFileSync(join(site, 'index.html'), mark('placeholder').replace('<title>', '<meta name="re-schools-media" content="project"><title>')), 1, 'build'],
    ['a page with a second mark quoted and ordered otherwise', (site) => writeFileSync(join(site, 'index.html'), mark('placeholder').replace('<title>', "<meta content='project' name='re-schools-media'><title>")), 1, 'build'],
    ['a page whose only mark is text in a head script', (site) => writeFileSync(join(site, 'index.html'), page('<script>const m = \'<meta name="re-schools-media" content="placeholder">\'</script>')), 1, 'build'],
    ["a page whose only mark is text in another meta's attribute", (site) => writeFileSync(join(site, 'index.html'), page('<meta name="description" content=\'<meta name="re-schools-media" content="placeholder">\'>')), 1, 'build'],
    ["a page whose only mark is text in its title", (site) => writeFileSync(join(site, 'index.html'), '<!doctype html><html><head><title><meta name="re-schools-media" content="placeholder"></title></head><body></body></html>'), 1, 'build'],
    ["a page whose only mark is text in a link's attribute", (site) => writeFileSync(join(site, 'index.html'), page('<link rel="icon" href=\'<meta name="re-schools-media" content="placeholder">\'>')), 1, 'build'],
    ['a page whose only mark is in its body', (site) => writeFileSync(join(site, 'index.html'), '<!doctype html><html><head><title>x</title></head><body><meta name="re-schools-media" content="placeholder"></body></html>'), 1, 'build'],
    ['a page whose head is ended by a body element before its mark', (site) => writeFileSync(join(site, 'index.html'), '<!doctype html><html><head><title>x</title><p>hi</p><meta name="re-schools-media" content="placeholder"></head>'), 1, 'build'],
    ['a page whose head is ended by a non-breaking space before its mark', (site) => writeFileSync(join(site, 'index.html'), page('\u00a0<meta name="re-schools-media" content="placeholder">')), 1, 'build'],
    ['a page whose only mark is in an element whose name begins title-', (site) => writeFileSync(join(site, 'index.html'), page('<title-x><meta name="re-schools-media" content="placeholder"></title-x>')), 1, 'build'],
    ["a page whose only mark's name sits inside another attribute's name", (site) => writeFileSync(join(site, 'index.html'), page('<meta !name="re-schools-media" content="placeholder">')), 1, 'build'],
    ['a page with a second mark named by a character reference', (site) => writeFileSync(join(site, 'index.html'), page('<meta name="re-schools-media" content="placeholder"><meta name="re-schools&#45;media" content="project">')), 1, 'build'],
    ['a page whose only mark is in a nested template', (site) => writeFileSync(join(site, 'index.html'), page('<template><template></template><meta name="re-schools-media" content="placeholder"></template>')), 1, 'build'],
    ['a page whose head is never closed', (site) => writeFileSync(join(site, 'index.html'), '<!doctype html><html><head><meta name="re-schools-media" content="placeholder"><title>x</title>'), 1, 'build'],
    ['a page with a second mark between the end of its head and its body', (site) => writeFileSync(join(site, 'index.html'), mark('placeholder').replace('</head>', '</head><meta name="re-schools-media" content="project">')), 1, 'build'],
    ['a page with a doctype inside its head', (site) => writeFileSync(join(site, 'index.html'), mark('placeholder').replace('<title>', '<!doctype html><title>')), 1, 'build'],
    ['no page', (site) => rmSync(join(site, 'index.html')), 1, 'build'],
  ]
  for (const [what, change, want, when] of cases) {
    const dir = mkdtempSync(join(tmpdir(), 'uvt12-media-'))
    try {
      const site = join(dir, '_site', 're-schools')
      cpSync(join(tool, 'public'), site, { recursive: true })
      mkdirSync(join(site, 'assets'))
      writeFileSync(join(site, 'assets', 'app.js'), 'console.log("placeholder pictures and music")')
      writeFileSync(join(site, 'index.html'), mark('placeholder'))
      if (when === 'build') change(site)
      // The tool's own scripts, from a checkout laid out as CI's: re-schools/ beside the gathered site, its build's record
      // beside re-schools/dist, naming each file the build wrote but the media, as Vite's would.
      mkdirSync(join(dir, 're-schools'))
      symlinkSync(join(tool, 'scripts'), join(dir, 're-schools', 'scripts'))
      const files = Object.fromEntries(
        filesUnder(site)
          .filter((path) => !path.startsWith('media/'))
          .map((path) => [path, createHash('sha256').update(readFileSync(join(site, ...path.split('/')))).digest('hex')]),
      )
      writeFileSync(join(dir, 're-schools', 'dist.build-record.json'), JSON.stringify({ files }))
      if (when === 'after') change(site)
      const r = spawnSync('bash', ['-e', '-c', steps[media].run], { cwd: dir, env: ENV, encoding: 'utf8' })
      assert.equal(r.status === 0 ? 0 : 1, want, `${what}: the media check exited ${r.status}: ${r.stderr}`)
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  }
})

/** Every file under a folder, by its path from there with `/` between its parts. */
function filesUnder(folder, prefix = '') {
  return readdirSync(folder, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? filesUnder(join(folder, entry.name), `${prefix}${entry.name}/`) : [`${prefix}${entry.name}`],
  )
}

test("RE in Schools' media libraries do nothing on an import, whatever the caller's arguments, even their own path; its command script runs when reached through a link", () => {
  const tool = fileURLToPath(new URL('../re-schools/', import.meta.url))
  const dir = mkdtempSync(join(tmpdir(), 'uvt12-entry-'))
  try {
    for (const script of ['private-media.mjs', 'media-placeholders.mjs']) {
      const own = join(tool, 'scripts', script)
      for (const args of [[own, 'place', join(dir, 'out')], [own, join(dir, 'out')], [own, 'check', join(dir, 'out'), join(dir, 'out')], ['-']]) {
        const url = new URL(`../re-schools/scripts/${script}`, import.meta.url).href
        // With -e, the first argument after the code is the one process.argv[1] carries: here, the script's own path.
        const r = spawnSync(process.execPath, ['--input-type=module', '-e', `await import(${JSON.stringify(url)})`, ...args], { cwd: dir, env: ENV, encoding: 'utf8' })
        const said = `importing ${script} with ${args.join(' ')}`
        assert.equal(r.status, 0, `${said} exited ${r.status}: ${r.stderr}`)
        assert.equal(`${r.stdout}${r.stderr}`, '', `${said} printed`)
        assert.deepEqual(readdirSync(dir), [], `${said} wrote a file`)
      }
    }
    // Reached through a link, as from a symlinked checkout: it runs, and says so.
    symlinkSync(tool, join(dir, 're-schools'))
    const r = spawnSync(process.execPath, [join(dir, 're-schools', 'scripts', 'media.mjs'), 'check', join(dir, 'nothing'), join(dir, 'nothing')], { cwd: dir, env: ENV, encoding: 'utf8' })
    assert.equal(r.status, 1, `the check through a link exited ${r.status}`)
    assert.match(r.stderr, /is not for a public host/)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
