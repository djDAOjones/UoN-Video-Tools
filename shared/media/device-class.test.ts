import { afterEach, describe, expect, it, vi } from 'vitest'

import { detectDeviceClass } from './device-class'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('detectDeviceClass', () => {
  it.each([
    ['a browser that says it is mobile', { userAgentData: { mobile: true } }, false, 'mobile'],
    [
      'one that says it is not, touch and all',
      { userAgentData: { mobile: false }, maxTouchPoints: 5 },
      true,
      'desktop',
    ],
    ['an iPad, which says nothing', { maxTouchPoints: 5 }, true, 'mobile'],
    ['a laptop with a touch screen', { maxTouchPoints: 10 }, false, 'desktop'],
    ['a coarse pointer with one touch point', { maxTouchPoints: 1 }, true, 'desktop'],
    ['a computer', {}, false, 'desktop'],
  ])('%s', (_name, navigator, coarse, expected) => {
    vi.stubGlobal('navigator', navigator)
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query === '(pointer: coarse)' && coarse,
    }))
    expect(detectDeviceClass()).toBe(expected)
  })
})
