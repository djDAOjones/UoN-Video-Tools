/**
 * That no log line of `shared/` keeps an error's words (UVT-42). Here, where
 * most such lines are, since `shared/core/` may not read files outside itself.
 */

import { describe, expect, it } from 'vitest'

// Every other file of `shared/`, read by Vite as text.
const SOURCES = import.meta.glob<string>(['../**/*.{ts,tsx}', '!../**/*.test.{ts,tsx}', '!../node_modules/**'], { query: '?raw', import: 'default', eager: true })

/** What each call to the log in `source` is given, its brackets matched. */
const loggedIn = (source: string) =>
  [...source.matchAll(/\blog\.(?:debug|info|warn|error)\(/g)].map(({ index, 0: call }) => {
    const from = index + call.length
    let depth = 1
    let to = from
    for (; to < source.length && depth > 0; to += 1) depth += { '(': 1, ')': -1 }[source[to] ?? ''] ?? 0
    return source.slice(from, to - 1)
  })

/** An error's words, or a thrown string, on their way into the log: by hand, or through a name given them just before. */
const WORDS = /\.(?:message|stack)\b|\bString\(|(?:\b(?:cause|reason|removal|error)\.name\b)|(?<=(?:[{,:]|\$\{)\s*)(?:cause|reason|removal|error)\s*(?=[,}])/

describe("the log lines of shared/'s files", () => {
  it('finds the lines there are, and knows one that keeps words', () => {
    expect(Object.values(SOURCES).flatMap(loggedIn).length).toBeGreaterThan(30)
    expect(loggedIn("log.warn('a', 'b (c)', { reason: String(cause) }); after()")).toEqual(["'a', 'b (c)', { reason: String(cause) }"])
    for (const line of ['{ reason: cause.message }', '{ reason: String(cause) }', '{ reason: cause.name }', '{ reason }', '{ cause }', '`failed: ${cause}`']) expect(line).toMatch(WORDS)
    expect('{ reason: errorKind(cause) }').not.toMatch(WORDS)
  })

  it('give a caught error by its kind alone', () => {
    const kept = Object.entries(SOURCES).flatMap(([path, source]) => loggedIn(source).filter((given) => WORDS.test(given)).map((given) => `${path}: ${given}`))
    expect(kept).toEqual([])
  })
})
