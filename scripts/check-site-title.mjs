// A staged page's title, read from its head (UVT-10): the deploy workflow runs
// this on each of the Finisher's editions in the gathered site, so a folder
// holding the other edition, or a stale copy, stops the run before the upload.
//
// It reads only the plain head Vite writes, and fails closed on anything else:
// a full HTML parser would be a dependency, and a partial one can be steered to
// a title the browser never shows. The page's bytes must be UTF-8, as its head
// declares first: it may open with one byte-order mark, then `<!doctype html>`;
// then, with ASCII whitespace between, `<html>` and an explicit `<head>`, each
// with well-formed attributes, whose first tag is `<meta charset="utf-8">`, its
// value quoted, within the page's first 1,024 bytes, where a browser looks for it; then,
// before the title, no escape character and only `<meta>`, `<link>` and `<base>`, `<style>` with its text, and `<script>`
// with its text, which may not hold `<!--`, each raw element closed by a bare
// end tag. The title is the text up to
// `</title>`, which may hold no character reference, its ASCII whitespace
// collapsed and trimmed. Anything else before the title — a comment, other
// text, any other tag, an end tag, a template — means no title: a false alarm
// on an unusual page, never a false pass.
import { Buffer } from 'node:buffer'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { TextDecoder } from 'node:util'
import { fileURLToPath } from 'node:url'

/** The tags allowed in the head before its title, with no content of their own. */
const VOID = new Set(['meta', 'link', 'base'])

/** The tags allowed in the head before its title whose content is text up to their own end tag. */
const RAW = new Set(['script', 'style'])

/** ASCII whitespace, the only whitespace HTML strips and collapses in a title. */
const SPACE = /[\t\n\f\r ]+/g

/**
 * The index after a start tag's attributes and its `>`, the attributes read
 * as HTML reads them (a quote opens a value only after `=`), or -1 when they
 * are not well formed: a quote, `<` or `=` in a name, a quote, `<`, `=` or a
 * backtick in an unquoted value, or a tag that never closes.
 *
 * @param {string} html the page
 * @param {number} from the index just after the tag's name
 * @returns {number} the index after the tag, or -1
 */
function tagEnd(html, from) {
  let i = from
  const space = () => {
    while (i < html.length && /[\t\n\f\r ]/.test(html[i])) i += 1
  }
  for (;;) {
    space()
    if (i >= html.length) return -1
    if (html[i] === '>') return i + 1
    if (html[i] === '/') {
      i += 1
      continue
    }
    const name = /^[^\t\n\f\r />=]+/.exec(html.slice(i))?.[0] ?? ''
    if (!name || /["'<]/.test(name)) return -1
    i += name.length
    space()
    if (html[i] !== '=') continue
    i += 1
    space()
    const quote = html[i]
    if (quote === '"' || quote === "'") {
      const close = html.indexOf(quote, i + 1)
      if (close === -1) return -1
      i = close + 1
      continue
    }
    const value = /^[^\t\n\f\r >]+/.exec(html.slice(i))?.[0] ?? ''
    if (!value || /["'<=`]/.test(value)) return -1
    i += value.length
  }
}

/**
 * The title of a page whose head has the plain shape Vite writes, or null for
 * any other page.
 *
 * @param {string} html the page
 * @returns {string | null} the head's title, its ASCII whitespace collapsed and trimmed
 */
export function headTitle(html) {
  let i = html.startsWith('\ufeff') ? 1 : 0
  const space = () => {
    while (i < html.length && /[\t\n\f\r ]/.test(html[i])) i += 1
  }
  /** The start tag at `i` with its name lower-cased, `i` moved past it; null when there is none or it is not well formed. */
  const startTag = () => {
    const m = /^<([a-zA-Z][a-zA-Z0-9]*)(?=[\t\n\f\r />])/.exec(html.slice(i, i + 32))
    if (!m) return null
    const end = tagEnd(html, i + m[0].length)
    if (end === -1) return null
    i = end
    return m[1].toLowerCase()
  }
  /** The text up to the end tag `</name>`, `i` moved past it; null when it never comes or carries anything but whitespace. */
  const rawText = (/** @type {string} */ name) => {
    const close = new RegExp(`</${name}[\\t\\n\\f\\r />]`, 'ig')
    close.lastIndex = i
    const found = close.exec(html)
    if (!found) return null
    const end = new RegExp(`^</${name}[\\t\\n\\f\\r ]*>`, 'i').exec(html.slice(found.index, found.index + name.length + 16))
    if (!end) return null
    const text = html.slice(i, found.index)
    i = found.index + end[0].length
    return text
  }

  space()
  const doctype = /^<!doctype[\t\n\f\r ]+html[\t\n\f\r ]*>/i.exec(html.slice(i, i + 32))
  if (!doctype) return null
  i += doctype[0].length
  space()
  if (startTag() !== 'html') return null
  space()
  if (startTag() !== 'head') return null
  space()
  const charset = /^<meta[\t\n\f\r ]+charset[\t\n\f\r ]*=[\t\n\f\r ]*(?:"utf-8"|'utf-8')[\t\n\f\r ]*\/?>/i.exec(html.slice(i, i + 64))
  if (!charset) return null
  i += charset[0].length
  if (Buffer.byteLength(html.slice(0, i)) > 1024) return null
  for (;;) {
    space()
    const name = startTag()
    if (name === null) return null
    if (VOID.has(name)) continue
    if (RAW.has(name)) {
      const text = rawText(name)
      if (text === null || text.includes('<!--')) return null
      continue
    }
    if (name !== 'title') return null
    if (html.slice(0, i).includes('\x1b')) return null
    const title = rawText('title')
    if (title === null || title.includes('&')) return null
    return title.replace(SPACE, ' ').replace(/^ | $/g, '')
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [file, want, ...extra] = process.argv.slice(2)
  if (!file || !want || extra.length) {
    console.error('usage: node scripts/check-site-title.mjs <page> <title>')
    process.exit(2)
  }
  let html
  try {
    // One byte-order mark is the reader's to consume, so the decoder keeps it.
    html = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(readFileSync(file))
  } catch (e) {
    console.error(`check-site-title: ${file}: ${/** @type {Error} */ (e).message}`)
    process.exit(1)
  }
  const got = headTitle(html)
  if (got !== want) {
    console.error(`check-site-title: ${file}: its head's title is ${got === null ? 'not read: the head is not the plain shape this check reads' : JSON.stringify(got)}, not ${JSON.stringify(want)}`)
    process.exit(1)
  }
  console.log(`check-site-title: ${file}: ${JSON.stringify(got)}`)
}
