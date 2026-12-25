/**
 * The VoiceOver journeys of the attended extended run (VNG-15), in
 * `tests/a11y/project.mjs` under `extended`, which the gate's `npm run a11y`
 * never reads. The invariant: the extended command's own reader of those
 * declarations (`extendedDeclarations` in `tools/a11y-extended.mjs`, the check
 * `npm run a11y:extended` makes before its doctor can start VoiceOver) accepts
 * them, each row claimed in WebKit and Chromium on a state the gate runs,
 * claiming only rows the coverage file holds applicable; and the report's own
 * matcher (`unheard` and `holds` in `tools/a11y-report.mjs`) passes the skip
 * journey only when the press itself spoke the content's heading, never the
 * page's title or the link again. Nothing here starts VoiceOver: that is the
 * owner's attended run.
 */

import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

import ts from 'typescript'
import { describe, expect, it } from 'vitest'

import { NEUTRAL, packIds, readPack } from '../../shared/brand/packs.mjs'
import { DEFAULT_BASE } from '../scripts/check-build.mjs'
import { LANGUAGE_TABLES } from '../src/i18n'
import { enGB } from '../src/i18n/en-GB'

/**
 * Every role a source file writes, read by the TypeScript parser, so no spelling escapes it (Codex's step-4 rechecks): a
 * JSX `role` attribute, a property named `role` in an object, an assignment to an element's `role`, and
 * `setAttribute('role', …)`; a name or value held in a `const` of the same file is read through it. A value that is not
 * a literal string reads as `<computed>`, and so does any name that cannot be read: a computed key, an element access
 * or a `setAttribute` whose name is not a literal string, since it may be `role`.
 */
function writtenRoles(file: string, text: string): string[] {
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS)
  const found: string[] = []
  // A name is read through its nearest binding where it is used, by the compiler's own checker over this file alone,
  // with no library: a `const` bound to a literal string gives that string; any other binding, an import or a global
  // gives `<computed>` (Codex's step-4 checks).
  const host: ts.CompilerHost = {
    getSourceFile: (name) => (name === file ? source : undefined),
    getDefaultLibFileName: () => 'lib.d.ts',
    writeFile: () => undefined,
    getCurrentDirectory: () => '',
    getCanonicalFileName: (name) => name,
    useCaseSensitiveFileNames: () => true,
    getNewLine: () => '\n',
    fileExists: (name) => name === file,
    readFile: (name) => (name === file ? text : undefined),
  }
  const checker = ts.createProgram([file], { noLib: true, noResolve: true, jsx: ts.JsxEmit.Preserve }, host).getTypeChecker()
  const constant = (node: ts.Identifier): string | undefined => {
    const declaration = checker.getSymbolAtLocation(node)?.valueDeclaration
    if (!declaration || !ts.isVariableDeclaration(declaration) || !(ts.getCombinedNodeFlags(declaration) & ts.NodeFlags.Const)) return undefined
    const init = declaration.initializer
    return init && (ts.isStringLiteral(init) || ts.isNoSubstitutionTemplateLiteral(init)) ? init.text : undefined
  }
  const value = (node: ts.Node | undefined): string => {
    if (node && ts.isJsxExpression(node)) return value(node.expression)
    if (node && (ts.isParenthesizedExpression(node) || ts.isAsExpression(node) || ts.isSatisfiesExpression(node))) return value(node.expression)
    if (node && ts.isIdentifier(node)) return constant(node) ?? '<computed>'
    return node && (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) ? node.text : '<computed>'
  }
  const named = (name: ts.Node) => (ts.isIdentifier(name) || ts.isStringLiteral(name) ? name.text : ts.isComputedPropertyName(name) ? value(name.expression) : '')
  // A name that may be `role`: `role` itself, or one that cannot be read.
  const mayBeRole = (name: string) => name === 'role' || name === '<computed>'
  const visit = (node: ts.Node): void => {
    if (ts.isJsxAttribute(node) && node.name.getText(source) === 'role') found.push(value(node.initializer))
    if (ts.isPropertyAssignment(node) && mayBeRole(named(node.name))) found.push(named(node.name) === 'role' ? value(node.initializer) : '<computed>')
    if (ts.isShorthandPropertyAssignment(node) && node.name.text === 'role') found.push('<computed>')
    if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.EqualsToken) {
      const left = node.left
      if (ts.isPropertyAccessExpression(left) && left.name.text === 'role') found.push(value(node.right))
      if (ts.isElementAccessExpression(left) && mayBeRole(value(left.argumentExpression))) found.push(value(left.argumentExpression) === 'role' ? value(node.right) : '<computed>')
    }
    if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression) && node.expression.name.text === 'setAttribute' && mayBeRole(value(node.arguments[0]))) found.push(value(node.arguments[0]) === 'role' ? value(node.arguments[1]) : '<computed>')
    ts.forEachChild(node, visit)
  }
  visit(source)
  return found
}

