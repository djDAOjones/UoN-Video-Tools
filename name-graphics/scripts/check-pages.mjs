// The built page's language checks (VNG-4), run by check-build.mjs on every pack's build in turn: the parts of the
// switcher the accessibility gate cannot reach, as it serves the neutral build alone (wish VNG-2.1). Each build is
// served from its folder at the base path, as GitHub Pages serves the preview, and driven in the root's Chromium
// (@playwright/test's, the one the gate uses): a choice seeded under the pack's own key is restored, unannounced, and
// one under another pack's key is not; and in each translated language, chosen on the switcher, the note shows while
// its register table is unreviewed (VNG-12), and its link is the pack's `mailto:` (its address, a subject naming the
// page and the language, percent-encoded, no body), the Tab stop after the third button and back, or, where the pack
// has no address, absent. Then the form's fit with real ink (VNG-5), which the core's tests cannot measure, and the
// files the page makes (VNG-6, check-files.mjs), and the styles it offers (VNG-7, check-styles.mjs).

import { readFileSync } from 'node:fs'
import { createServer } from 'node:http'

import { chromium } from '@playwright/test'

import { packIds, readPack } from '../../shared/brand/packs.mjs'
import { graphicProblems } from './check-files.mjs'
import { styleProblems } from './check-styles.mjs'
import { contentType, locate, readBuild } from './serve-files.mjs'

/**
 * A `mailto:` link's address as a mail program reads it, percent escapes decoded; null where they cannot be.
 *
 * @param {string} pathname the link's path, its address as written
 * @returns {string | null} the address decoded, or null
 */
function decoded(pathname) {
  try {
    return decodeURIComponent(pathname)
  } catch {
    return null
  }
}

/**
 * Whether a language's register table (`shared/i18n/tables/name-graphics.<tag>.json`, VNG-12) is unreviewed, so its
 * page shows the machine-translation note, as `src/i18n/register-tables.ts` rules.
 *
 * @param {string} tag the language
 * @returns {boolean} true while a colleague has not reviewed every message
 */
const unreviewed = (tag) =>
  JSON.parse(
    readFileSync(
      new URL(`../../shared/i18n/tables/name-graphics.${tag}.json`, import.meta.url),
      'utf8',
    ),
  ).reviewed !== true

/** The translated languages, each with its name in itself and whether its page shows the note. */
const TRANSLATED = [
  { tag: 'zh-Hans', name: '中文', note: unreviewed('zh-Hans') },
  { tag: 'ms-MY', name: 'Bahasa Malaysia', note: unreviewed('ms-MY') },
]

/** A form's fields by their ids, the name first. */
const FIELDS = ['graphic-name', 'graphic-line-1', 'graphic-line-2', 'graphic-line-3']

/**
 * What is typed into the form, in the fields' order, and the fields it leaves refused, each with words its error must
 * show (VNG-5's criteria): texts that fit in any face of Arial's widths, and one too long in any.
 */
const TYPED = [
  { what: 'a name alone', rows: ['Jo Bell'], refused: {} },
  {
    what: 'three lines',
    rows: ['Jo Bell', 'Lecturer in Film', 'School of Education', 'University'],
    refused: {},
  },
  { what: 'a right-to-left line', rows: ['Jo Bell', 'محاضر في الأفلام'], refused: {} },
  { what: 'a line of Chinese', rows: ['Jo Bell', '电影系讲师'], refused: {} },
  {
    what: 'a long Malay line that fits',
    rows: ['Jo Bell', 'Pensyarah Kanan Jabatan Kejuruteraan Mekanikal'],
    refused: {},
  },
  { what: 'stacked accents on neighbouring lines', rows: ['Jo Bell', 'IȚ', 'iǺ'], refused: {} },
  {
    what: 'an overlong line',
    rows: ['Jo Bell', '', 'Senior Lecturer '.repeat(12)],
    refused: { 'graphic-line-2': 'Lecturer' },
  },
  {
    what: 'an overlong right-to-left line',
    rows: ['Jo Bell', 'محاضر في الأفلام '.repeat(12)],
    refused: { 'graphic-line-1': 'الأفلام' },
  },
  {
    what: 'a letter no typeface has',
    rows: ['Jo \uffff'],
    refused: { 'graphic-name': '\uffff' },
  },
  // U+0378 is unassigned, so no typeface has it, and it is not the character the page compares with.
  { what: 'another no typeface has', rows: ['Jo \u0378'], refused: { 'graphic-name': '\u0378' } },
  // Last, a mark of its own in each field, looked for afterwards wherever the browser keeps things.
  { what: 'a mark in each field', rows: ['Zqname', 'Zqone', 'Zqtwo', 'Zqthree'], refused: {} },
]

