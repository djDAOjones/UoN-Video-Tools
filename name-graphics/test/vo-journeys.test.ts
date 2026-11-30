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
    const link = 'Skip to main content, link'
    expect(judge(log(link, ['main', 'Video Name Graphics, heading level 1']))).toBe(-1)
    expect(judge(log(link, ['Video Name Graphics, web content']))).toBe(1)
    expect(judge(log(link, [link]))).toBe(1)
    expect(judge(log(link, []))).toBe(1)
    expect(
      judge(log('Video Name Graphics, heading level 1', ['Video Name Graphics, heading level 1'])),
    ).toBe(0)
    expect(judge(log(link, [link, 'Video Name Graphics, web content']))).toBe(1)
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
    // Landmarks: main and its heading from the first move, which reaches them past the empty banner; never "main" from
    // the skip link's name, at the entry or repeated by a move that left VoiceOver on the link, nor from a later move.
    // The first live reading (speech/03-landmarks-vo-webkit.json, 2026-11-30) passes as heard.
    const entered = 'In Video Name Graphics web content link Skip to main content'
    const reached = 'main heading level 1 Video Name Graphics'
    expect(
      judge('landmarks-vo', [
        entry([entered, link]),
        step(1, 'perform', [reached]),
        step(2, 'perform', ['Last landmark main']),
      ]),
    ).toBe(-1)
    expect(
      judge('landmarks-vo', [
        entry([entered, link]),
        step(1, 'perform', ['link Skip to main content']),
        step(2, 'perform', ['Last landmark main']),
      ]),
    ).toBe(0)
    expect(
      judge('landmarks-vo', [
        entry([link, link]),
        step(1, 'perform', ['heading level 1 Video Name Graphics']),
        step(2, 'perform', [reached]),
      ]),
    ).toBe(0)
    expect(
      judge('landmarks-vo', [
        entry([link, link]),
        step(1, 'perform', []),
        step(2, 'perform', ['content information']),
      ]),
    ).toBe(0)
    expect(
      judge('landmarks-vo', [entry([renamed]), step(1, 'perform', [reached]), step(2, 'perform', [])]),
    ).toBe(-1)
    // The label: judged by its own journey alone.
    expect(named('skip-link-name-vo').rows).toEqual(['2.5.3'])
    expect(judge('skip-link-name-vo', [entry([link]), step(1, 'wait', [])])).toBe(-1)
    expect(judge('skip-link-name-vo', [entry([renamed]), step(1, 'wait', [])])).toBe(0)
    expect(named('skip-link-vo').rows).not.toContain('2.5.3')
    // The press: a renamed link that works passes it; an entry on anything but a link fails it.
    const heading = 'Video Name Graphics, heading level 1'
    expect(judge('skip-link-vo', [entry([renamed]), step(1, 'act', [heading])])).toBe(-1)
    expect(judge('skip-link-vo', [entry([heading]), step(1, 'act', [heading])])).toBe(0)
  })

  it('leave the main role to the gate snapshot, which the landmark phrase cannot tell from a region', async () => {
    const { project } = await read()
    for (const state of project.states) expect(state.snapshot?.split('\n')).toContain('- main:')
  })
})
