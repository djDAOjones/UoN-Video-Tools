/**
 * What the accessibility pack's Tab walk asks of a page (WCAG 2.2's 2.1.1), in each copy of its helper (UVT-50).
 *
 * The walk counted the controls behind an open modal dialog, which the browser keeps Tab from, and each option of a
 * radio group, which is one stop. Both are corrected, and each real fault beside them must still fail.
 */

import assert from 'node:assert/strict'
import { join } from 'node:path'
import { after, before, describe, it } from 'node:test'
import { fileURLToPath, pathToFileURL } from 'node:url'

import { chromium } from 'playwright-core'

const ROOT = fileURLToPath(new URL('..', import.meta.url))

/** @type {import('playwright-core').Browser} */
let browser
/** @type {import('playwright-core').Page} */
let page

before(async () => {
  browser = await chromium.launch()
  page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
})
after(() => browser?.close())

const BEHIND = '<button id="behind">Behind</button><a href="#x">A link behind</a>'
const THREE = '<button id="one">1</button><button id="two">2</button><button id="three">3</button>'
// A control that shows and works by pointer, taken out of Tab's way.
const SKIPPED = '<button id="skipped" tabindex="-1">Skipped</button>'
const MODAL = '<script>document.querySelector("dialog").showModal()</script>'
/** A dialog kept modal by its page's script, as Carbon's is. @param {string} controls @param {string} after */
const scripted = (controls, after = '') => `${BEHIND}
  <div role="dialog" aria-modal="true" aria-label="Kept">${controls}</div>${after}
  <script>{
    const dialog = document.querySelector('[role=dialog]'), all = [...dialog.querySelectorAll('button:not([tabindex])')]
    all[0].focus()
    dialog.addEventListener('keydown', (e) => {
      if (e.key !== 'Tab') return
      e.preventDefault()
      all[(all.indexOf(document.activeElement) + 1) % all.length].focus()
    })
  }</script>`
/** @param {string} name @param {string} [on] the option checked @param {string} [more] each option's other attributes */
const radios = (name, on = '', more = '') =>
  ['a', 'b', 'c']
    .map(
      (v) =>
        `<label><input type="radio" name="${name}" value="${v}" ${v === on ? 'checked' : ''} ${more}>${v}</label>`,
    )
    .join('')