/**
 * What is wrong with the form of the page open in `page`: which rows it refuses, by ink the browser measured, and
 * whether anything typed left the form for the browser's stores, the page's address, title or a request.
 *
 * @param {import('@playwright/test').Page} page the built page, just opened
 * @returns {Promise<string[]>} the problems found
 */
async function formProblems(page) {
  /** @type {string[]} */
  const found = []
  /** @type {string[]} */
  const requests = []
  page.on('request', (request) => requests.push(request.url()))
  const before = page.url()
  for (const { what, rows, refused } of TYPED) {
    for (const [n, id] of FIELDS.entries()) await page.locator(`#${id}`).fill(rows[n] ?? '')
    await page.locator('#graphic-line-3').blur()
    /** @type {Record<string, string>} */
    const now = {}
    for (const id of FIELDS) {
      if ((await page.locator(`#${id}`).getAttribute('aria-invalid')) === 'true')
        now[id] = (await page.locator(`#${id}-error-msg`).textContent()) ?? ''
    }
    const wanted = Object.entries(refused)
    if (
      Object.keys(now).join() !== Object.keys(refused).join() ||
      wanted.some(([id, words]) => !now[id]?.includes(words))
    )
      found.push(
        `the form with ${what} refused ${JSON.stringify(now)}, not ${JSON.stringify(refused)}`,
      )
  }
  const kept = await page.evaluate(() =>
    JSON.stringify([
      { ...globalThis.localStorage },
      { ...globalThis.sessionStorage },
      globalThis.document.cookie,
      globalThis.document.title,
    ]),
  )
  if (kept.includes('Zq') || page.url() !== before || requests.length > 0)
    found.push(
      `typing in the form left ${kept} in the browser, ${page.url()} as the address and ${requests.length} request(s)`,
    )
  return found
}

/**
 * Serves the build in `directory` at `base` on a free port of this machine.
 *
 * @param {string} directory the build's folder
 * @param {string} base the base path, starting and ending with "/"
 * @returns {Promise<{ url: string, close: () => Promise<void> }>} the page's address and the way to stop serving it
 */
async function serve(directory, base) {
  const files = readBuild(directory)
  const server = createServer((req, res) => {
    const url = new URL(req.url ?? '/', 'http://localhost')
    const found = locate(files, base, url.pathname, url.search)
    const body = found?.file === undefined ? undefined : files.get(found.file)
    if (found?.redirect) res.writeHead(301, { location: found.redirect }).end()
    else if (found?.file !== undefined && body !== undefined)
      res.writeHead(200, { 'content-type': contentType(found.file) }).end(body)
    else res.writeHead(404).end()
  })
  await /** @type {Promise<void>} */ (
    new Promise((listening, failed) => {
      server.once('error', failed)
      server.listen(0, '127.0.0.1', () => listening(undefined))
    })
  )
  const address = /** @type {import('node:net').AddressInfo} */ (server.address())
  return {
    url: `http://127.0.0.1:${address.port}${base}`,
    close: () => new Promise((done) => server.close(() => done(undefined))),
  }
}

/**
 * What is wrong with the built page in `directory` for the pack `pack`, one line each: its remembered language and its
 * machine-translation note's link, its form's fit in real ink, and the files it makes, checked in a browser.
 *
 * @param {string} directory the build's folder
 * @param {string} base the base path it was built for
 * @param {string} pack the brand pack it was built for
 * @param {import('@playwright/test').Browser} browser the browser to drive it in
 * @param {string} [brands] the packs' folder
 * @returns {Promise<string[]>} the problems found
 */
