// The styles the built page offers (VNG-7), run by check-pages.mjs on every pack's build in turn: the pack's own first and
// then the neutral ones, each once, the page opening on the first; or, where there is one, its name said and nothing to
// choose. Where there is a choice: a row that fits one style and not another is named at its field, and said, when the
// narrower is chosen, and put right by the other; and a file made in one style is put away by choosing another. Where a
// style draws the pack's logo: the preview is drawn with it; and with a logo that does not load, nothing is made in that
// style, the page says so, and a style without a logo is still made.

/** The source's own data, read as Node reads TypeScript, its types stripped. @param {string} path */
const source = (path) => import(new URL(`../${path}`, import.meta.url).href)
const { NEUTRAL_STYLES } = await source('../shared/brand/neutral/styles.ts')
const { OUTPUT_SIZES } = await source('src/config/output.ts')
const { enGB } = await source('src/i18n/en-GB.ts')

/** How long the page may take over anything but making a file, on a busy machine. */
const PAGE_MILLISECONDS = 15_000
/** How long between two looks at a picture still to be drawn. */
const LOOK_MILLISECONDS = 100
/** How long a still may take to be made on a busy machine. */
const MAKING_MILLISECONDS = 120_000
/** A last word of a row, the one named when the row is too long. */
const LAST_WORD = 'MMMMM'
/** What starts the address a logo's picture is made from (`src/ui/brand.ts`). */
const LOGO_ADDRESS = 'data:image/svg+xml,'

/**
 * A row of capital M, the widest letter, too long for the narrower of two styles and clear of the wider's bound. An M is
 * five sixths of the type's size across in Arial and the faces of its widths.
 *
 * @param {{ textStartPx: number, inkRightPx: number, line: { sizePx: number } }[]} styles two styles
 * @returns {string} the row
 */
function between(styles) {
  const rooms = styles.map(({ textStartPx, inkRightPx }) => inkRightPx - textStartPx)
  const middle = (Math.min(...rooms) + Math.max(...rooms)) / 2
  return 'M'.repeat(Math.round(middle / ((styles[0]?.line.sizePx ?? 1) * (5 / 6))))
}

/**
 * What is wrong with the styles the built page offers.
 *
 * @param {() => Promise<{ page: import('@playwright/test').Page, done: () => Promise<void> }>} fresh opens the built page anew, in English
 * @param {string} pack the brand pack it was built for
 * @returns {Promise<string[]>} the problems found
 */
