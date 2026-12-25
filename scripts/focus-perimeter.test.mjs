/**
 * What the accessibility pack asks of a focus ring (WCAG 2.2's 2.4.13), in each copy of its helper (UVT-50).
 *
 * The standard asks for the area of a 2 px perimeter of the component: its own outline, or its box where that is
 * shorter, and the box of a link that runs over several lines is the one it would have on a single line. The helper
 * took the box round all the lines, the empty space beside them with it, and failed a link whose ring was whole.
 */

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { after, before, describe, it } from 'node:test'
import { fileURLToPath, pathToFileURL } from 'node:url'

import { chromium } from 'playwright-core'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const TOOLS = ['', 'finisher', 'name-graphics', 're-schools']
const HELPER = 'tests/a11y/helpers.ts'

/** @type {import('playwright-core').Browser} */
let browser
/** @type {import('playwright-core').Page} */
let page

before(async () => {
  browser = await chromium.launch()
  page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
})
after(() => browser?.close())

const WHOLE = 'a:focus { outline: 3px solid #000; }'
// Lines closer together than two outlines, whatever the typeface: the browser draws one round both.
const CLOSE = `p { line-height: 22px; } ${WHOLE}`
// A link on two lines of one length, each its own span, so a ring can be left off one of them.
const TWO =
  '<a href="#x"><span class="one">the page about the example</span><br><span class="two">the page about the example</span></a>'
// As the opening panel's was on GitHub's Linux: a long line at the column's end, then a short one at its start.
const STAGGERED =
  '<span style="display: inline-block; inline-size: 240px">Before you start, read</span><a href="#x">what the example does<br>keeps</a>.'

// Run in the page: the focused control's box and its lines, a box of no size, as a line break has, left out.
const BOXES = `(() => {
  const size = ({ width, height }) => ({ width, height })
  const lines = [...document.activeElement.getClientRects()].map(size).filter((l) => l.width && l.height)
  return { ...size(document.activeElement.getBoundingClientRect()), lines }
})()`

/**
 * Each control of a page, focused in turn: its boxes and what the helper asks and counts.
 * @param {(page: import('playwright-core').Page) => Promise<{ strong: number, perimeter: number } | null>} focusStep
 * @param {string} style
 * @param {string} body
 */
async function steps(focusStep, style, body) {
  await page.setContent(`<!doctype html><html lang="en"><title>Focus</title><style>
    body { margin: 40px; background: #fff; color: #111; font: 16px/1.5 sans-serif; }
    p { inline-size: 560px; }
    a, a:focus { color: #003a65; outline: none; }
    ${style}
  </style><body>${body}</body></html>`)
  const found = []
  const count = await page.locator('a, button, input, summary').count()
  for (let i = 0; i < count; i += 1) {
    await page.locator('a, button, input, summary').nth(i).focus()
    const boxes = await page.evaluate(BOXES)
    const step = await focusStep(page)
    assert.ok(step, 'nothing took focus')
    found.push({ ...boxes, ...step })
  }
  return found
}

/** What the helper has always asked of one box, a 2 px band just inside it. @param {number} w @param {number} h */
const band = (w, h) => 4 * w + 4 * h - 16

it('the helper is one file in every tool', () => {
  const [root, ...tools] = TOOLS.map((tool) => readFileSync(join(ROOT, tool, HELPER), 'utf8'))
  for (const [i, copy] of tools.entries())
    assert.ok(copy === root, `${TOOLS[i + 1]}/${HELPER} differs from the root's`)
})