for (const tool of ['', 'finisher', 'name-graphics', 're-schools']) {
  describe(`the Tab walk, ${tool || 'the root'}`, () => {
    /** @type {any} */
    let helper
    before(async () => {
      // The helper reads its own project's records as it loads.
      const was = process.env.A11Y_ROOT
      process.env.A11Y_ROOT = join(ROOT, tool)
      helper = await import(pathToFileURL(join(ROOT, tool, 'tests/a11y/helpers.ts')).href)
      if (was === undefined) delete process.env.A11Y_ROOT
      else process.env.A11Y_ROOT = was
    })
    /** @param {string} body */
    const walk = async (body) => {
      await page.setContent(
        `<!doctype html><html lang="en"><title>Tab</title><body>${body}</body></html>`,
      )
      return helper.tabWalk(page)
    }

    for (const [name, body, count] of [
      ['the controls of a page with no dialog', `${BEHIND}${THREE}`, 5],
      ['a modal dialog’s controls alone', `${BEHIND}<dialog>${THREE}</dialog>${MODAL}`, 3],
      [
        'them all, where the dialog opens on its last',
        `${BEHIND}<dialog>${THREE.replace('"three"', '"three" autofocus')}</dialog>${MODAL}`,
        3,
      ],
      [
        'them all, where it opens on its heading',
        `${BEHIND}<dialog><h2 tabindex="-1" autofocus>Kept</h2>${THREE}</dialog>${MODAL}`,
        3,
      ],
      [
        'the one control of a modal dialog',
        `${BEHIND}<dialog><button>Close</button></dialog>${MODAL}`,
        1,
      ],
      ['those of a dialog its page’s script keeps modal', scripted(THREE), 3],
      ['a radio group as one stop, with none checked', `${THREE}${radios('g')}`, 4],
      ['a radio group as one stop, on the one checked', `${radios('g', 'b')}${THREE}`, 4],
      ['two radio groups as two', `${radios('g', 'c')}${radios('h')}`, 2],
      [
        'one name in two forms as two',
        `<form>${radios('g')}</form><form>${radios('g', 'a')}</form>`,
        2,
      ],
      ['radios with no name as one each', '<input type="radio"><input type="radio" name="">', 2],
      [
        'a radio group whose arrows its page’s script moves itself',
        `${radios('g')}<script>{
          const all = [...document.querySelectorAll('input')]
          for (const e of all) e.onkeydown = (k) => {
            if (k.key !== 'ArrowDown') return
            k.preventDefault()
            all[(all.indexOf(e) + 1) % 3].focus()
          }
        }</script>`,
        1,
      ],
      [
        'a control the page replaces as focus moves on',
        `<a id="guide" href="#x">Guide</a><a href="#y">Copy</a>
        <button onfocus="for (const e of document.querySelectorAll('a')) e.replaceWith(e.cloneNode(true))">Save</button>`,
        3,
      ],
      [
        'a page whose fieldset is locked, a box that scrolls beside it',
        `<fieldset disabled><legend>Title</legend><input type="checkbox" aria-label="Add a title">${radios('g', 'a')}
        <button tabindex="0">Presets</button></fieldset>
        <pre style="block-size: 2em; overflow: auto">Reading\nEncoding\nSaving</pre><button>Cancel</button>`,
        1,
      ],
      [
        'a radio group whose choice its page keeps itself, a frame late',
        `${radios('g', 'a')}<script>{
          const all = [...document.querySelectorAll('input')]
          let kept = all[0]
          for (const e of all) e.onchange = () => {
            const next = e
            kept.checked = true
            requestAnimationFrame(() => { kept = next; kept.checked = true })
          }
        }</script>`,
        1,
      ],
      [
        'a radio group its page says is locked, whose choice stays',
        `<div role="radiogroup" aria-disabled="true" onclick="event.preventDefault()">${radios('g', 'a')}</div>`,
        1,
      ],
      [
        'a radio group in a modal dialog',
        `${radios('h')}<dialog>${radios('g', 'b')}${THREE}</dialog>${MODAL}`,
        4,
      ],
    ]) {
      it(`passes ${name}`, async () => {
        const { reached, reachable, trapped } = await walk(String(body))
        assert.deepEqual(
          { reached, reachable, trapped },
          { reached: count, reachable: count, trapped: false },
        )
      })
    }

    for (const [name, body, reached, reachable] of [
      ['a control Tab cannot reach on a page with no dialog', `${THREE}${SKIPPED}`, 3, 4],
      [
        'one beside a dialog that is open and not modal',
        `${SKIPPED}<dialog open>${THREE}</dialog>`,
        3,
        4,
      ],
      ['one inside a modal dialog', `${BEHIND}<dialog>${THREE}${SKIPPED}</dialog>${MODAL}`, 3, 4],
      ['one inside a dialog its page’s script keeps modal', scripted(`${THREE}${SKIPPED}`), 3, 4],
      [
        'one inside a modal dialog where Tab also stops at a box that scrolls, which is no control',
        `<dialog>${THREE}${SKIPPED}
        <div style="block-size: 30px; overflow: auto"><p style="block-size: 90px">Long</p></div></dialog>${MODAL}`,
        3,
        4,
      ],
      [
        'a modal dialog with no control, the page behind it out of reach',
        `${THREE}<dialog>Wait</dialog>${MODAL}`,
        0,
        3,
      ],
      [
        'one behind a dialog that says it is modal and lets Tab out',
        `${BEHIND}${SKIPPED}<div role="dialog" aria-modal="true">${THREE}</div>`,
        5,
        6,
      ],
      [
        'a radio group whose arrows are stopped, its other options out of reach',
        `${THREE}${radios('g', 'a', 'onkeydown="if (event.key !== \'Tab\') event.preventDefault()"')}`,
        3,
        4,
      ],
      [
        'a radio group whose arrows its page’s script moves past one option',
        `<div onkeydown="if (event.key.startsWith('Arrow')) {
          event.preventDefault()
          const [a, b] = this.querySelectorAll('input')
          const next = event.target === a ? b : a
          next.focus()
          next.click()
        }">${radios('g', 'a')}</div>`,
        0,
        1,
      ],
      [
        'a radio group whose arrows go to and fro between two of its three options',
        `<div onkeydown="if ((event.target.value === 'a' ? /Arrow(Up|Left)/ : /Arrow(Down|Right)/).test(event.key)) event.preventDefault()">
        ${radios('g', 'a')}</div>`,
        0,
        1,
      ],
      [
        'a radio group whose arrows move the choice in another form, of the same name',
        `<div onkeydown="if (event.key.startsWith('Arrow')) {
          event.preventDefault()
          const next = this.querySelector('input:not(:checked)')
          next.focus()
          next.click()
        }"><form>${radios('g', 'a')}</form><form>${radios('g', 'a')}</form></div>`,
        0,
        2,
      ],
      [
        'a radio group whose arrows cannot go back to the option it began on',
        `<div onkeydown="if (event.key.startsWith('Arrow') && this.querySelector('[value=b]').checked) event.preventDefault()">
        <input type="radio" name="m" value="a" checked><input type="radio" name="m" value="b"></div>${THREE}`,
        3,
        4,
      ],
      [
        'a radio group whose choice only a pointer can change',
        `<form data-on="a" onchange="this.elements.g.value = this.dataset.on">${radios('g', 'a')}</form>${THREE}`,
        3,
        4,
      ],
      [
        'a radio group whose arrows stop once its second option is chosen',
        `<div onkeydown="if ((this.querySelector('input').checked ? /Arrow(Up|Left)/ : /Arrow(Down|Right)/).test(event.key)) event.preventDefault()">
        ${radios('g', 'a')}</div>`,
        0,
        1,
      ],
      [
        'a radio group whose arrows are stopped, the option Tab reached since replaced',
        `<div onkeydown="if (event.key.startsWith('Arrow')) event.preventDefault()">${radios('g', 'a')}</div>
        <button onfocus="const on = document.querySelector('input'); on.replaceWith(on.cloneNode())">Save</button>`,
        1,
        2,
      ],
      [
        'one behind a dialog that says it is modal, holds focus as it opens and lets Tab out at its end',
        `${BEHIND}${SKIPPED}<div role="dialog" aria-modal="true" tabindex="-1" id="d"><button>Close</button></div>
        <script>document.querySelector('#d').focus()</script>`,
        3,
        4,
      ],
      ['a radio group skipped whole', `${THREE}${radios('g', '', 'tabindex="-1"')}`, 3, 4],
      [
        'one of two radio groups skipped',
        `${radios('g')}${radios('h', 'b', 'tabindex="-1"')}`,
        1,
        2,
      ],
    ]) {
      it(`fails ${name}`, async () => {
        const walked = await walk(String(body))
        assert.deepEqual([walked.reached, walked.reachable], [reached, reachable])
      })
    }

    it('stops at the option that is checked', async () => {
      const { steps } = await walk(radios('g', 'b'))
      assert.deepEqual(
        steps.map((/** @type {{ el: string }} */ e) => e.el),
        ['input:1', ''],
      )
    })

    it('leaves each radio group on the option it had', async () => {
      await walk(`${radios('g', 'b')}${radios('h')}`)
      assert.equal(await page.evaluate('document.activeElement.type'), 'radio')
      assert.equal(await page.locator('input:checked').count(), 1)
      assert.equal(await page.locator('label:nth-of-type(2) input').isChecked(), true)
      await walk(`<input id="was" type="radio" name="g" disabled checked>${radios('g')}`)
      assert.equal(await page.locator('#was').isChecked(), true)
    })

    it('takes the focus evidence of every control of a dialog, the one it opens on with them', async () => {
      const { evidence } = await walk(`${BEHIND}<dialog>${THREE}</dialog>${MODAL}`)
      assert.deepEqual(evidence.map((/** @type {{ el: string }} */ e) => e.el).sort(), [
        '#one',
        '#three',
        '#two',
      ])
    })
  })
}