export async function styleProblems(fresh, pack) {
  /** @type {string[]} */
  const found = []
  const { OWN_STYLES } = await source(`../shared/brand/${pack}/styles.ts`)
  const styles = [...OWN_STYLES, ...NEUTRAL_STYLES]
  /** @param {{ id: string }} style @returns {string} */
  const nameOf = ({ id }) => enGB.form.styles[id]
  const { make: making, preview } = enGB.graphic
  /** @param {import('@playwright/test').Page} page */
  const parts = (page) => ({
    options: page.locator('.choice-style button'),
    /** @param {{ id: string }} style */
    choose: (style) => page.getByRole('button', { name: nameOf(style), exact: true }).click(),
    make: page.getByRole('button', { name: making.start, exact: true }),
    save: page.locator('.make a[download]'),
    said: page.locator('.make [role="status"]'),
    canvas: page.locator('.preview-frame canvas'),
    instead: page.locator('.preview-frame > p'),
    line: page.locator('#graphic-line-1'),
    lineSaid: page.locator('section:has(> #step-words) > [role="status"]'),
  })
  /** One pixel of the preview, by its place in the native frame. @param {import('@playwright/test').Locator} canvas @param {number} x @param {number} y @returns {Promise<number[]>} */
  const pixel = (canvas, x, y) =>
    canvas.evaluate(
      (/** @type {any} */ element, { x, y, nativeWidth }) => {
        const scale = element.width / nativeWidth
        return [...element.getContext('2d').getImageData(Math.round(x * scale), Math.round(y * scale), 1, 1).data]
      },
      { x, y, nativeWidth: OUTPUT_SIZES.uhd.width },
    )

  const { page, done } = await fresh()
  try {
    const { options, choose, make, save, said, canvas, line, lineSaid } = parts(page)
    const offered = await options.allTextContents()
    const chosen = await page.locator('.choice-style button[aria-current="true"]').allTextContents()
    const names = styles.map(nameOf)
    if (styles.length === 1) {
      const only = enGB.form.style.only.replace('{style}', names[0] ?? '')
      if (offered.length > 0 || (await page.getByText(only, { exact: true }).count()) !== 1) found.push(`the page offers ${JSON.stringify(offered)}, not the words "${only}"`)
    } else if (JSON.stringify(offered) !== JSON.stringify(names) || JSON.stringify(chosen) !== JSON.stringify(names.slice(0, 1)))
      found.push(`the page offers ${JSON.stringify(offered)} and opens on ${JSON.stringify(chosen)}, not ${JSON.stringify(names)} and the first`)

    await page.locator('#graphic-name').fill('Jo Bell')
    for (const style of styles) {
      if (styles.length > 1) await choose(style)
      await canvas.waitFor({ timeout: PAGE_MILLISECONDS })
      const alternative = await page.locator('.preview-frame + p').textContent()
      if (!alternative?.includes(nameOf(style))) found.push(`the preview in ${nameOf(style)} says "${alternative}"`)
      if (style.logo === undefined) continue
      // The logo's square: opaque in the corner, and the colour behind it somewhere across its middle row.
      const { box, behind } = style.logo
      // The canvas is there before the logo is: it is waited for, and what is there in the end is judged.
      let corner = await pixel(canvas, box.leftPx + 8, box.topPx + 8)
      for (let n = 0; n < PAGE_MILLISECONDS / LOOK_MILLISECONDS && corner[3] === 0; n += 1) {
        await page.waitForTimeout(LOOK_MILLISECONDS)
        corner = await pixel(canvas, box.leftPx + 8, box.topPx + 8)
      }
      if (corner.join() !== '255,255,255,255') found.push(`the preview in ${nameOf(style)} has ${corner.join()} in its logo's corner, not opaque white`)
      const row = await Promise.all(Array.from({ length: 24 }, (_, n) => pixel(canvas, box.leftPx + (box.widthPx * (n + 0.5)) / 24, box.topPx + box.heightPx / 2)))
      const wanted = [1, 3, 5].map((at) => Number.parseInt(behind.slice(at, at + 2), 16))
      if (!row.some((one) => one.join() === [...wanted, 255].join())) found.push(`the preview in ${nameOf(style)} shows no ${behind} across its logo`)
    }

    // Two styles of different widths: the words fitted again as each is chosen.
    const byRoom = [...styles].sort((one, other) => one.inkRightPx - one.textStartPx - (other.inkRightPx - other.textStartPx))
    const [narrow, wide] = [byRoom[0], byRoom.at(-1)]
    if (narrow.inkRightPx - narrow.textStartPx < wide.inkRightPx - wide.textStartPx) {
      const refused = async () => (await line.getAttribute('aria-invalid')) === 'true'
      await choose(wide)
      await line.fill(between([narrow, wide]))
      if ((await canvas.count()) !== 1) found.push(`a row meant to fit ${nameOf(wide)} did not`)
      // Pressed as a screen reader or a voice command presses it, straight from the row: no pointer has taken the focus first.
      const press = (/** @type {{ id: string }} */ style) => page.getByRole('button', { name: nameOf(style), exact: true }).evaluate((/** @type {any} */ button) => button.click())
      await press(narrow)
      const error = (await page.locator('#graphic-line-1-error-msg').textContent()) ?? ''
      const news = (await lineSaid.textContent()) ?? ''
      if (!(await refused()) || error === '' || !news.includes(error)) found.push(`choosing ${nameOf(narrow)} left a row too long for it with the error "${error}", saying "${news}"`)
      if ((await canvas.count()) !== 0) found.push(`${nameOf(narrow)} shows a graphic whose row does not fit`)
      await choose(wide)
      if ((await refused()) || (await lineSaid.textContent()) !== '' || (await canvas.count()) !== 1) found.push(`choosing ${nameOf(wide)} again did not put the row right`)
      // A problem said, put right by typing, and brought back by the press itself with the same word over: said again, once,
      // with its field's name.
      const row = await line.inputValue()
      await line.fill(`${row} ${LAST_WORD}`)
      await line.blur()
      if (!(await refused())) found.push(`a row meant to be too long for ${nameOf(wide)} was not`)
      await line.fill(`${row.slice(LAST_WORD.length)} ${LAST_WORD}`)
      if ((await refused()) || (await canvas.count()) !== 1) found.push(`a row put right in ${nameOf(wide)} is still refused`)
      await press(narrow)
      const back = (await page.locator('#graphic-line-1-error-msg').textContent()) ?? ''
      const wanted = enGB.form.problems.said.replace('{field}', enGB.form.lines.label.replace('{number}', '1')).replace('{problem}', back)
      if (!(await refused()) || back === '' || (await lineSaid.textContent()) !== wanted) found.push(`a row put right, then too long again for ${nameOf(narrow)}, says "${await lineSaid.textContent()}", not "${wanted}"`)
      await choose(wide)
      await line.fill(row)
      // A finished file is of the style it was made in, and goes though the other style can make none of these words.
      await page.getByRole('button', { name: enGB.form.output.still, exact: true }).click()
      await make.click()
      await save.waitFor({ timeout: MAKING_MILLISECONDS })
      await choose(wide)
      if ((await save.count()) !== 1) found.push('choosing the style already chosen put its file away')
      await choose(narrow)
      if ((await save.count()) !== 0 || (await said.textContent()) !== making.again) found.push(`a file made in ${nameOf(wide)} is still offered in ${nameOf(narrow)}, or not said: "${await said.textContent()}"`)
    }
  } finally {
    await done()
  }

  const withLogo = styles.find(({ logo }) => logo !== undefined)
  const without = styles.find(({ logo }) => logo === undefined)
  if (withLogo === undefined) return found
  const { page: broken, done: end } = await fresh()
  try {
    // Its text spoilt on the way to the browser, which refuses it as it would any file that is no picture.
    await broken.addInitScript((address) => {
      const picture = /** @type {any} */ (globalThis).HTMLImageElement.prototype
      const src = /** @type {any} */ (Object.getOwnPropertyDescriptor(picture, 'src'))
      Object.defineProperty(picture, 'src', { ...src, set(/** @type {string} */ given) { src.set.call(this, given.startsWith(address) ? `${address}broken` : given) } })
    }, LOGO_ADDRESS)
    await broken.reload()
    const { choose, make, save, said, canvas, instead, lineSaid } = parts(broken)
    await instead.filter({ hasText: preview.noLogo }).waitFor({ timeout: PAGE_MILLISECONDS }).catch(() => found.push('a logo that does not load is not said as the page opens'))
    if ((await lineSaid.textContent()) !== preview.noLogo) found.push(`a logo that does not load is shown and not said: "${await lineSaid.textContent()}"`)
    await broken.locator('#graphic-name').fill('Jo Bell')
    for (const output of [enGB.form.output.video, enGB.form.output.still]) {
      await broken.getByRole('button', { name: output, exact: true }).click()
      await make.click()
      await said.filter({ hasText: preview.noLogo }).waitFor({ timeout: PAGE_MILLISECONDS }).catch(() => undefined)
      if ((await said.textContent()) !== preview.noLogo || (await save.count()) !== 0 || (await canvas.count()) !== 0)
        found.push(`with no logo, ${output} in ${nameOf(withLogo)} says "${await said.textContent()}", with ${await save.count()} file(s) and ${await canvas.count()} preview(s)`)
    }
    await choose(without)
    await canvas.waitFor({ timeout: PAGE_MILLISECONDS })
    if ((await said.textContent()) !== '') found.push(`with no logo, ${nameOf(without)} still says "${await said.textContent()}"`)
    await make.click()
    await save.waitFor({ timeout: MAKING_MILLISECONDS }).catch(() => found.push(`with no logo, ${nameOf(without)} cannot be made`))
    await choose(withLogo)
    if ((await lineSaid.textContent()) !== preview.noLogo) found.push(`choosing ${nameOf(withLogo)} with no logo says "${await lineSaid.textContent()}"`)
  } finally {
    await end()
  }
  return found
}