for (const tool of TOOLS) {
  describe(`the focus check, ${tool || 'the root'}`, () => {
    /** @type {any} */
    let helper
    before(async () => {
      // The helper reads its own project's records as it loads.
      const was = process.env.A11Y_ROOT
      process.env.A11Y_ROOT = join(ROOT, tool)
      helper = await import(pathToFileURL(join(ROOT, tool, HELPER)).href)
      if (was === undefined) delete process.env.A11Y_ROOT
      else process.env.A11Y_ROOT = was
    })

    for (const [name, link, ring] of [
      ['two lines of one length', TWO, 'a:focus span { outline: 3px solid #000; }'],
      ['a long line and a short one under its other end', STAGGERED, WHOLE],
    ]) {
      it(`passes a whole ring on a link over ${name}, asked for the link on a single line`, async () => {
        const [step] = await steps(helper.focusStep, ring, `<p>${link}</p>`)
        assert.equal(step.lines.length, 2)
        // The same link on a single line, as the standard has it, to the browser's fraction of a pixel.
        const [single] = await steps(
          helper.focusStep,
          `p { white-space: nowrap; } ${ring}`,
          `<p>${link.replace('<br>', '')}</p>`,
        )
        assert.ok(
          Math.abs(step.perimeter - band(single.width, single.height)) < 1,
          `${step.perimeter} for ${band(single.width, single.height)}`,
        )
        assert.ok(step.strong >= step.perimeter, `${step.strong} of ${step.perimeter} px`)
      })
    }

    it('passes a whole ring on a link the column wraps', async () => {
      const [link] = await steps(
        helper.focusStep,
        WHOLE,
        '<p style="inline-size: 180px">Before you start, read <a href="#x">what the example keeps on this computer</a>.</p>',
      )
      assert.ok(link.lines.length > 1)
      assert.ok(link.strong >= link.perimeter, `${link.strong} of ${link.perimeter} px`)
    })

    for (const [name, style] of [
      ['missing from one line', 'a:focus .one { outline: 3px solid #000; }'],
      [
        'drawn on one line and under the other alone',
        'a:focus .one { outline: 3px solid #000; } a:focus .two { box-shadow: 0 1px #000; }',
      ],
      [
        'one outline round two long lines, with none between them, which the box round both let by',
        CLOSE,
      ],
      ['1 px wide', 'a:focus { outline: 1px solid #000; }'],
      [
        'too faint on one line',
        'a:focus .one { outline: 3px solid #000; } a:focus .two { outline: 3px solid #ddd; }',
      ],
    ]) {
      it(`fails a wrapped link whose ring is ${name}`, async () => {
        const [link] = await steps(helper.focusStep, style, `<p>${TWO}</p>`)
        assert.equal(link.lines.length, 2)
        assert.ok(link.strong < link.perimeter, `${link.strong} of ${link.perimeter} px`)
      })
    }

    it('measures the link without focus, whatever focus does to its width', async () => {
      const pad =
        'a { padding-inline-end: 60px; } a:focus { padding-inline-end: 0; outline: 3px solid #000; }'
      const [still, moved] = [
        await steps(helper.focusStep, `a { padding-inline-end: 60px; } ${WHOLE}`, `<p>${TWO}</p>`),
        await steps(helper.focusStep, pad, `<p>${TWO}</p>`),
      ]
      assert.equal(moved[0].perimeter, still[0].perimeter)
      assert.ok(moved[0].lines[1].width < still[0].lines[1].width)
    })

    for (const [name, still, focused, link] of [
      [
        'its padding, which focus takes away',
        'a { padding-block: 20px; }',
        'a:focus { padding-block: 0; }',
        STAGGERED,
      ],
      [
        'a space wider than its own in a word inside it',
        'p { inline-size: 150px; } a span { word-spacing: 4px; }',
        '',
        '<a href="#x"><span>one of-many-longer words together in a link</span></a>',
      ],
    ]) {
      it(`asks for the link on one line as the browser lays it out: ${name}`, async () => {
        const [step] = await steps(
          helper.focusStep,
          `${still} ${focused} ${WHOLE}`,
          `<p>${link}</p>`,
        )
        const [single] = await steps(
          helper.focusStep,
          `p { white-space: nowrap; } ${still} ${WHOLE}`,
          `<p>${link.replace('<br>', '')}</p>`,
        )
        assert.ok(step.lines.length > 1)
        assert.equal(step.perimeter, band(single.width, single.height))
        assert.equal(await page.evaluate('document.adoptedStyleSheets.length'), 0)
      })
    }

    // A style of its own outranks the sheet that lays it out on one line, so it is asked for its lines' own outline.
    const KEPT =
      '<a href="#x" style="white-space: normal !important"><span class="one">Under</span><br><span class="one">stand</span> <span class="last">encryption</span></a>'
    const NARROW =
      'p { inline-size: 10.5ch; font-family: monospace, monospace; line-height: 60px; } a:focus .one { outline: 3px solid #000; }'
    /** @param {{ lines: { width: number, height: number }[] }} step */
    const apart = ({ lines }) => lines.reduce((sum, l) => sum + band(l.width, l.height), 0)

    for (const [name, last, whole] of [
      ['passes a whole ring on', 'a:focus .last { outline: 3px solid #000; }', true],
      ['fails a ring missing from the last line of', '', false],
      [
        'fails a ring too faint on the last line of',
        'a:focus .last { outline: 3px solid #ddd; }',
        false,
      ],
    ]) {
      it(`${name} a link whose own style keeps it wrapped, asked for its lines`, async () => {
        const [step] = await steps(helper.focusStep, `${NARROW} ${last}`, `<p>${KEPT}</p>`)
        assert.equal(step.lines.length, 3)
        assert.ok(step.strong > 0)
        // Never less than the standard's shorter measure, the box of its words and the space between on a single line, and
        // never more than its lines' own outline.
        const words = step.lines.reduce((sum, l) => sum + l.width, 0)
        assert.ok(step.perimeter >= band(words + step.lines[0].width / 5, step.lines[0].height) - 1)
        assert.ok(step.perimeter <= apart(step), `${step.perimeter} of ${apart(step)}`)
        assert.equal(step.strong >= step.perimeter, whole, `${step.strong} of ${step.perimeter} px`)
        assert.equal(await page.evaluate('document.adoptedStyleSheets.length'), 0)
      })
    }

    it('passes a whole ring on a short link kept wrapped at both ends of the column, asked for no empty middle', async () => {
      const [step] = await steps(
        helper.focusStep,
        'p { font: 16px/40px monospace; } a:focus span { outline: 3px solid #000; }',
        `<p><span style="display: inline-block; inline-size: 510px"></span><a href="#x" style="white-space: normal !important"><span>one</span> <span>two</span><br><span>three</span></a></p>`,
      )
      assert.ok(step.lines.length > 1)
      assert.ok(step.perimeter <= apart(step))
      assert.ok(step.perimeter < band(step.width, step.height) / 2)
      assert.ok(step.strong >= step.perimeter, `${step.strong} of ${step.perimeter} px`)
    })

    for (const [name, own] of [
      ['', ''],
      [' and kept wrapped by a style of its own', 'white-space: normal !important'],
    ]) {
      it(`fails a ring missing from one of two lines level with each other in two columns${name}`, async () => {
        const link = `<p><a href="#x" style="${own}"><span class="one">encryption</span> <span>encryption</span></a></p>`
        const style =
          'p { inline-size: 20.5ch; font: 16px/40px monospace; } a:focus .one { outline: 3px solid #000; }'
        const [step] = await steps(
          helper.focusStep,
          `${style} p { columns: 2; column-gap: 0; orphans: 1; widows: 1; }`,
          link,
        )
        const [single] = await steps(helper.focusStep, `${style} p { inline-size: 600px; }`, link)
        // Their box is a little shorter than the one line: the space between them is lost where they part.
        assert.equal(step.lines.length, 2)
        assert.ok(band(step.width, step.height) < band(single.width, single.height))
        const asked = band(single.width, single.height)
        assert.ok(Math.abs(step.perimeter - asked) < 1, `${step.perimeter} for ${asked}`)
        assert.ok(step.perimeter > band(single.width, single.height) - 1)
        assert.ok(step.strong < step.perimeter, `${step.strong} of ${step.perimeter} px`)
      })
    }

    for (const own of ['', 'white-space: normal !important'])
      for (const [name, ring, whole] of [
        ['passes a whole ring on', 'a:focus i { outline: 2px solid #000; }', true],
        [
          'fails a ring missing from one of',
          'a:focus i:first-child { outline: 2px solid #000; }',
          false,
        ],
      ]) {
        it(`${name} the tall tiles of a wrapped link${own && ', kept wrapped by a style of its own'}`, async () => {
          const [step] = await steps(
            helper.focusStep,
            `p { inline-size: 64px; font: 16px/110px sans-serif; } ${ring}
            i { display: inline-block; vertical-align: middle; inline-size: 44px; block-size: 60px; background: #ccc; }`,
            `<p><a href="#x" style="${own}" aria-label="Preview"><i></i> <i></i></a></p>`,
          )
          assert.equal(step.lines.length, 2)
          // At least the two side by side with no space between; its lines' boxes, a line of text tall, ask for less.
          assert.ok(step.perimeter >= band(88, 60), `${step.perimeter} px`)
          assert.equal(
            step.strong >= step.perimeter,
            whole,
            `${step.strong} of ${step.perimeter} px`,
          )
        })
      }

    const TILES = `p { inline-size: 64px; font: 16px/110px sans-serif; }
      .tile, i::before { display: inline-block; vertical-align: middle; inline-size: 44px; block-size: 60px; overflow: hidden; background: #ccc; }`

    it('asks of cropped pictures in a wrapped link what shows of them', async () => {
      const [step] = await steps(
        helper.focusStep,
        `${TILES} canvas { display: block; } a:focus .tile { outline: 3px solid #000; }`,
        `<p><a href="#x" style="white-space: normal !important" aria-label="Preview"><b class="tile"><canvas></canvas></b> <b class="tile"><canvas></canvas></b></a></p>`,
      )
      assert.equal(step.lines.length, 2)
      assert.ok(
        step.perimeter >= band(88, 60) && step.perimeter < 2 * band(50, 66),
        `${step.perimeter} px`,
      )
      assert.ok(step.strong >= step.perimeter, `${step.strong} of ${step.perimeter} px`)
    })

    it('asks of pictures cut to a shape in a wrapped link the box they are cut in', async () => {
      const [step] = await steps(
        helper.focusStep,
        `${TILES} .tile { overflow: visible; clip-path: inset(0); } canvas { display: block; }
        a:focus .tile { outline: 3px solid #000; outline-offset: -3px; }`,
        `<p><a href="#x" aria-label="Preview"><b class="tile"><canvas></canvas></b> <b class="tile"><canvas></canvas></b></a></p>`,
      )
      assert.ok(
        step.perimeter >= band(88, 60) && step.perimeter < 2 * band(50, 66),
        `${step.perimeter} px`,
      )
      assert.ok(step.strong >= step.perimeter, `${step.strong} of ${step.perimeter} px`)
    })

    it('passes a bar under every word of a text link kept wrapped, enough for it on one line', async () => {
      const bars = 'a:focus span { box-shadow: 0 6px #000; }'
      const link =
        '<p><a href="#x" style="white-space: normal !important"><span>View</span> <span>your</span> <span>saved</span> <span>video</span></a></p>'
      const [step] = await steps(
        helper.focusStep,
        `p { inline-size: 60px; font: 16px/28px monospace; } ${bars}`,
        link,
      )
      const [single] = await steps(
        helper.focusStep,
        `p { font: 16px/28px monospace; } ${bars}`,
        link,
      )
      assert.equal(step.lines.length, 4)
      assert.ok(
        Math.abs(step.perimeter - band(single.width, single.height)) < 1,
        `${step.perimeter} px`,
      )
      assert.ok(step.strong >= step.perimeter, `${step.strong} of ${step.perimeter} px`)
      assert.ok(step.perimeter < apart(step))
    })

    it('asks a link kept wrapped with a badge set beside its text for the box round it, as it did', async () => {
      const [step] = await steps(
        helper.focusStep,
        `p { inline-size: 156px; font: 16px/64px sans-serif; } span { position: relative; padding-left: 60px; }
        b { position: absolute; bottom: 0; left: 0; inline-size: 54px; line-height: 40px; background: #ccc; }
        a:focus b { outline: 3px solid #000; }`,
        '<p>See also <a href="#x" style="white-space: normal !important">Download <span>guide<b>PDF</b></span></a></p>',
      )
      assert.ok(step.lines.length > 1)
      assert.equal(step.perimeter, band(step.width, step.height))
      assert.ok(
        step.strong > 0 && step.strong < step.perimeter,
        `${step.strong} of ${step.perimeter} px`,
      )
    })

    it('asks a link kept wrapped with a badge its style sheet writes for the box round it, as it did', async () => {
      const [step] = await steps(
        helper.focusStep,
        `p { inline-size: 60px; font: 16px/64px sans-serif; } a::after { content: 'MP4'; padding: 12px 8px; background: #ccc; }
        a:focus::after { box-shadow: inset 0 6px #000; }`,
        '<p><a href="#x" style="white-space: normal !important">Clip </a></p>',
      )
      assert.equal(step.lines.length, 2)
      assert.equal(step.perimeter, band(step.width, step.height))
      assert.ok(
        step.strong > 0 && step.strong < step.perimeter,
        `${step.strong} of ${step.perimeter} px`,
      )
    })

    it('asks a link kept wrapped round tiles its style sheet draws for the box round them, as it did', async () => {
      const [step] = await steps(
        helper.focusStep,
        `${TILES} i::before { content: ''; } a:focus i:first-child::before { box-shadow: inset 0 -12px #000; }`,
        '<p><a href="#x" style="white-space: normal !important" aria-label="Preview"><i></i> <i></i></a></p>',
      )
      assert.equal(step.perimeter, band(step.width, step.height))
      assert.ok(
        step.strong > 0 && step.strong < step.perimeter,
        `${step.strong} of ${step.perimeter} px`,
      )
    })

    it('measures a wrapped link written down the page the same way', async () => {
      const [step] = await steps(
        helper.focusStep,
        `section { writing-mode: vertical-rl; block-size: 300px; } p { inline-size: auto; } a:focus .one { outline: 3px solid #000; }`,
        `<section><p>${TWO}</p></section>`,
      )
      assert.equal(step.lines.length, 2)
      const long = step.lines[0].height + step.lines[1].height
      assert.ok(Math.abs(step.perimeter - band(step.lines[0].width, long)) < 1)
      assert.ok(step.strong < step.perimeter, `${step.strong} of ${step.perimeter} px`)
    })

    it('asks for the lines together where that is shorter, an edge two of them share not counted', () => {
      /** @param {number[][]} lines each its left, top, width and height */
      const asked = (lines) =>
        helper.focusPerimeter(
          { w: 1, h: 1 },
          { lines: lines.map(([x, y, w, h]) => ({ x, y, w, h })), single: { w: 400, h: 20 } },
        )
      // Two lines that touch are one box, 200 by 40; that overlap, 200 by 30; apart, they are asked for the single line.
      assert.equal(
        asked([
          [0, 0, 200, 20],
          [0, 20, 200, 20],
        ]),
        band(200, 40),
      )
      assert.equal(
        asked([
          [0, 0, 200, 20],
          [0, 10, 200, 20],
        ]),
        band(200, 30),
      )
      assert.equal(
        asked([
          [0, 0, 200, 20],
          [0, 24, 200, 20],
        ]),
        band(400, 20),
      )
      // Two that touch along half of each: a step, whose outline is as long as its box's and has a corner more each way.
      assert.equal(
        asked([
          [100, 0, 200, 20],
          [0, 20, 200, 20],
        ]),
        band(300, 40),
      )
      // Three, the first meeting the others across 2 px: no pixel counted twice.
      assert.equal(
        asked([
          [98, 0, 100, 20],
          [0, 20, 100, 20],
          [0, 40, 100, 20],
        ]),
        1008,
      )
    })

    it('asks what it always has of a control that is one box', async () => {
      const found = await steps(
        helper.focusStep,
        WHOLE,
        `<p><a href="#x">A link on one line</a></p>
        <p><a href="#x">Hebrew \u05d0\u05d1\u05d2\u05d3</a>\u05d4\u05d5\u05d6\u05d7\u05d8\u05d9, in two parts of one line</p>
        <p><a href="#x">A <span style="margin-inline: 60px">link</span> with <code>others</code> in it</a></p>
        <p><a href="#x" style="display: inline-block; inline-size: 120px">A link that is a block of its own, over several lines</a></p>
        <button style="box-sizing: border-box; inline-size: 100px; block-size: 44px">Go</button>
        <button style="inline-size: 90px">A button over several lines</button>
        <input aria-label="A name"><details><summary>More</summary></details>`,
      )
      assert.equal(found.length, 8)
      assert.equal(found[1].lines.length, 2)
      for (const e of found) {
        assert.equal(e.perimeter, band(e.width, e.height))
      }
      assert.equal(found[4].perimeter, 560)
    })
  })
}
