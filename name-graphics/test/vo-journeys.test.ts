/**
 * The VoiceOver journeys of the attended extended run (VNG-15), in
 * `tests/a11y/project.mjs` under `extended`, which the gate's `npm run a11y`
 * never reads. The invariant: the extended command's own reader of those
 * declarations (`extendedDeclarations` in `tools/a11y-extended.mjs`, the check
 * `npm run a11y:extended` makes before its doctor can start VoiceOver) accepts
 * them, each declared in WebKit and Chromium on a state the gate runs,
 * claiming only rows the coverage file holds applicable; and the report's own
 * matcher (`unheard` and `holds` in `tools/a11y-report.mjs`) passes the skip
 * journey only when the press itself spoke the content's heading, never the
 * page's title or the link again. Nothing here starts VoiceOver: that is the
 * owner's attended run.
 */

import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

import { describe, expect, it } from 'vitest'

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
  states: { name: string; snapshot?: string }[]
  extended?: { voJourneys?: VoJourney[] }
}

/** The coverage file's rows, as far as this test reads them. */
interface Coverage {
  rows: Record<string, { applicability: { state: string } }>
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
    ])
    for (const j of journeys) {
      expect(j.engines, j.name).toEqual(ENGINES)
      expect(declared.states).toContain(j.state)
    }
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

  // The owner's temporary exception (project/decisions.md, 2026-12-01): no journey claims VoiceOver for 1.1.1, 2.1.2,
  // 2.4.3, 4.1.2 or 4.1.3 while the page has nothing to prove them by, a graphic, a second or custom control, or a status
  // message. The gate proves the built page matches each state's reviewed snapshot, so a snapshot that gains any other
  // role, or a second link, ends the exception here: re-rule it with the owner (wish VNG-15.6) before changing this test.
  // The gate's journeys catch a second Tab stop, an input or a live region; a decorative image, which the snapshot
  // omits, or a control shown only after an interaction is caught by neither (Codex's round 31).
  it("hold the page to the owner's temporary VoiceOver exception, until it is re-ruled", async () => {
    const { project } = await read()
    const present = ['link', '/url', 'banner', 'main', 'heading', 'paragraph', 'contentinfo']
    const excepted = ['1.1.1', '2.1.2', '2.4.3', '4.1.2', '4.1.3']
    expect(project.states.length).toBeGreaterThan(0)
    for (const state of project.states) {
      const roles = (state.snapshot ?? '').split('\n').map((l) => /^\s*- (\/url|[a-z]+)/.exec(l)?.[1] ?? l.trim())
      const others = roles.filter((r) => !present.includes(r))
      expect(others, `${state.name}: re-rule the exception (decision of 2026-12-01, wish VNG-15.6)`).toEqual([])
      expect(roles.filter((r) => r === 'link'), `${state.name}: a second link ends the exception: re-rule it (decision of 2026-12-01, wish VNG-15.6)`).toHaveLength(1)
    }
    for (const j of project.extended?.voJourneys ?? [])
      for (const id of excepted) expect(j.rows, `${j.name} claims ${id}: re-rule the exception first (decision of 2026-12-01, wish VNG-15.6)`).not.toContain(id)
  })

  it('leave the main role to the gate snapshot, which the landmark phrase cannot tell from a region', async () => {
    const { project } = await read()
    for (const state of project.states) expect(state.snapshot?.split('\n')).toContain('- main:')
  })
})
