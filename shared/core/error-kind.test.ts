import { describe, expect, it } from 'vitest'

import { UNKNOWN_KIND, errorKind, listedKind, scriptName } from './error-kind'

const TYPED = 'Amina Bello, 20412345'

describe('errorKind', () => {
  it.each([
    [new Error(TYPED), 'Error'],
    [new TypeError(TYPED), 'TypeError'],
    [new AggregateError([new Error(TYPED)], TYPED), 'AggregateError'],
    [new DOMException(TYPED, 'NotAllowedError'), 'NotAllowedError'],
    [new DOMException(TYPED, 'QuotaExceededError'), 'QuotaExceededError'],
  ])('is the name of an error the language or the web has: %#', (thrown, kind) => {
    expect(errorKind(thrown)).toBe(kind)
  })

  it('is unknown for an error whose name is anything else, since a name can be set to what was typed', () => {
    expect(errorKind(Object.assign(new Error('x'), { name: TYPED }))).toBe(UNKNOWN_KIND)
    expect(errorKind(new DOMException('x', TYPED))).toBe(UNKNOWN_KIND)
    expect(errorKind(Object.assign(new Error('x'), { name: { toString: () => 'TypeError' } }))).toBe(UNKNOWN_KIND)
  })

  it('is unknown for what is not an error, a word that is a kind among them', () => {
    for (const thrown of [TYPED, 'TypeError', { name: 'TypeError', message: TYPED }, 42, null, undefined]) expect(errorKind(thrown)).toBe(UNKNOWN_KIND)
  })

  it('does not throw what an error throws as its name is read', () => {
    const thrown = Object.defineProperty(new Error('x'), 'name', {
      get: () => {
        throw new Error(TYPED)
      },
    })
    expect(errorKind(thrown)).toBe(UNKNOWN_KIND)
  })
})

describe('listedKind', () => {
  it('is the kind where it is on the list, and unknown otherwise', () => {
    expect(listedKind('NotFoundError')).toBe('NotFoundError')
    for (const kind of [TYPED, `TypeError: ${TYPED}`, 'constructor', '', undefined, null, ['TypeError']]) expect(listedKind(kind)).toBe(UNKNOWN_KIND)
  })
})

describe('scriptName', () => {
  it("is the end of a script's address, without what follows it", () => {
    expect(scriptName('https://example.org/assets/index-Ab1.js')).toBe('index-Ab1.js')
    expect(scriptName('https://example.org/assets/worker_2.js?v=1#x')).toBe('worker_2.js')
    expect(scriptName('https://example.org/')).toBeUndefined()
  })
})