/** A VoiceOver journey as the extended tool reads it. */
interface VoJourney {
  name: string
  state: string
  rows: string[]
  engines?: string[]
  steps: Record<string, unknown>[]
  expected: (string | { phrase: string; step: number })[]
}

/** The project's declarations, as far as this test reads them. */
interface Project {
  states: { name: string; path: string; snapshot?: string }[]
  extended?: { voJourneys?: VoJourney[] }
}

/** The coverage file's rows, as far as this test reads them. */
interface Coverage {
  rows: Record<string, { applicability: { state: string } }>
}

/** The catalogue's rows, as far as this test reads them. */
interface Catalogue {
  rows: { id: string; methods?: { extended?: { method: string }[] } }[]
}

/** What the gate's runner reports declared: the states and journeys. */
interface Declared {
  states: string[]
  journeys: string[]
}

/** The pack's tools, imported as `npm run a11y:extended` runs them. */
interface Tools {
  declarations: (project: Project, catalogue: unknown) => Declared
  extendedDeclarations: (
    project: Project,
    catalogue: unknown,
    declared: Declared,
  ) => { voJourneys: string[] }
  loadProject: (root: string) => Promise<Project>
  readJSON: (root: string, path: string) => unknown
  unheard: (expected: VoJourney['expected'], heard: string[], steps: Step[]) => number
  holds: (heard: string, phrase: string) => boolean
}

/** What one step of a speech log made VoiceOver say. */
interface Step {
  step: number
  kind: string
  heard: string[]
}

const root = join(import.meta.dirname, '..')
const ENGINES = ['webkit', 'chromium']
/** The one pair of VoiceOver journeys declared one per engine, as Tab is Option+Tab in WebKit: each name's engine. */
const PAIRED: Record<string, string> = { 'tab-order-vo': 'chromium', 'tab-order-vo-webkit': 'webkit' }

/** The pack's tools, by the path the command runs them from. */
async function tools(): Promise<Tools> {
  const tool = (file: string) =>
    import(pathToFileURL(join(root, 'tools', file)).href) as Promise<Partial<Tools>>
  const [run, extended, report] = await Promise.all([
    tool('a11y-run.mjs'),
    tool('a11y-extended.mjs'),
    tool('a11y-report.mjs'),
  ])
  return { ...run, ...extended, ...report } as Tools
}

/** The project, the catalogue, the coverage file and what the gate declares. */
async function read() {
  const t = await tools()
  const project = await t.loadProject(root)
  const catalogue = t.readJSON(root, 'project/a11y/catalogue.json')
  const coverage = t.readJSON(root, 'project/a11y/coverage.json') as Coverage
  return { t, project, catalogue, coverage, declared: t.declarations(project, catalogue) }
}

