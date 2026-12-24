/**
 * The log keeps a caught error's kind and none of its words (VH-262), since
 * an error can quote what somebody typed and a problem report prints the
 * recent log. The callers that run without a page are handed such errors
 * here; the worker's own are in `job.worker.test.ts`. The page's
 * cannot run in Node, so every call in `src/` is read as well.
 */

import { readFileSync, readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import type { Input } from 'mediabunny'
import ts from 'typescript'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { clearLogRecords } from '../../../shared/core/logger'
import { loadBrandingClip } from './branding'
import { calibrationProbe } from './probe'
import { drawTitleCardFrame } from './title-card-frame'
import { PRESETS, outputShapeFor } from '../config/presets'
import { THROWN, reportWithoutWords } from './test-helpers/typed-words'

const SOURCE = resolve(import.meta.dirname, '..')
const shape = outputShapeFor(PRESETS.best, { width: 1280, height: 720, frameRate: 25 })

describe('a caught error, logged by what caught it', () => {
  beforeEach(clearLogRecords)
  afterEach(() => vi.unstubAllGlobals())

  it.each(THROWN)('the speed probe keeps the kind alone of %s', async (_what, thrown, kind) => {
    const input = { getPrimaryVideoTrack: vi.fn().mockRejectedValue(thrown) } as unknown as Input
    await calibrationProbe({ input, shape, durationSeconds: 60, closingSeconds: 0, analysis: null })
    const report = reportWithoutWords()
    expect(report).toContain('calibration probe failed')
    expect(report).toContain(`"reason":"${kind}"`)
  })

  it.each(THROWN)('a closing that does not load keeps the kind alone of %s', async (_what, thrown, kind) => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(thrown))
    expect(await loadBrandingClip('closing', shape, { brandingBaseUrl: 'branding/', internal: 'en-GB' })).toBeNull()
    const report = reportWithoutWords()
    expect(report).toContain('clip unavailable')
    expect(report).toContain(`"reason":"${kind}"`)
  })

  it.each(THROWN)('a heading font that does not load keeps the kind alone of %s', async (_what, thrown, kind) => {
    vi.stubGlobal('FontFace', class {
      load = vi.fn().mockRejectedValue(thrown)
    })
    vi.stubGlobal('self', { fonts: { add: vi.fn() } })
    // Node has no canvas to draw the card on, so the drawing after it fails; the font's line is already kept.
    await drawTitleCardFrame(
      {
        layout: 'staff',
        text: { title: 'A title', department: '', authors: '', date: '' },
        headingFontUrl: 'lora.woff2',
        cjkFontStack: 'sans-serif',
        colours: { ground: '#10263b', ink: '#ffffff' },
      },
      { widthPx: 1280, heightPx: 720 },
    ).catch(() => undefined)
    const report = reportWithoutWords()
    expect(report).toContain('heading font did not load')
    expect(report).toContain(`"error":"${kind}"`)
  })
})

/** What a caught error is called in this source, beside any name a `catch` gives it. */
const CAUGHT_NAMES = ['cause', 'err', 'error', 'thrown']

/** What may be asked of a caught error for the log: its kind, or a code of the tool's own closed lists. */
const SAFE_READERS = new Set(['errorKind', 'classifyFailure', 'failureReasonFor'])

/**
 * Each place in `text` where a caught error, or a value made from one, is
 * handed to the log other than through a safe reader; and each uncaught error
 * the file makes for the record with no kind from `errorKind`.
 */
