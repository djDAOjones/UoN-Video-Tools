// The gate on GitHub's machines is the deploy's gate (UVT-24): apart from its
// comments, .github/workflows/gate-branch.yml must equal, character for
// character, what `wanted` writes here from the deploy's own steps, the only
// text of its own being its trigger, its permissions, its checkout, its time
// limits and the last job. So a command in one workflow and not the other, a
// setup step or a pinned action changed in one alone, a condition, a permission
// or a step allowed to fail each fails here, with no YAML read. The deploy's
// gate is held to the root's `npm run check` by deploy-workflow.test.mjs, which
// both workflows run, and which also refuses the forms of YAML that this file's
// plain cutting at a step's dash would pass over. What stands around the
// deploy's gate, its jobs, keys and checkout and the site's steps after it, is
// pinned here, so a check put there is seen too and its place decided.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { GATE, PARTS, WORKFLOW } from './gate-status.mjs'

const DEPLOY = readFileSync(new URL('../.github/workflows/deploy-pages.yml', import.meta.url), 'utf8')
const BRANCH = readFileSync(new URL(`../${WORKFLOW}`, import.meta.url), 'utf8')

/** A workflow's text without its comment lines and blank lines, each inert in YAML and in bash. */
const bare = (/** @type {string} */ text) => text.split('\n').filter((l) => !/^ *(#.*)?$/.test(l)).join('\n')

/** The start of the file, above its jobs. */
const HEAD = `name: Gate a branch
on:
  push:
    branches: ['gate/**']
  workflow_dispatch:
permissions:
  contents: read
concurrency:
  group: gate-\${{ github.ref }}
  cancel-in-progress: true
jobs:`

/** What the checkout is given in place of the deploy's two commits: the whole history, and no token kept. */
const CHECKOUT = `        with:
          fetch-depth: 0
          persist-credentials: false`

/** The deploy's text from its permissions to its checkout: nothing before the gate but this. */
const DEPLOY_START = `permissions:
  contents: read
concurrency:
  group: pages
  cancel-in-progress: false
jobs:
  build:
    runs-on: ubuntu-24.04
    steps:
`

/** The first lines of the deploy's steps after its gate, the site's own, which the branch gate leaves out: deploy-workflow.test.mjs holds what each does. */
const SITE_STEPS = [
  'name: Build the Finisher into finisher/',
  "name: Build the Finisher's student edition into finisher-student/",
  'name: Build Video Name Graphics into name-graphics/',
  'name: Build the RE in Schools Video Tool into re-schools/',
  'name: Gather the site',
  "name: Check each Finisher edition's title",
  'name: Check the RE in Schools folder holds the placeholders alone',
  'uses: actions/configure-pages',
  'uses: actions/upload-pages-artifact',
]

/** The deploy job, which publishes what the build job checked and does nothing else; its one action's pin is left to it. */
const PUBLISH = `    needs: build
    runs-on: ubuntu-latest
    permissions:
      pages: write
      id-token: write
    environment:
      name: github-pages
      url: \${{ steps.deployment.outputs.page_url }}
    steps:
      - id: deployment
        uses: actions/deploy-pages@`

/** The keys at an indentation, in order. */
const keysAt = (/** @type {string} */ text, /** @type {number} */ indent) => [...text.matchAll(new RegExp(`^ {${indent}}([^ :-][^:]*):`, 'gm'))].map((m) => m[1])

/**
 * The deploy's gate, cut from its build job by where each step starts.
 *
 * @param {string} deploy the deploy workflow
 * @returns {{ checkout: string, setup: string[], parity: string, gates: Map<string, string>, clean: string }} its
 *   checkout's first line, the steps that make the runner ready, the parity check, each part's step by the part's
 *   name, and the clean check that ends the gate
 */
function deployGate(deploy) {
  const text = bare(deploy)
  assert.deepEqual(keysAt(text, 0), ['name', 'on', 'permissions', 'concurrency', 'jobs'], "the deploy's own keys")
  assert.ok(text.includes(`\n${DEPLOY_START}      - uses: actions/checkout@`), 'the deploy has something of its own before its checkout')
  const jobs = text.split('\njobs:\n')[1]
  assert.deepEqual(keysAt(jobs, 2), ['build', 'deploy'], "the deploy's jobs")
  const [job, publish] = jobs.split('\n  deploy:\n')
  assert.deepEqual(keysAt(job, 4), ['runs-on', 'steps'], "the build job's keys")
  assert.equal(publish.replace(/@[0-9a-f]{40} # \S+$/, '@'), PUBLISH, 'the deploy job')
  const steps = job.split(/^(?= {6}- )/m).slice(1).map((s) => s.trimEnd())
  const parity = steps.findIndex((s) => s.endsWith('\n        run: node --test scripts/deploy-workflow.test.mjs'))
  const clean = steps.findIndex((s) => s.startsWith('      - name: Check the gate left the checkout as it found it\n'))
  assert.ok(steps[0].startsWith('      - uses: actions/checkout@') && parity > 0 && clean > parity, `the deploy's gate is not where it was: the parity check at ${parity}, the clean check at ${clean}`)
  assert.match(steps[0], /^ {6}- uses: \S+ # \S+\n {8}with:\n {10}fetch-depth: 2$/, "the deploy's checkout")
  assert.deepEqual(steps.slice(clean + 1).map((s) => s.split('\n')[0].replace(/^ {6}- /, '').replace(/@.*/, '')), SITE_STEPS, "the deploy's steps after its gate")
  /** @type {Map<string, string>} */
  const gates = new Map()
  for (const step of steps.slice(parity + 1, clean)) {
    const part = step.match(/^ {8}working-directory: (\S+)$/m)?.[1] ?? 'root'
    assert.ok(!gates.has(part), `the deploy's gate has two steps in ${part}`)
    gates.set(part, step)
  }
  return { checkout: steps[0].split('\n')[0], setup: steps.slice(1, parity), parity: steps[parity], gates, clean: steps[clean] }
}

/** The branch gate the deploy's gate asks for, comments and blank lines left out. */
function wanted(/** @type {string} */ deploy) {
  const { checkout, setup, parity, gates, clean } = deployGate(deploy)
  const jobs = [...gates].map(([part, step]) => [
    `  ${part}:\n    runs-on: ubuntu-24.04\n    timeout-minutes: 20\n    steps:`,
    `${checkout}\n${CHECKOUT}`,
    ...setup,
    ...(part === 'root' ? [parity, '      - run: node --test scripts/gate-branch.test.mjs'] : []),
    step,
    clean,
  ].join('\n'))
  const last = [
    `  ${GATE}:\n    needs: [${[...gates.keys()].join(', ')}]\n    if: \${{ always() }}\n    runs-on: ubuntu-24.04\n    timeout-minutes: 5\n    steps:`,
    '      - name: Check every part passed\n        run: |',
    ...[...gates.keys()].map((part) => `          test "\${{ needs.${part}.result }}" = success`),
  ].join('\n')
  return [HEAD, ...jobs, last].join('\n')
}

test("the branch gate is the deploy's gate, cut into parts: the same steps, none missing, none added, none conditional", () => {
  assert.equal(bare(BRANCH), wanted(DEPLOY))
})

test('no character that YAML may read as a line break or a tab hides in a comment', () => {
  // eslint-disable-next-line no-control-regex -- the control characters are what is looked for
  assert.doesNotMatch(BRANCH, /[\x00-\x09\x0b-\x1f\x7f-\x9f\u2028\u2029\ufeff]/)
})

test('gate-status reads the parts the workflow has', () => {
  assert.deepEqual([...deployGate(DEPLOY).gates.keys()], PARTS)
})

test("a change to the deploy's gate alone is caught, whichever step it is in", () => {
  /** @type {[string, string, string][]} */
  const changes = [
    ['a command added', '      - run: npm run check:root\n', '      - run: npm run lint:extra\n        working-directory: lobby\n\n      - run: npm run check:root\n'],
    ['a command changed', '- run: npm run check:root', '- run: npm run check:all'],
    ['a base path changed', '}}/re-schools/', '}}/re-school/'],
    ['the install changed', 'npm ci --ignore-scripts\n', 'npm ci\n'],
    ['the Node release changed', 'node-version: 24', 'node-version: 26'],
    ['a pinned action moved', 'actions/checkout@3d3c42e5', 'actions/checkout@4d3c42e5'],
    ['a job added before the build', '  build:\n', '  licence:\n    runs-on: ubuntu-24.04\n    steps:\n      - run: test -s LICENSE\n\n  build:\n    needs: licence\n'],
    ['a job needed by the build', '  build:\n', '  build:\n    needs: licence\n'],
    ['a variable for the whole job', '    steps:\n      - uses: actions/checkout@', '    env:\n      CI_LEVEL: 2\n    steps:\n      - uses: actions/checkout@'],
    ['a variable for the whole workflow', '\njobs:\n', '\nenv:\n  CI_LEVEL: 2\n\njobs:\n'],
    ['the checkout given more', '          fetch-depth: 2\n', '          fetch-depth: 2\n          submodules: true\n'],
    ['a check put after the gate', '      - name: Gather the site\n', '      - run: test -s LICENSE\n\n      - name: Gather the site\n'],
    ['a check put at the end', '\n  deploy:\n', '\n      - run: test -s LICENSE\n\n  deploy:\n'],
    ['a check put in the deploy job', '      - id: deployment\n', '      - run: test -s LICENSE\n      - id: deployment\n'],
    ['a check put in the deploy job as an action', '      - id: deployment\n', '      - uses: docker://alpine:3.20\n        with:\n          args: test -s LICENSE\n      - id: deployment\n'],
    ['the clean check changed', 'test ! -e re-schools/dist\n', 'test ! -e re-schools/dist\n          test ! -e lobby/dist\n'],
  ]
  for (const [what, from, to] of changes) {
    assert.ok(DEPLOY.includes(from), `${what}: the deploy no longer holds ${JSON.stringify(from)}`)
    assert.throws(() => assert.equal(bare(BRANCH), wanted(DEPLOY.replace(from, () => to))), assert.AssertionError, what)
  }
})

test("a comment or a blank line changed in either changes nothing", () => {
  assert.equal(wanted(DEPLOY.replace('      - run: npm run check:root\n', '      # a note\n\n      - run: npm run check:root\n')), wanted(DEPLOY))
})

test('the last job, run as GitHub runs it (bash -e), passes only when every part passed', () => {
  const script = bare(BRANCH).split('      - name: Check every part passed\n        run: |\n')[1]
  /** The script's exit with each part's result put in, as GitHub does before bash reads it. */
  const exit = (/** @type {Record<string, string>} */ results) => {
    const filled = script.replace(/\$\{\{ needs\.([a-z-]+)\.result \}\}/g, (_, part) => results[part])
    assert.doesNotMatch(filled, /\$\{\{/)
    return spawnSync('bash', ['-e', '-c', filled]).status
  }
  const all = Object.fromEntries(PARTS.map((part) => [part, 'success']))
  assert.equal(exit(all), 0)
  for (const part of PARTS) for (const result of ['failure', 'cancelled', 'skipped', '']) assert.equal(exit({ ...all, [part]: result }), 1, `${part} ${result}`)
})