describe('the VoiceOver journeys', () => {
  it('are accepted by the extended command and declared in both engines', async () => {
    const { t, project, catalogue, declared } = await read()
    const journeys = project.extended?.voJourneys ?? []
    expect(t.extendedDeclarations(project, catalogue, declared).voJourneys).toEqual([
      'read-page-vo',
      'heading-vo',
      'landmarks-vo',
      'skip-link-name-vo',
      'skip-link-vo',
      'tab-order-vo',
      'tab-order-vo-webkit',
      'language-status-vo',
      'language-names-vo',
      'form-controls-vo',
      'form-problem-vo',
      'preview-vo',
      // One for each pack with a logo (VNG-8).
      ...packIds().filter((id) => readPack(id).logo !== null).map((id) => `${id}-logo-vo`),
      'make-refused-vo',
    ])
    // Every journey declared in both engines, but for the one pair whose key differs by engine, one journey in each:
    // the two the same journey in all but the key, so no row is claimed in one engine alone (Codex's step-4 third check).
    for (const j of journeys) {
      expect(declared.states).toContain(j.state)
      expect(j.engines, j.name).toEqual(PAIRED[j.name] ? [PAIRED[j.name]] : ENGINES)
    }
    const [chromium, webkit] = Object.keys(PAIRED).map((name) => journeys.find((j) => j.name === name))
    expect(webkit?.state).toBe(chromium?.state)
    expect(webkit?.rows).toEqual(chromium?.rows)
    expect(webkit?.expected).toEqual(chromium?.expected)
    expect(webkit?.steps.map((s) => String(s.press).replace('Option+', ''))).toEqual(chromium?.steps.map((s) => String(s.press)))
  })

  it('claim only rows the coverage file holds applicable', async () => {
    const { project, coverage } = await read()
    const claimed = (project.extended?.voJourneys ?? []).flatMap((j) => j.rows)
    expect(claimed.length).toBeGreaterThan(0)
    for (const id of claimed) expect(coverage.rows[id]?.applicability.state, id).toBe('applicable')
  })

  it('are refused by the same reader when a journey claims a row VoiceOver cannot check', async () => {
    const { t, project, catalogue, declared } = await read()
    const [first, ...rest] = project.extended?.voJourneys ?? []
    if (!first) throw new Error('no VoiceOver journey is declared')
    const broken = {
      ...project,
      extended: { voJourneys: [{ ...first, rows: ['1.4.3'] }, ...rest] },
    }
    expect(() => t.extendedDeclarations(broken, catalogue, declared)).toThrow(
      /row 1\.4\.3 does not list vo/,
    )
  })

  it("pass the skip journey only when the press itself speaks the content's heading", async () => {
    const { t, project } = await read()
    const skip = project.extended?.voJourneys?.find((j) => j.name === 'skip-link-vo')
    if (!skip) throw new Error('no skip journey is declared')
    const log = (entry: string, press: string[]): Step[] => [
      { step: 0, kind: 'entry', heard: [entry] },
      { step: 1, kind: 'act', heard: press },
    ]
    const judge = (steps: Step[]) =>
      t.unheard(
        skip.expected,
        steps.flatMap((s) => s.heard),
        steps,
      )
    // As VoiceOver spoke them in the owner's second run (2026-11-30): the entry on the link and the press's heading,
    // role first, from speech/05-skip-link-vo-webkit.json.
    const link = 'link Skip to main content. You are currently on a link, inside web content.'
    const heading = 'heading level 1 Video Name Graphics. You are currently on a heading level 1.'
    expect(judge(log(link, [heading]))).toBe(-1)
    expect(judge(log(link, ['main', heading]))).toBe(-1)
    expect(judge(log(link, ['In Video Name Graphics web content']))).toBe(1)
    expect(judge(log(link, [link]))).toBe(1)
    expect(judge(log(link, ['Skip to main content']))).toBe(1)
    expect(judge(log(link, []))).toBe(1)
    expect(judge(log(heading, [heading]))).toBe(0)
    expect(judge(log(link, [link, 'In Video Name Graphics web content']))).toBe(1)
    // The heading's words in the title's order do not pass for the heading: the order the first run expected.
    expect(judge(log(link, ['Video Name Graphics heading level 1']))).toBe(1)
  })

  it("pass the owner's second run's WebKit logs as heard, and fail Chromium's reading that never left the link", async () => {
    const { t, project } = await read()
    const named = (name: string) => {
      const j = project.extended?.voJourneys?.find((x) => x.name === name)
      if (!j) throw new Error(`no ${name} journey is declared`)
      return j
    }
    const judge = (name: string, steps: string[][]) => {
      const kinds = named(name).steps.map((s) => Object.keys(s)[0] ?? '')
      const log: Step[] = steps.map((heard, n) => ({ step: n, kind: n ? (kinds[n - 1] ?? '') : 'entry', heard }))
      return t.unheard(
        named(name).expected,
        log.flatMap((s) => s.heard),
        log,
      )
    }
    const entry = [
      'In Video Name Graphics web content link Skip to main content',
      'link Skip to main content. You are currently on a link, inside web content. To click this link, press Control-Option-Space. To exit this web area, press Control-Option-Shift-Up Arrow.',
    ]
    // speech/01-read-page-vo-webkit.json, its ten moves.
    expect(
      judge('read-page-vo', [
        entry,
        ['main'],
        ['heading level 1 Video Name Graphics'],
        [
          'Make a name graphic for your video: your name, and a second line if you want one, such as your role. Save it as a transparent video to lay over your footage in Clipchamp, or as a still picture.',
        ],
        ['The graphic is made on your device, and nothing you type is uploaded.'],
        ['This preview cannot make a graphic yet.'],
        ['end of main'],
        ['content information'],
        ['v0.1.0+20261130.4ca05c0a'],
        ['end of content information'],
        [],
      ]),
    ).toBe(-1)
    // speech/02-heading-vo-webkit.json and 07-heading-vo-chromium.json, each from its own engine's entry.
    const inside = ['In link Skip to main content Skip to main content. You are currently on a selectable text, inside a link.']
    expect(judge('heading-vo', [entry, ['heading level 1 Video Name Graphics']])).toBe(-1)
    expect(judge('heading-vo', [inside, ['heading level 1 Video Name Graphics']])).toBe(-1)
    // speech/05-skip-link-vo-webkit.json.
    expect(
      judge('skip-link-vo', [
        entry,
        ['heading level 1 Video Name Graphics. You are currently on a heading level 1.'],
      ]),
    ).toBe(-1)
    // speech/06-read-page-vo-chromium.json and 10-skip-link-vo-chromium.json: VoiceOver interacting inside the link.
    const cycling = Array.from({ length: 10 }, (_, n) => (n % 2 ? [] : ['Skip to main content']))
    expect(judge('read-page-vo', [inside, ...cycling])).toBe(0)
    expect(judge('skip-link-vo', [inside, []])).toBe(1)
    // An entry that earned neither the label nor the role fails both, whatever the tool's step out spoke after it:
    // that speech is the log's recovery, never a step's (tools/a11y-vo.mjs, test/extended-tools.test.ts).
    const bare = ['You are currently on a selectable text, inside a group.']
    expect(judge('skip-link-name-vo', [bare, []])).toBe(0)
    expect(judge('skip-link-vo', [bare, ['heading level 1 Video Name Graphics']])).toBe(0)
  })

  it('hear the version line by its product version, whatever the build', async () => {
    const { t, project } = await read()
    const reading = project.extended?.voJourneys?.find((j) => j.name === 'read-page-vo')
    const product = reading?.expected.at(-1)
    if (typeof product !== 'string')
      throw new Error('the reading journey does not end on an unbound phrase')
    const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as { version: string }
    expect(t.holds(`v${pkg.version}+20261130.bb4fc2f4`, product)).toBe(true)
    expect(t.holds(`v${pkg.version}+20261130.nogit`, product)).toBe(true)
  })

  it('judge the landmarks by the moves alone, and the label apart from the press', async () => {
    const { t, project } = await read()
    const named = (name: string) => {
      const j = project.extended?.voJourneys?.find((x) => x.name === name)
      if (!j) throw new Error(`no ${name} journey is declared`)
      return j
    }
    const judge = (name: string, steps: Step[]) =>
      t.unheard(
        named(name).expected,
        steps.flatMap((s) => s.heard),
        steps,
      )
    const entry = (heard: string[]): Step => ({ step: 0, kind: 'entry', heard })
    const step = (n: number, kind: string, heard: string[]): Step => ({ step: n, kind, heard })
    const link = 'Skip to main content, link'
    const renamed = 'Jump to content, link'
    // Landmarks: main and its heading from a landmark move, whichever reaches it; never "main" from the skip link's
    // name, at the entry or repeated by a move that left VoiceOver on the link, nor main without its heading. The first
    // live reading (speech/03-landmarks-vo-webkit.json, 2026-11-30) passes as heard, and so do the fifth run's Chromium
    // reading and the sixth run's WebKit reading, whose first move found no landmark and whose second reached main.
    const entered = 'In Video Name Graphics web content link Skip to main content'
    const reached = 'main heading level 1 Video Name Graphics'
    const moves = (...heard: string[][]) => heard.map((h, n) => step(n + 1, 'perform', h))
    expect(named('landmarks-vo').steps).toEqual(Array.from({ length: 3 }, () => ({ perform: 'moveToNextAutoWebSpot' })))
    expect(judge('landmarks-vo', [entry([entered, link]), ...moves([reached], ['Last landmark main'], [])])).toBe(-1)
    expect(judge('landmarks-vo', [entry([link]), ...moves(['Landmark not found'], [reached], ['footer v0.1.0 group'])])).toBe(-1)
    expect(judge('landmarks-vo', [entry([entered, link]), ...moves(['Landmark not found'], [reached], [])])).toBe(-1)
    expect(judge('landmarks-vo', [entry([renamed]), ...moves([reached], [], [])])).toBe(-1)
    expect(judge('landmarks-vo', [entry(['In Video Name Graphics web content']), ...moves([reached], [], [])])).toBe(0)
    expect(judge('landmarks-vo', [entry(['In Video Name Graphics web content']), ...moves([link], [reached], [])])).toBe(0)
    // An entry that spoke the phrase on page content, with no link, fails however the moves go (Codex's round 27).
    expect(judge('landmarks-vo', [entry([reached]), ...moves(['Landmark not found'], ['Landmark not found'], ['Landmark not found'])])).toBe(0)
    expect(judge('landmarks-vo', [entry(['In Video Name Graphics web content', reached]), ...moves([reached], [], [])])).toBe(0)
    for (const heard of [
      [['link Skip to main content'], ['Last landmark main'], []],
      [['Landmark not found'], ['Landmark not found'], ['Landmark not found']],
      [['main'], ['heading level 1 Video Name Graphics'], ['content information']],
      [[], ['content information'], []],
    ]) {
      expect(judge('landmarks-vo', [entry([entered, link, 'main heading']), ...moves(...heard)])).toBe(1)
    }
    // The label: judged by its own journey alone.
    expect(named('skip-link-name-vo').rows).toEqual(['2.5.3'])
    expect(judge('skip-link-name-vo', [entry([link]), step(1, 'wait', [])])).toBe(-1)
    expect(judge('skip-link-name-vo', [entry([renamed]), step(1, 'wait', [])])).toBe(0)
    expect(named('skip-link-vo').rows).not.toContain('2.5.3')
    // The press: a renamed link that works passes it; an entry on anything but a link fails it.
    const heading = 'heading level 1 Video Name Graphics'
    expect(judge('skip-link-vo', [entry([renamed]), step(1, 'act', [heading])])).toBe(-1)
    expect(judge('skip-link-vo', [entry([heading]), step(1, 'act', [heading])])).toBe(0)
  })

  // The owner's temporary exception, narrowed by the owner's rulings of 2026-12-08 (VNG-4) and 2026-12-24 (VNG-5, which
  // ended it for 4.1.2 with the form's text fields; project/decisions.md) has ended with the preview, a canvas with its
  // words in its place: 1.1.1, 2.1.2, 2.4.3, 4.1.2 and 4.1.3 have their journeys, in both engines.
  // Every control is native.
  // The gate proves the built page matches each state's reviewed snapshot, so a snapshot that gains an image or any role
  // beyond these fails here until a journey is written for it (wish VNG-15.6). A
  // `role` written in the page's source on anything but the status line would make a native control a custom one. A
  // decorative image, which the snapshot omits, or a control shown only after an interaction is caught by neither
  // (Codex's round 31).
  it('claim every row VoiceOver checks, on a page with no role the journeys do not know', async () => {
    const { project, catalogue, coverage } = await read()
    const present = ['link', '/url', 'banner', 'group', 'text', 'button', 'status', 'main', 'region', 'heading', 'paragraph', 'contentinfo', 'textbox', 'alert', 'checkbox', 'progressbar', 'list', 'listitem']
    const heard = ['1.1.1', '2.1.2', '2.4.3', '4.1.2', '4.1.3']
    expect(project.states.length).toBeGreaterThan(0)
    // Each pack's page by its whole address, as the gate serves them (tests/a11y/project.mjs): a base path may itself
    // begin with a pack's id.
    const base = process.env['BASE_PATH'] || DEFAULT_BASE
    const pathOf = (id: string) => (id === NEUTRAL ? base : `/${id}${base}`)
    for (const state of project.states) {
      // A role's line may be quoted whole for YAML (`named` in tests/a11y/project.mjs, VNG-12).
      const roles = (state.snapshot ?? '').split('\n').map((l) => /^\s*- '?(\/url|[a-z]+)/.exec(l)?.[1] ?? l.trim())
      // The one image a state may hold is its own pack's logo, by its whole name, once (VNG-8): any other image, one
      // unnamed or one matched by a pattern fails, and the neutral page holds none.
      const id = packIds().find((pack) => state.path === pathOf(pack))
      expect(id, `${state.name}: on no pack's page`).toBeDefined()
      const alt = id === undefined ? undefined : readPack(id).logo?.alt
      const images = (state.snapshot ?? '').split('\n').map((l) => l.trim()).filter((l) => /^- '?img\b/.test(l))
      expect(images, `${state.name}: an image other than its pack's logo, once`).toEqual(alt === undefined ? [] : [`- 'img ${JSON.stringify(alt)}'`])
      const others = roles.filter((r) => !present.includes(r) && !(r === 'img' && alt !== undefined))
      expect(others, `${state.name}: a role no VoiceOver journey was written for`).toEqual([])
    }
    // And each pack's logo has its own journey: its whole name, spoken as an image, on its own page, in both engines.
    for (const id of packIds()) {
      const alt = readPack(id).logo?.alt
      if (alt === undefined) continue
      const journey = project.extended?.voJourneys?.find((j) => j.name === `${id}-logo-vo`)
      const state = project.states.find((s) => s.name === journey?.state)
      expect(journey, `${id}: its logo's journey`).toMatchObject({ rows: ['1.1.1'], engines: ENGINES, expected: [`${alt} image`] })
      expect(state?.path === pathOf(id) && state.snapshot?.includes(`img ${JSON.stringify(alt)}`), `${id}: heard on its own page`).toBe(true)
    }
    // Every role the page's own source writes, in any file under src/: the status line's alone, a pack's
    // logo aside (VNG-8). The gate's journeys
    // hold the rendered page to the same, its buttons native (`follows` in tests/a11y/project.mjs).
    const sources = readdirSync(join(root, 'src'), { recursive: true, encoding: 'utf8' }).filter((f) => /\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f))
    // The logo's `img` is read from the element that draws it, in the one file that does, and set aside there alone; a
    // role on anything else, an image's included, fails.
    const logo = /<svg\s+className="brand-logo"\s+viewBox=\{brandLogo\.viewBox\}\s+role="img"\s+aria-label=\{brandLogo\.alt\}/g
    const source = (f: string) => readFileSync(join(root, 'src', f), 'utf8')
    expect(sources.flatMap((f) => [...source(f).matchAll(logo)].map(() => f.replaceAll('\\', '/'))), "a pack's logo is drawn once").toEqual(['ui/App.tsx'])
    const roles = sources.flatMap((f) => writtenRoles(f, source(f).replace(logo, '<svg')))
    expect(roles.sort(), 'a role in the page source makes a custom control, which needs a VoiceOver journey of its own').toEqual(['status'])
    const journeys = project.extended?.voJourneys ?? []
    // Every applicable row the catalogue has VoiceOver check is claimed by a journey, or the extended report reads
    // it "not run" (Codex's check of VNG-5's form).
    const claimed = new Set(journeys.flatMap((j) => j.rows))
    const checked = (catalogue as Catalogue).rows.filter(({ methods }) => methods?.extended?.some(({ method }) => method === 'vo'))
    expect(checked.length).toBeGreaterThan(0)
    expect(checked.map(({ id }) => id).filter((id) => coverage.rows[id]?.applicability.state === 'applicable' && !claimed.has(id))).toEqual([])
    for (const id of heard) {
      const engines = journeys.filter((j) => j.rows.includes(id)).flatMap((j) => j.engines ?? [])
      expect([...new Set(engines)].sort(), `${id} has its VoiceOver journey in both engines`).toEqual([...ENGINES].sort())
    }
  })

  it('find a role however the source spells it', () => {
    const spellings = [
      `<b role="button" />`,
      `<b role={'button'} />`,
      `<b role={\`button\`} />`,
      `const p = { 'role': 'button' }`,
      `const p = { role: 'button' }`,
      `e.setAttribute('role', 'button')`,
      `<b role={kind} />`,
      `const key = 'role'; const p = { [key]: 'button' }`,
      `const p = { [name]: 'button' }`,
      `e.role = 'button'`,
      `e['role'] = 'button'`,
      `e[name] = 'button'`,
      `const r = 'role'; e.setAttribute(r, 'button')`,
      `e.setAttribute(name, 'button')`,
      `const kind = 'button'; const p = { role: kind }`,
      `function a() { const key = 'role'; e.setAttribute(key, 'button') } function b() { const key = 'lang'; return key }`,
      `function a() { const status = 'title'; return status } document.body.setAttribute(status, 'button')`,
      `const key = 'lang'; function a() { const key = 'role'; e.setAttribute(key, 'button') }`,
    ]
    expect(spellings.map((text) => writtenRoles('x.tsx', text))).toEqual([
      ['button'],
      ['button'],
      ['button'],
      ['button'],
      ['button'],
      ['button'],
      ['<computed>'],
      ['button'],
      ['<computed>'],
      ['button'],
      ['button'],
      ['<computed>'],
      ['button'],
      ['<computed>'],
      ['button'],
      ['button'],
      ['<computed>'],
      ['button'],
    ])
    // A name that is plainly not `role` is not one.
    expect(writtenRoles('x.ts', `const key = 'lang'; const p = { [key]: 'en-GB' }; e.setAttribute('content', 'x'); e.lang = 'en-GB'`)).toEqual([])
  })

  it('pass the Tab journeys and the status journey only when each press is heard at its own step', async () => {
    const { t, project } = await read()
    const named = (name: string) => {
      const j = project.extended?.voJourneys?.find((x) => x.name === name)
      if (!j) throw new Error(`no ${name} journey is declared`)
      return j
    }
    const judge = (name: string, heard: string[][]) => {
      const kinds = named(name).steps.map((s) => Object.keys(s)[0] ?? '')
      const log: Step[] = heard.map((h, n) => ({ step: n, kind: n ? (kinds[n - 1] ?? '') : 'entry', heard: h }))
      return t.unheard(
        named(name).expected,
        log.flatMap((s) => s.heard),
        log,
      )
    }
    const link = ['link Skip to main content']
    for (const name of ['tab-order-vo', 'tab-order-vo-webkit']) {
      expect(named(name).steps.map((s) => Object.values(s)[0])).toEqual(
        name.endsWith('webkit')
          ? [...Array<string>(4).fill('Option+Tab'), ...Array<string>(4).fill('Option+Shift+Tab')]
          : [...Array<string>(4).fill('Tab'), ...Array<string>(4).fill('Shift+Tab')],
      )
      const english = ['English, current, button']
      const chinese = ['中文, button']
      const malay = ['Bahasa Malaysia, button']
      const skip = ['link Skip to main content']
      expect(judge(name, [link, english, chinese, malay, ['toolbar'], malay, chinese, english, skip])).toBe(-1)
      // Held on the last button by the fourth press: the first Shift+Tab reaches 中文, not Bahasa Malaysia again.
      expect(judge(name, [link, english, chinese, malay, malay, chinese, english, skip, []])).not.toBe(-1)
      expect(judge(name, [link, english, chinese, malay, [], chinese, english, skip, []])).not.toBe(-1)
      // Held by both keys (Codex's step-4 review): Bahasa Malaysia at every later press fails.
      expect(judge(name, [link, english, chinese, malay, malay, malay, malay, malay, malay])).not.toBe(-1)
      expect(judge(name, [link, english, chinese, malay, [], [], [], [], []])).not.toBe(-1)
      // Wrapped within the switcher both ways (Codex's step-4 recheck): the last Shift+Tab reaches Bahasa Malaysia.
      expect(judge(name, [link, english, chinese, malay, english, malay, chinese, english, malay])).not.toBe(-1)
      // A button skipped fails.
      expect(judge(name, [link, english, malay, [], [], [], [], [], []])).toBe(2)
    }
    // The status, heard in the press's own speech, in Malay as the page shows it (VNG-12: from the register's table).
    const status = LANGUAGE_TABLES['ms-MY'].language.switched.replaceAll('{name}', 'Bahasa Malaysia')
    expect(judge('language-status-vo', [link, ['English'], ['中文'], ['Bahasa Malaysia, button'], ['Bahasa Malaysia, current, button', status]])).toBe(-1)
    expect(judge('language-status-vo', [link, ['English'], ['中文'], ['Bahasa Malaysia, button'], ['Bahasa Malaysia, current, button']])).toBe(1)
    expect(judge('language-names-vo', [link, ['English, current, button'], ['中文, button'], ['Bahasa Malaysia, button']])).toBe(-1)
  })

  it('pass the form\'s journeys only when each field is heard by name and kind, and a refused one with what to do', async () => {
    const { t, project } = await read()
    const judge = (name: string, heard: string[][]) => {
      const j = project.extended?.voJourneys?.find((x) => x.name === name)
      if (!j) throw new Error(`no ${name} journey is declared`)
      expect(heard).toHaveLength(j.steps.length + 1)
      const log: Step[] = heard.map((h, n) => ({ step: n, kind: n ? (Object.keys(j.steps[n - 1] ?? {})[0] ?? '') : 'entry', heard: h }))
      return t.unheard(j.expected, heard.flat(), log)
    }
    const before = [['link Skip to main content'], ['English, current, button'], ['中文, button'], ['Bahasa Malaysia, button']]
    const lines = [['Name, edit text'], ['Line 1, edit text'], ['Line 2, edit text'], ['Line 3, edit text']]
    const options = [['Transparent video, current, button'], ['Still picture, button'], ['4K, current, button'], ['HD, button'], ['Make my graphic, button'], ['Read progress updates aloud in a screen reader, ticked, tick box']]
    expect(judge('form-controls-vo', [...before, ...lines, ...options])).toBe(-1)
    // A field heard by its kind alone fails, as does one heard by its name alone.
    expect(judge('form-controls-vo', [...before, ['edit text'], ...lines.slice(1), ...options])).toBe(0)
    expect(judge('form-controls-vo', [...before, lines[0] ?? [], ['Line 1'], ...lines.slice(2), ...options])).toBe(1)
    // The refused field, then on by item to its error; its words may also be read with the field itself.
    const error = 'This is too long for the graphic: “\u2068and Deputy Head of School\u2069” does not fit. Shorten it, or split it across two lines.'
    const refused = ['Line 1, invalid data, edit text']
    const after = [[error], ['Line 2'], ['Line 2, edit text'], ['Line 3']]
    expect(judge('form-problem-vo', [...before, ['Name, edit text'], refused, ...after])).toBe(-1)
    expect(judge('form-problem-vo', [...before, ['Name, edit text'], [`${refused.join()} ${error}`], ...after])).toBe(-1)
    // Another field, or one with no name, heard as refused: each fails, though Line 1's words follow (Codex's recheck).
    expect(judge('form-problem-vo', [...before, ['Name, edit text'], ['Line 2, invalid data, edit text'], ...after])).toBe(0)
    expect(judge('form-problem-vo', [...before, ['Name, edit text'], ['invalid data, edit text'], ...after])).toBe(0)
    // The field refused, and another's correction heard after it (the second reader's case of 2026-12-24).
    expect(judge('form-problem-vo', [...before, ['Name, edit text'], refused, ['Line 2'], ['Line 2: Jo Bell does not fit. Shorten it.'], [], []])).toBe(1)
    // Not heard as refused, or refused and never told what to do: each fails.
    expect(judge('form-problem-vo', [...before, ['Name, edit text'], ['Line 1, edit text'], ...after])).toBe(0)
    expect(judge('form-problem-vo', [...before, ['Name, edit text'], refused, ['This is too long for the graphic.'], ...after.slice(1)])).toBe(1)
  })

  it("pass the graphic's journeys only when the preview speaks its words, and a refused press its summary", async () => {
    const { t, project } = await read()
    const judge = (name: string, heard: string[][]) => {
      const j = project.extended?.voJourneys?.find((x) => x.name === name)
      if (!j) throw new Error(`no ${name} journey is declared`)
      expect(heard).toHaveLength(j.steps.length + 1)
      const log: Step[] = heard.map((h, n) => ({ step: n, kind: n ? (Object.keys(j.steps[n - 1] ?? {})[0] ?? '') : 'entry', heard: h }))
      return t.unheard(j.expected, heard.flat(), log)
    }
    const link = ['link Skip to main content']
    const headings = [['heading level 1 Video Name Graphics'], ['heading level 2 1. Words'], ['heading level 2 2. Style']]
    const reads = (words: string) => judge('preview-vo', [link, ...headings, ['Your graphic is drawn in the style Dark bar.'], [words], ['The video lasts 10 seconds.']])
    expect(reads('Your graphic in the style Dark bar. It reads: \u2068Jo Bell\u2069, \u2068Lecturer in Film\u2069.')).toBe(-1)
    // Its words left out, another person's, or a line missing (Codex's cases of 2026-12-24); or none reached.
    for (const words of ['Your graphic in the style Dark bar. It reads', 'Your graphic in the style Dark bar. It reads: Jo Bull, Lecturer in Film.', 'Your graphic in the style Dark bar. It reads: Jo Bell.', 'image', ''])
      expect(reads(words)).toBe(0)
    const passed = Array.from({ length: 11 }, (_, n) => [`control ${n + 1}`])
    const press = ['Make my graphic, button']
    const summary = ['Put this right before making your graphic, region']
    const problem = `Name: ${enGB.form.problems.noName}`
    const items = (words: string) => [['heading level 3, Put this right before making your graphic'], ['list, 1 item'], [`link, ${words}`], ['end of list']]
    expect(judge('make-refused-vo', [link, ...passed, press, summary, ...items(problem)])).toBe(-1)
    // The summary's name alone, or another field's problem.
    expect(judge('make-refused-vo', [link, ...passed, press, summary, ...items('')])).toBe(2)
    expect(judge('make-refused-vo', [link, ...passed, press, summary, ...items(problem.replace('Name', 'Line 1'))])).toBe(2)
    // A press that said nothing, or left the reader on the button.
    expect(judge('make-refused-vo', [link, ...passed, press, [], [], [], [], []])).toBe(1)
    expect(judge('make-refused-vo', [link, ...passed, press, press, [], [], [], []])).toBe(1)
  })

  it('leave the main role to the gate snapshot, which the landmark phrase cannot tell from a region', async () => {
    const { project } = await read()
    for (const state of project.states) expect(state.snapshot?.split('\n')).toContain('- main:')
  })
})