function wordsKept(text: string, path = 'probe.ts'): string[] {
  const file = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true)
  const found: string[] = []
  const at = (node: ts.Node) =>
    `${path}:${file.getLineAndCharacterOfPosition(node.getStart()).line + 1} ${node.getText().slice(0, 60)}`
  const each = (node: ts.Node, visit: (node: ts.Node) => void): void => {
    visit(node)
    ts.forEachChild(node, (child) => each(child, visit))
  }

  const caught = new Set(CAUGHT_NAMES)
  /** Whether `node` holds a caught value itself, not only what a safe reader says of one. */
  const holdsCaught = (node: ts.Node): boolean => {
    if (ts.isFunctionLike(node)) return false
    // Which class it is, yes or no, says none of its words.
    if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.InstanceOfKeyword) return false
    if (ts.isCallExpression(node) && SAFE_READERS.has(node.expression.getText())) return false
    if (ts.isPropertyAccessExpression(node)) return holdsCaught(node.expression)
    if (ts.isPropertyAssignment(node)) return holdsCaught(node.initializer)
    if (ts.isIdentifier(node)) return caught.has(node.text)
    return ts.forEachChild(node, (child) => holdsCaught(child) || undefined) ?? false
  }
  /** Adds the name, or each name a pattern takes apart, as in `const { message } = cause`. */
  const add = (name: ts.BindingName): void => {
    if (ts.isIdentifier(name)) caught.add(name.text)
    else for (const element of name.elements) if (ts.isBindingElement(element)) add(element.name)
  }
  each(file, (node) => {
    if (ts.isCatchClause(node) && node.variableDeclaration) add(node.variableDeclaration.name)
  })
  // A value made from one carries its words on: `const reason = cause.message`.
  for (let before = -1; before !== caught.size; ) {
    before = caught.size
    each(file, (node) => {
      if (ts.isVariableDeclaration(node) && node.initializer && holdsCaught(node.initializer)) add(node.name)
    })
  }

  each(file, (node) => {
    if (!ts.isCallExpression(node)) return
    if (/^log\.\w+$/.test(node.expression.getText())) found.push(...node.arguments.filter(holdsCaught).map(at))
    if (node.expression.getText() === 'recordUncaught') {
      const made = node.arguments[0]
      const kind = made && ts.isObjectLiteralExpression(made) &&
        made.properties.find((property) => property.name?.getText() === 'kind')
      if (kind === undefined || (kind && !/^kind: errorKind\(/.test(kind.getText()))) found.push(at(node))
    }
  })
  return found
}

describe('every call to the log in the source', () => {
  it.each([
    ["try {} catch (e) { log.warn('a', 'b', { reason: e.message }) }", 1],
    ["try {} catch (e) { log.warn('a', `b ${String(e)}`) }", 1],
    ["try {} catch (e) { const why = String(e); log.warn('a', 'b', { why }) }", 1],
    ["try {} catch (e) { const { message } = e; log.warn('a', 'b', { message }) }", 1],
    ["on({ warn: (cause) => log.warn('a', 'b', { cause }) })", 1],
    ["recordUncaught({ message: 'a' })", 1],
    ["recordUncaught({ message: 'a', kind: cause.name })", 1],
    ["try {} catch (e) { log.warn('a', 'b', { reason: errorKind(e) }) }", 0],
    ["try {} catch (e) { const code = classifyFailure(e); log.warn('a', 'b', { code }) }", 0],
    ["const code = cause instanceof TypeError ? 'c' : 'd'; log.warn('a', 'b', { code })", 0],
    ["const why = cause instanceof Error ? cause.message : 'd'; log.warn('a', 'b', { why })", 1],
    ["recordUncaught({ message: cause.message, kind: errorKind(cause) })", 0],
    ['recordUncaught(message.error)', 0],
    ["const asked = register({ onError: (error) => show(error) }); log.info('a', 'b', { asked })", 0],
  ])('is read rightly: %s', (text, count) => {
    expect(wordsKept(text)).toHaveLength(count)
  })

  it('hands on no caught error but by its kind', () => {
    const files = readdirSync(SOURCE, { recursive: true, encoding: 'utf8' }).filter(
      (path) => /\.tsx?$/.test(path) && !/\.test\.tsx?$/.test(path),
    )
    expect(files).toContain('main.ts')
    expect(files.flatMap((path) => wordsKept(readFileSync(resolve(SOURCE, path), 'utf8'), path))).toEqual([])
  })
})
