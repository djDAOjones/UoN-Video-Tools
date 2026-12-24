/**
 * The proof page's parts (UVT-25, stage 5): each has its file in every place a part has one, so a part added or taken
 * away in one place alone is caught.
 */

import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { PARTS, PartAlone } from './gallery'

const NAMES = Object.keys(PARTS).sort()

// The files in each folder a part has, read by Vite, since the page's own project knows nothing of Node. Whether
// `gallery.scss` and the gate's `page-kit.mjs` take each is the journey `page-kit-parts`'s to prove.
const SECTIONS = import.meta.glob('./parts/*')
const DECLARATIONS = import.meta.glob('../../tests/a11y/page-kit/*')
const SHEETS = import.meta.glob('../styles/parts/*')

/** The names of a folder's files, without their endings. */
const named = (files: Record<string, unknown>) => Object.keys(files).map((path) => path.replace(/^.*\/|\.[^/]*$/g, '')).sort()

describe("the proof page's parts", () => {
  it('each has its section and its declarations, and no file there is unlisted', () => {
    expect(named(SECTIONS)).toEqual(NAMES)
    expect(named(DECLARATIONS)).toEqual(NAMES)
  })

  it('each but the mends has its style sheet', () => {
    expect(named(SHEETS)).toEqual(NAMES.filter((name) => name !== 'mends'))
  })

  it.each(NAMES)('%s is drawn alone under its title', (name) => {
    const html = renderToStaticMarkup(<PartAlone name={name} query={new URLSearchParams()} />)
    expect(html).toMatch(/^<main id="main" class="main"><h1 /)
    expect(html).toContain(`>${PARTS[name]?.title}</h1>`)
  })

  it('refuses a name it does not have', () => {
    expect(() => renderToStaticMarkup(<PartAlone name="nothing" query={new URLSearchParams()} />)).toThrow('no part named nothing')
  })
})
