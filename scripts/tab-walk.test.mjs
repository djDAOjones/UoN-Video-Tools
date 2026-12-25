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
      [
        'a radio group whose second option holds every key, and lets go only as focus is taken off it',
        `<input type="radio" name="g" checked><input type="radio" name="g" onkeydown="event.preventDefault()" onblur="this.onkeydown = null">`,
        0,
        1,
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

    // A script that keeps Tab, as `HOLD` does, or gives focus straight back as it goes; and the stop it holds, if one alone.
    const HOLD = `onkeydown="if (event.key === 'Tab') event.preventDefault()"`
    for (const [name, body, stop] of [
      ['a radio group alone on its page, which keeps Tab and lets the arrows go', `<div ${HOLD}>${radios('g', 'a')}</div>`, 'input:0'],
      ['the one button of a page, which keeps Tab', `<button id="one" ${HOLD}>1</button>`, '#one'],
      ['the one button of a page, which takes focus back as it goes', '<button id="one" onblur="this.focus()">1</button>', '#one'],
      [
        'the one button of a page, whose script keeps Tab before anything else hears of it',
        `<button id="one">1</button><script>document.querySelector('#one').focus(); addEventListener('keydown', (e) => {
          if (e.key !== 'Tab') return
          e.preventDefault()
          e.stopImmediatePropagation()
        }, true)</script>`,
        '#one',
      ],
      [
        'a radio group alone on its page, whose script moves each Tab on to its other option',
        `<div onkeydown="if (event.key !== 'Tab') return
          event.preventDefault()
          this.querySelector('input:not(:focus)').focus()">
        <input type="radio" name="g" checked><input type="radio" name="g"></div>`,
        null,
      ],
      [
        'a radio group alone on its page, whose script sends each Tab to its options in an order of its own',
        `<div data-next="0" onkeydown="if (event.key !== 'Tab') return
          event.preventDefault()
          this.querySelectorAll('input')[this.dataset.next++ % 2].focus()">
        <input type="radio" name="g" id="one" checked><input type="radio" name="g"></div>`,
        null,
      ],
      [
        'a radio group that keeps Tab, whose Escape puts back the option saved and takes focus to it',
        `<div onkeydown="if (event.key === 'Tab') event.preventDefault()
          if (event.key !== 'Escape') return
          const saved = this.querySelector('input')
          saved.checked = true
          saved.focus()">${radios('g', 'b')}</div>`,
        null,
      ],
      [
        'two buttons, the second of which gives focus back to the first as it goes',
        '<button id="one">1</button><button id="two" onblur="document.querySelector(\'#one\').focus()">2</button>',
        null,
      ],
    ]) {
      it(`is held by ${name}`, async () => {
        const { steps, trapped } = await walk(String(body))
        if (stop !== null) assert.equal(steps.at(-1).el, stop)
        assert.equal(trapped, true)
      })
    }

    // The helper asks this only in Firefox, where the end of the page leaves focus on its last control, so it is told that
    // the browser is Firefox; the gate runs Chromium alone.
    for (const [name, body] of [
      [
        'a last button that keeps Tab and sends its page one of its own making',
        `<button>A</button><button id="b">B</button><script>
          addEventListener('keydown', (e) => {
            if (e.key !== 'Tab' || e.target.id !== 'b') return
            e.preventDefault()
            e.stopImmediatePropagation()
            for (const key of ['Shift', 'Tab']) dispatchEvent(new KeyboardEvent('keydown', { key, shiftKey: true }))
          }, true)</script>`,
      ],
      [
        'a last button that keeps Tab and is given the id of the one before it, whose loss of focus goes unheard',
        `<button>A</button><button id="now">B</button><button ${HOLD}>C</button><script>{
          const middle = document.querySelector('#now')
          addEventListener('focusout', (e) => { if (e.target === middle) e.stopImmediatePropagation() }, true)
          addEventListener('keydown', (e) => {
            if (e.target !== middle || e.key !== 'Tab') return
            middle.removeAttribute('id')
            middle.nextElementSibling.id = 'now'
          }, true)
        }</script>`,
      ],
    ]) {
      it(`is held in Firefox by ${name}`, async () => {
        const context = page.context()
        const told = { browserType: () => ({ name: () => 'firefox' }) }
        Object.defineProperty(page, 'context', { configurable: true, value: () => ({ browser: () => told, pages: () => context.pages() }) })
        try {
          const { trapped } = await walk(String(body))
          assert.equal(trapped, true)
        } finally {
          // The page is every test's here.
          Reflect.deleteProperty(page, 'context')
        }
        assert.equal(page.context(), context)
      })
    }

    for (const [name, body] of [
      ['a date, whose parts Tab goes through one by one', '<input type="date" aria-label="Day">'],
      [
        'a field that keeps one Tab, to take what it suggests, and lets the next go',
        '<input aria-label="Town" onkeydown="if (event.key === \'Tab\' && !this.value) { event.preventDefault(); this.value = \'Derby\' }">',
      ],
      [
        'a date in one field, whose script goes through its parts by Tab and then lets go',
        `<input aria-label="Day" value="DD/MM/YYYY" onkeydown="const next = { 0: [3, 5], 3: [6, 10] }[this.selectionStart]
          if (event.key !== 'Tab' || !next) return
          event.preventDefault()
          this.setSelectionRange(...next)" onfocus="this.setSelectionRange(0, 2)">`,
      ],
      [
        'an editor whose Tab indents until Escape is pressed',
        `<textarea aria-label="Code. Press Escape, then Tab, to leave" onkeydown="if (event.key === 'Escape') this.dataset.goes = 'yes'
          if (event.key === 'Tab' && !this.dataset.goes) { event.preventDefault(); this.value += '  ' }"></textarea>`,
      ],
      [
        'a grid of cells that Tab goes through one by one',
        `<div role="grid" tabindex="0" aria-label="Grid" aria-activedescendant="c0" onkeydown="const at = +this.getAttribute('aria-activedescendant').slice(1)
          if (event.key !== 'Tab' || at === 35) return
          event.preventDefault()
          this.setAttribute('aria-activedescendant', 'c' + (at + 1))">${Array.from({ length: 36 }, (_, i) => `<b role="gridcell" id="c${i}">${i}</b>`).join(' ')}</div>`,
      ],
      [
        'a grid that grows as Tab comes to its last cell, and lets go at Escape',
        `<div role="grid" tabindex="0" aria-label="Grid. Press Escape, then Tab, to leave" aria-activedescendant="c0" onkeydown="const at = +this.getAttribute('aria-activedescendant').slice(1)
          if (event.key === 'Escape') this.dataset.goes = 'yes'
          if (event.key !== 'Tab' || this.dataset.goes) return
          event.preventDefault()
          if (at + 1 === this.children.length) this.append(Object.assign(document.createElement('b'), { id: 'c' + (at + 1), textContent: 'New' }))
          this.setAttribute('aria-activedescendant', 'c' + (at + 1))"><b id="c0">0</b><b id="c1">1</b></div>`,
      ],
      [
        'a grid that draws its 36 cells as Tab comes to them and lets go at the last',
        `<div role="grid" tabindex="0" aria-label="Grid" aria-activedescendant="c0" onkeydown="const at = +this.getAttribute('aria-activedescendant').slice(1)
          if (event.key !== 'Tab' || at === 35) return
          event.preventDefault()
          if (at + 1 === this.children.length) this.append(Object.assign(document.createElement('b'), { id: 'c' + (at + 1), textContent: at + 1 }))
          this.setAttribute('aria-activedescendant', 'c' + (at + 1))"><b id="c0">0</b><b id="c1">1</b></div>`,
      ],
      [
        'an editor that Escape leaves for a button with another after it',
        `<button id="edit" hidden>Edit</button><button id="save" hidden>Save</button><textarea aria-label="Code" onkeydown="if (event.key === 'Tab') event.preventDefault()
          if (event.key !== 'Escape') return
          for (const b of document.querySelectorAll('button')) b.hidden = false
          document.querySelector('#edit').focus()
          this.remove()"></textarea>`,
      ],
      [
        // A working page, which the helper before UVT-54 passed.
        'a menu that keeps Tab while it is open, and at Escape goes back to its button, with another after it',
        `<nav onkeydown="const all = [...this.querySelectorAll('button, a')], links = this.querySelector('div')
          if (event.key === 'Escape') { links.hidden = true; all[0].focus() }
          if (event.key !== 'Tab' || links.hidden) return
          event.preventDefault()
          all[(all.indexOf(event.target) + 1) % 4].focus()"><button>Menu</button><button>Search</button><div><a href="#1">1</a> <a href="#2">2</a></div></nav>`,
      ],
      [
        'buttons that keep Tab among them until Escape closes them',
        `<button id="open" hidden>Open</button><div onkeydown="const [a, b] = this.children
          if (event.key === 'Escape') { document.querySelector('#open').hidden = false; document.querySelector('#open').focus(); this.remove() }
          if (event.key !== 'Tab') return
          event.preventDefault()
          ;(event.target === a ? b : a).focus()"><button>Cut</button><button>Copy</button></div>`,
      ],
      [
        'buttons that keep Tab among them until Escape closes them, with many links after',
        `<button id="open" hidden>Open</button><div onkeydown="const [a, b] = this.children
          if (event.key === 'Escape') { for (const e of document.querySelectorAll('[hidden]')) e.hidden = false; document.querySelector('#open').focus(); this.remove() }
          if (event.key !== 'Tab') return
          event.preventDefault()
          ;(event.target === a ? b : a).focus()"><button>Cut</button><button>Copy</button></div><p hidden>${'<a href="#1">1</a> '.repeat(20)}</p>`,
      ],
      [
        'an editor that names another key as its way out',
        `<p>Press Ctrl+M to leave.</p><textarea aria-label="Code" onkeydown="if (event.key === 'Tab') event.preventDefault()"></textarea>`,
      ],
      [
        'a form with a button named as a part of the form is, which sends Tab back to the form once',
        `<form tabindex="0" aria-label="Form"><button name="closest" type="button" onkeydown="if (event.key !== 'Tab' || this.value) return
          event.preventDefault()
          this.value = 'sent'
          this.form.focus()">Close</button></form>`,
      ],
      [
        'a page whose last button sends focus to its first once',
        `${'<button>0</button>'.repeat(30)}<script>{
          let sends = true
          document.querySelector('button:last-of-type').onkeydown = (e) => {
            if (e.key !== 'Tab' || !sends) return
            sends = false
            e.preventDefault()
            document.querySelector('button').focus()
          }
        }</script>`,
      ],
      ['a page that begins on a page in it', `<iframe title="Inside" srcdoc="<button>1</button>"></iframe><button>2</button>`],
      ['a page in a page, with controls of its own', `<iframe title="Inside" srcdoc='${THREE}'></iframe>`],
      ['the one control of a dialog its page’s script keeps modal', scripted('<button>Close</button>')],
      ['a dialog that keeps Tab and does not say it is modal', `<div role="dialog" aria-label="Cookies" ${HOLD}><button>Close</button></div>`],
      ['the one radio group of a dialog that keeps Tab', `<dialog ${HOLD}>${radios('g', 'a')}</dialog>${MODAL}`],
    ]) {
      it(`is not held by ${name}`, async () => {
        const { trapped } = await walk(String(body))
        assert.equal(trapped, false)
      })
    }

    it('counts no control that only a second time round comes to', async () => {
      const { reached, reachable, trapped } = await walk(
        `<input aria-label="Town" onkeydown="if (event.key === 'Tab' && !this.value) { event.preventDefault(); this.value = 'Derby' }"><button>Go</button>`,
      )
      assert.deepEqual({ reached, reachable, trapped }, { reached: 1, reachable: 2, trapped: false })
    })

    it('counts a control as it stood the first time round, though it is gone the second', async () => {
      const { reached, reachable } = await walk(
        `<input aria-label="Town" onkeydown="if (event.key !== 'Tab') return
          if (this.value) document.querySelector('button').hidden = true
          else { event.preventDefault(); this.value = 'Derby' }"><button tabindex="-1">Go</button>`,
      )
      assert.deepEqual({ reached, reachable }, { reached: 1, reachable: 2 })
    })

    it('goes through a form whose fields are named as its own parts are', async () => {
      const { reached } = await walk('<form tabindex="0" aria-label="Labels"><input name="labels" aria-label="Label"></form>')
      assert.equal(reached, 2)
    })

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

    describe('and the focus of a radio group’s options', () => {
      /** Three options, each with an id of its own. @param {string} style @param {string} [more] on the group */
      const group = (style, more = '') => `<style>input:focus { outline: 3px solid black } ${style}</style><div ${more}>${['a', 'b', 'c']
        .map((v) => `<label><input type="radio" name="g" id="${v}" ${v === 'a' ? 'checked' : ''}>${v}</label>`)
        .join('<br>')}</div>`
      /** @param {string} body */
      const seen = async (body) => {
        const { evidence, reached, reachable } = await walk(body)
        const drawn = Object.fromEntries(evidence.map((/** @type {{ el: string, visible: boolean }} */ e) => [e.el, e.visible]))
        return { steps: evidence.length, drawn, reached, reachable }
      }

      it('is looked at on each, those only the arrows reach with them, once', async () => {
        assert.deepEqual(await seen(group('')), { steps: 3, drawn: { '#a': true, '#b': true, '#c': true }, reached: 1, reachable: 1 })
      })

      it('fails where one option alone shows none', async () => {
        const { drawn } = await seen(group('#b:focus { outline: none }'))
        assert.deepEqual(drawn, { '#a': true, '#b': false, '#c': true })
      })

      it('is seen where one option draws it further off than the rest', async () => {
        const { evidence } = await walk(group('#b:focus { outline-offset: 10px } label { margin: 20px; display: inline-block }'))
        const [b] = evidence.filter((/** @type {{ el: string }} */ e) => e.el === '#b')
        assert.ok(b.visible && b.strong >= b.perimeter, JSON.stringify(b))
      })

      it('is seen where one option’s label draws it, outside the label', async () => {
        const { evidence } = await walk(
          group(`#b:focus { outline: none } label { position: relative; margin: 20px; display: inline-block }
            label:nth-of-type(2):focus-within::after { content: ''; position: absolute; inset: -14px; border: 3px solid black }`),
        )
        const [b] = evidence.filter((/** @type {{ el: string }} */ e) => e.el === '#b')
        assert.ok(b.visible && b.strong >= b.perimeter, JSON.stringify(b))
      })

      // The page moves focus alone, and Space chooses.
      const MOVES = `onkeydown="if (event.key !== 'ArrowDown') return
        event.preventDefault()
        const all = [...this.querySelectorAll('input')]
        all[(all.indexOf(event.target) + 1) % 3].focus()"`
      /** Each look at an option, in turn: whether focus showed. @param {string} style @param {string} option */
      const looks = async (style, option) => {
        const { evidence, reached } = await walk(group(style, MOVES))
        assert.equal(reached, 1)
        return evidence.filter((/** @type {{ el: string }} */ e) => e.el === option).map((/** @type {{ visible: boolean }} */ e) => e.visible)
      }

      it('fails where an option shows none until Space chooses it', async () => {
        assert.deepEqual(await looks('#b:focus:not(:checked) { outline: none }', '#b'), [false, true])
      })

      it('fails where the option Tab stopped at shows none as the arrows come back to it', async () => {
        assert.deepEqual(await looks('#a:focus:not(:checked) { outline: none }', '#a'), [true, false])
      })

      // Working pages, which the helper before UVT-54 passed.
      for (const [where, style] of [
        ['close to it', ''],
        ['further off', '.shown { outline-offset: 10px } label { margin: 20px; display: inline-block }'],
      ]) {
        it(`is seen where the arrows show an option’s ${where} before it is chosen, until focus leaves it`, async () => {
          const { evidence } = await walk(
            group(
              `input:focus:not(:checked, .shown) { outline: none } ${style}`,
              `${MOVES.slice(0, -1)}
              document.activeElement.classList.add('shown')" onfocusout="event.target.classList.remove('shown')"`,
            ),
          )
          assert.deepEqual([...new Set(evidence.map((/** @type {{ el: string }} */ e) => e.el))].sort(), ['#a', '#b', '#c'])
          for (const e of evidence) assert.ok(e.visible && e.strong >= e.perimeter, JSON.stringify(e))
        })
      }

      for (const [who, option] of [
        ['any option', 'input'],
        ['one option', '#b'],
      ]) {
        it(`fails where the group’s ground changes with focus and ${who} not chosen shows nothing of its own`, async () => {
          const style = `${option}:focus:not(:checked) { outline: none } div:focus-within { background: navy }`
          assert.deepEqual(await looks(style, '#b'), [false, true])
        })
      }

      it('is enough where two options’ outlines share the gap between them', async () => {
        const { evidence } = await walk(
          group(
            `input { appearance: none; inline-size: 48px; block-size: 48px; margin: 0; display: block; background: silver }
            input:focus { outline: 2px solid black } label { display: block; block-size: 48px; inline-size: 48px; font-size: 0; margin-block-end: 2px } br { display: none }`,
            MOVES,
          ),
        )
        for (const e of evidence) assert.ok(e.visible && e.strong >= e.perimeter, JSON.stringify(e))
      })

      it('is looked at in view, though another group is far below it', async () => {
        const { evidence } = await walk(`${group('', MOVES.replace('.focus()', '.focus({ preventScroll: true })'))}
          <div style="margin-block-start: 1600px">${radios('far', 'a')}</div>`)
        assert.deepEqual(evidence.filter((/** @type {{ hidden: boolean, partly: boolean }} */ e) => e.hidden || e.partly), [])
      })

      for (const [layer, where, covers] of [
        ['transparent', 'over its label', 'nothing'],
        ['white; opacity: 0', 'over its label', 'nothing'],
        ['transparent; border: 1px solid transparent', 'over its label', 'nothing'],
        // Its border is drawn clear of the option.
        ['transparent; border: 1px solid black } span { padding: 12px', 'over its label', 'nothing'],
        ['rgb(0 0 0 / 30%)', 'over its label', 'part'],
        ['white', 'over its label', 'all'],
        ['white', 'in its label, as its face', 'nothing'],
      ]) {
        it(`has ${covers} of it covered by a layer that is ${layer} ${where}`, async () => {
          const { evidence } = await walk(`<style>span, label { position: relative; display: inline-block } i { position: absolute; inset: 0; background: ${layer} }</style>${group('')}
            <script>{
              const label = document.querySelector('#b').parentElement, around = document.createElement('span'), layer = document.createElement('i')
              label.replaceWith(around)
              around.append(label)
              ${String(where).startsWith('in') ? 'label' : 'around'}.append(layer)
            }</script>`)
          assert.deepEqual(
            evidence.map((/** @type {{ el: string, hidden: boolean, partly: boolean }} */ e) => [e.el, e.hidden ? 'all' : e.partly ? 'part' : 'nothing']),
            [['#a', 'nothing'], ['#b', covers], ['#c', 'nothing']],
          )
        })
      }

      // As Tab is pressed on it, what is named "now" goes, and the first option has its name, and focus; it alone shows none.
      const TAKES_NAME = `<style>input:focus { outline: 4px solid black } input#now:focus { outline: none }</style>${radios('g', 'a')}<script>{
        const was = document.querySelector('#now')
        let presses = 0
        was.addEventListener('keydown', (e) => {
          if (e.key !== 'Tab') return
          e.preventDefault()
          if (++presses < +was.dataset.at) return
          was.remove()
          const first = document.querySelector('input')
          first.id = 'now'
          first.focus()
        })
        if (was.matches('dialog')) was.showModal()
        }</script>`
      it('does not stand in for controls that Tab gave no evidence of', async () => {
        const { evidence } = await walk(`<dialog id="now" tabindex="-1" data-at="2">Wait</dialog>${TAKES_NAME}`)
        assert.deepEqual(evidence, [])
      })

      it('is looked at on the option Tab came to, if the walk ended before it was', async () => {
        const { evidence } = await walk(`<button>1</button><button id="now" data-at="1">2</button>${TAKES_NAME}`)
        assert.ok(evidence.some((/** @type {{ el: string, strong: number }} */ e) => e.el === '#now' && e.strong === 0), JSON.stringify(evidence))
      })

      it('fails where only a ring round them all shows, and not which has focus', async () => {
        const [visible] = await looks('#b:focus { outline: none } div:focus-within { outline: 3px solid black }', '#b')
        assert.equal(visible, false)
      })

      it('is looked at on each where the page draws an option again as focus leaves it', async () => {
        const again = `onfocusout="const was = event.target; if (event.relatedTarget === null) was.replaceWith(was.cloneNode())"`
        assert.deepEqual(await seen(group('', again)), { steps: 3, drawn: { '#a': true, '#b': true, '#c': true }, reached: 1, reachable: 1 })
      })
    })
  })
}