export async function pageProblems(directory, base, pack, browser, brands) {
  const { languageKey, translationFeedback } = readPack(pack, brands)
  const { url, close } = await serve(directory, base)
  /** @type {string[]} */
  const found = []
  /** A fresh page, its store empty, or holding `tag` under `key` before the page's script runs. @param {string} [key] @param {string} [tag] */
  const fresh = async (key, tag) => {
    const context = await browser.newContext()
    // A script of the page's own origin, run before the page's: the store holding the choice as a reader left it.
    if (key !== undefined)
      await context.addInitScript({
        content: `localStorage.setItem(${JSON.stringify(key)}, ${JSON.stringify(tag ?? '')})`,
      })
    const page = await context.newPage()
    await page.goto(url)
    await page.locator('#main').waitFor()
    return { page, done: () => context.close() }
  }
  /** The page's language, the language its switcher marks shown, and its status's words. @param {import('@playwright/test').Page} page */
  const shown = async (page) => ({
    lang: await page.locator('html').getAttribute('lang'),
    current: await page.locator('header [aria-current="true"]').getAttribute('lang'),
    status: await page.locator('header').getByRole('status').textContent(),
  })
  try {
    // A choice remembered under the pack's own key: restored before the first render, said by nothing.
    {
      const { page, done } = await fresh(languageKey, 'ms-MY')
      const now = await shown(page)
      if (now.lang !== 'ms-MY' || now.current !== 'ms-MY' || now.status !== '') {
        found.push(
          `a choice of ms-MY under ${languageKey} opened the page as ${JSON.stringify(now)}, not restored in silence`,
        )
      }
      await done()
    }
    // One remembered under another pack's key is that pack's pages' alone.
    for (const id of packIds(brands).filter((other) => other !== pack)) {
      const key = readPack(id, brands).languageKey
      if (key === languageKey) continue
      const { page, done } = await fresh(key, 'zh-Hans')
      const now = await shown(page)
      if (now.lang !== 'en-GB')
        found.push(`a choice of zh-Hans under ${id}'s key ${key} opened the page in ${now.lang}`)
      await done()
    }
    // Each translation, chosen on the switcher: the choice stored under the pack's key and restored when the page opens
    // again; its note, and the note's link where the pack has an address, reached by Tab from the top of the page.
    for (const { tag, name, note } of TRANSLATED) {
      const { page, done } = await fresh()
      try {
        const title = await page.title()
        await page.getByRole('button', { name }).click()
        const now = await shown(page)
        if (now.lang !== tag) found.push(`pressing ${name} showed the page in ${now.lang}`)
        const stored = await page.evaluate(
          (key) => globalThis.localStorage.getItem(key),
          languageKey,
        )
        await page.reload()
        await page.locator('#main').waitFor()
        const again = await shown(page)
        if (stored !== tag || again.lang !== tag || again.status !== '') {
          found.push(
            `pressing ${name} stored ${JSON.stringify(stored)} under ${languageKey}, and the page opened again as ${JSON.stringify(again)}`,
          )
        }
        const notes = await page.locator('main .notification').count()
        if (notes !== (note ? 1 : 0))
          found.push(
            `the ${tag} page shows ${notes} machine-translation note(s), not ${note ? 1 : 0}`,
          )
        const links = page.locator('main .notification a')
        const count = await links.count()
        const href = count === 1 ? ((await links.first().getAttribute('href')) ?? '') : null
        if ((translationFeedback === null || !note) && count !== 0)
          found.push(
            `the ${tag} note has ${count} link(s), though the pack has no address or the page no note`,
          )
        if (note && translationFeedback !== null && href === null)
          found.push(`the ${tag} note has ${count} link(s), not the one to ${translationFeedback}`)
        if (translationFeedback !== null && href !== null) {
          const want = `mailto:${translationFeedback.replaceAll('%', '%25')}?subject=${encodeURIComponent(`${title} translation: ${name}`)}`
          const mail = URL.canParse(href) ? new URL(href) : null
          if (
            href !== want ||
            decoded(mail?.pathname ?? '') !== translationFeedback ||
            [...(mail?.searchParams.keys() ?? [])].join() !== 'subject'
          ) {
            found.push(
              `the ${tag} note's link is ${href}, not ${want}: the pack's address, an encoded subject, no body`,
            )
          }
        }
        // From the top of the page: the skip link, the three buttons, then the note's link where there is one; and
        // Shift+Tab back to the third button. Each stop named by its link's address or its button's text.
        const stop = async () =>
          (await page.locator(':focus').getAttribute('href')) ??
          (await page.locator(':focus').textContent())
        /** @type {(string | null)[]} */
        const walk = []
        for (let n = 0; n < (href === null ? 4 : 5); n += 1) {
          await page.keyboard.press('Tab')
          walk.push(await stop())
        }
        if (href !== null) {
          await page.keyboard.press('Shift+Tab')
          walk.push(await stop())
        }
        const names = ['English', '中文', 'Bahasa Malaysia']
        const want = ['#main', ...names, ...(href === null ? [] : [href, names[2]])]
        if (JSON.stringify(walk) !== JSON.stringify(want)) {
          found.push(
            `in ${tag}, Tab from the top reached ${JSON.stringify(walk)}, not ${JSON.stringify(want)}`,
          )
        }
      } finally {
        await done()
      }
    }
    const { page, done } = await fresh()
    found.push(...(await formProblems(page)))
    await done()
    found.push(...(await styleProblems(fresh, pack)))
    found.push(...(await graphicProblems(fresh, pack)))
  } finally {
    await close()
  }
  return found
}

/**
 * The browser the checks drive: the root's Chromium, the gate's own.
 *
 * @returns {Promise<import('@playwright/test').Browser>} the launched browser, for the caller to close
 */
export function launchBrowser() {
  return chromium.launch()
}
